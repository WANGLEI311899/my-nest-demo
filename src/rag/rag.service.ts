import { Injectable } from '@nestjs/common';
import { ChatOllama, OllamaEmbeddings } from '@langchain/ollama';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { Document } from '@langchain/core/documents';
import { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
import { StringOutputParser } from '@langchain/core/output_parsers';

// import { tool } from '@langchain/core/tools';
// import { z } from 'zod';
import { config } from '../config';
import {
  ChatPromptTemplate,
  PromptTemplate,
  FewShotPromptTemplate,
} from '@langchain/core/prompts';
// import { success } from 'zod';
// import { id } from 'zod/v4/locales';
// import {
//   BaseMessage,
//   HumanMessage,
//   SystemMessage,
//   AIMessage,
// } from '@langchain/core/messages';
@Injectable()
export class RagService {
  private llm = new ChatOllama({
    model: config.ollama.model,
    temperature: config.ollama.temperature,
    baseUrl: config.ollama.host,
    think: false,
    numPredict: 512,
  });
  // 向量化模型：把文本转成数字向量（用于相似度比较）
  private embeddings = new OllamaEmbeddings({
    model: config.ollama.embedModel, // 'mxbai-embed-large'
    baseUrl: config.ollama.host,
  });
  // 内存向量库（null 表示未初始化）
  private vectorStore: MemoryVectorStore | null = null;
  private docCount = 0;

  async loadDocument(
    documents: { id: string; content: string; source: string }[],
  ) {
    // 文本分块器
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 500,
      chunkOverlap: 50,
      separators: ['\n\n', '\n', '。', '！', '？', ' ', ''],
    });

    const allDoc: Document[] = [];
    for (const doc of documents) {
      const chunk = await splitter.createDocuments(
        [doc.content],
        [{ source: doc.source || doc.id, docid: doc.id }],
      );
      allDoc.push(...chunk);
    }
    // 内部调用我的的方法MemoryVectorStore 转成向量
    this.vectorStore = await MemoryVectorStore.fromDocuments(
      allDoc,
      this.embeddings,
    );
    this.docCount = documents.length;
    return {
      success: true,
      originalDocs: documents.length,
      tolalChunk: allDoc.length,
      message: `加载${documents.length}篇文档，共${allDoc.length}个,`,
    };
  }

  getStatus() {
    return {
      loaded: this.vectorStore,
      docCount: this.docCount,
      message: this.vectorStore
        ? `已加载${this.docCount}篇文档`
        : '知识库是空的，请先加载请先加载文档',
    };
  }
  async search(query: string, topK = 3) {
    console.log(query, topK);
    if (!this.vectorStore) {
      return { error: '请先掉用/rag/load加载文档，文档向量化存储' };
    }
    const result = await this.vectorStore.similaritySearchWithScore(query, topK);
    return {
      query,
      result: result.map(([doc, sorce]) => ({
        content: doc.pageContent,
        source: doc.metadata.source,
        sorce: parseFloat(sorce.toFixed(4)),
      })),
    };
  }
  // 完整的rag问答
  async query(question: string, topK = 3) {
    if (!this.vectorStore) {
      // console.log(question, topK);
      return { error: '请先掉用/rag/load加载文档，文档向量化存储' };
    }
    // step1检索相关文档快
    const reteieved = await this.vectorStore.similaritySearchWithScore(
      question,
      topK,
    );
    if (!reteieved.length) {
      return { question, answer: '知识库没有相关内容', source: [] };
    }
    // setp2吧检索结果拼成content字符串
    // Step 2：把检索结果拼成 context 字符串
    // [1] 第一块内容\n\n[2] 第二块内容...
    // 编号方便模型在回答时引用："根据[1]..."
    const context = reteieved
      .map(([doc], i) => `[${i + 1}] ${doc.pageContent}`)
      .join('\n\n');
    // Step 3：RAG Prompt，严格限制模型只能用参考资料回答
    const prompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        `你是知识库问答助手，严格基于参考资料回答。
规则：
1. 只根据参考资料内容回答，不能使用资料外的知识
2. 资料中没有相关信息，回答"知识库中暂无相关内容"
3. 回答简洁准确，使用中文
参考资料：
{context}`,
      ],
      ['human', '{question}'],
    ]);
    // Step 4：调用模型生成回答
    const chain = prompt.pipe(this.llm).pipe(new StringOutputParser());
    const answer = await chain.invoke({ context, question });
    return {
      question,
      answer,
      sources: reteieved.map(([doc, score]) => ({
        content: doc.pageContent,
        source: doc.metadata.source,
        score: parseFloat(score.toFixed(4)),
      })),
    };
  }
  clearKnowledge() {
    this.vectorStore = null;
    this.docCount = 0;
    return { success: true, message: '知识库已清空' };
  }
}
