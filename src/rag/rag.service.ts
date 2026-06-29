import { Injectable } from '@nestjs/common';
import { ChatOllama, OllamaEmbeddings } from '@langchain/ollama';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { Document } from '@langchain/core/documents';
import { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
// import { tool } from '@langchain/core/tools';
// import { z } from 'zod';
import { config } from '../config';
import { success } from 'zod';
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

  loadDocument(documents: { id: string; content: string; source: string }[]) {
    // 文本分块器
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 500,
      chunkOverlap: 50,
      separators: ['\n\n', '\n', '。', '！', '？', ' ', ''],
    });

    const allDoc: Document[] = [];
    for (const doc of documents) {
      const chunk = splitter.createDocuments(
        [doc.content],
        [{ source: doc.source || doc.id, docid: doc.id }],
      );
      allDoc.push(...chunk);
    }
    // 内部调用我的的方法MemoryVectorStore 转成向量
    this.vectorStore = MemoryVectorStore.fromDocuments(allDoc, this.embeddings);
    this.docCount = documents.length;
    return {
      success: true,
      originalDocs: documents.length,
      tolalChunk: allDoc.length,
      message: `加载${documents.length}篇文档，共${allDoc.length}个,`,
    };
  }
}
