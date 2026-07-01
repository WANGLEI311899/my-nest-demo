import { Injectable } from '@nestjs/common';
import { ChatOllama, OllamaEmbeddings } from '@langchain/ollama';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import type { Document } from '@langchain/core/documents';
import {
  DistanceStrategy,
  PGVectorStore,
} from '@langchain/community/vectorstores/pgvector';
import { Pool } from 'pg';
import { config } from '../config';

type RagdbDocumentInput = {
  id: string;
  content: string;
  source?: string;
};

type RagdbMetadata = {
  source?: string;
  docId?: string;
  category?: string;
};

@Injectable()
export class RagdbService {
  private llm = new ChatOllama({
    model: config.ollama.model,
    baseUrl: config.ollama.host,
    temperature: 0.1,
    think: false,
    numPredict: 1024,
  });

  // 向量模型需要和 PostgreSQL 中 embedding 字段维度保持一致。
  private embeddings = new OllamaEmbeddings({
    model: config.ollama.embedModel,
    baseUrl: config.ollama.host,
  });

  private pool = new Pool({ connectionString: process.env.DATABASE_URL });

  // 对应自定义表 knowledge_chunks，字段名需要和数据库表结构保持一致。
  private pgVectorConfig = {
    pool: this.pool,
    tableName: 'knowledge_chunks',
    columns: {
      idColumnName: 'id',
      vectorColumnName: 'embedding',
      contentColumnName: 'content',
      metadataColumnName: 'cmetadata',
    },
    distanceStrategy: 'cosine' as DistanceStrategy,
  };

  async loadDocuments(documents: RagdbDocumentInput[], category = 'general') {
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 500,
      chunkOverlap: 50,
      separators: ['\n\n', '\n', '。', '！', '？', ' ', ''],
    });

    const allDocs: Document<RagdbMetadata>[] = [];
    for (const doc of documents) {
      const chunks = (await splitter.createDocuments(
        [doc.content],
        [
          {
            source: doc.source || doc.id,
            docId: doc.id,
            category,
          },
        ],
      )) as Document<RagdbMetadata>[];

      allDocs.push(...chunks);
    }

    await PGVectorStore.fromDocuments(
      allDocs,
      this.embeddings,
      this.pgVectorConfig,
    );

    return {
      success: true,
      originalDocs: documents.length,
      totalChunks: allDocs.length,
      embeddingModel: config.ollama.embedModel,
    };
  }

  async query(question: string, category?: string, topK = 5) {
    const vectorStore = await PGVectorStore.initialize(this.embeddings, {
      ...this.pgVectorConfig,
      filter: category ? { category } : undefined,
    });

    try {
      const retrieved = (await vectorStore.similaritySearchWithScore(
        question,
        topK,
      )) as [Document<RagdbMetadata>, number][];

      // cosine distance 越小越相似，这里保留距离小于等于 0.65 的结果。
      const filtered = retrieved.filter(([, score]) => score <= 0.65);

      if (filtered.length === 0) {
        return {
          question,
          answer: '知识库中暂无相关内容',
          sources: [],
        };
      }

      const context = filtered
        .map(([doc], index) => `[${index + 1}] ${doc.pageContent}`)
        .join('\n\n');

      const prompt = ChatPromptTemplate.fromMessages([
        [
          'system',
          `你是知识库问答助手，严格基于参考资料回答。
规则：
1. 只根据参考资料内容回答，不能使用资料外的知识
2. 资料中没有相关信息时，回答"知识库中暂无相关内容"
3. 回答简洁准确，使用中文

参考资料：
{context}`,
        ],
        ['human', '{question}'],
      ]);

      const chain = prompt.pipe(this.llm).pipe(new StringOutputParser());
      const answer = await chain.invoke({ context, question });

      return {
        question,
        answer,
        sources: filtered.map(([doc, score]) => ({
          content: doc.pageContent,
          source: doc.metadata.source ?? null,
          distance: Number(score.toFixed(4)),
        })),
      };
    } finally {
      await vectorStore.end();
    }
  }
}
