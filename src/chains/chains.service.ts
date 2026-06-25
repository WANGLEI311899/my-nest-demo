import { Injectable } from '@nestjs/common';
import { config } from '../config';
import { ChatOllama } from '@langchain/ollama';
import { StringOutputParser } from '@langchain/core/output_parsers';
import {
  RunnablePassthrough,
  RunnableSequence,
} from '@langchain/core/runnables';
import { ChatPromptTemplate } from '@langchain/core/prompts';

@Injectable()
export class ChainsService {
  // 创建 ChatOllama 实例，用于与本地 Ollama 服务通信
  private llm = new ChatOllama({
    model: config.ollama.model,
    temperature: config.ollama.temperature,
    baseUrl: config.ollama.host,
    think: false,
    numPredict: 512,
  });

  /**
   * 文章润色 —— 多步链式处理
   * 第一步：分析文章存在的问题
   * 第二步：根据分析结果对文章进行润色
   * @param article - 待润色的原始文章
   * @returns { origin: string, polish: string } 原文与润色后的文章
   */
  async polish(article: string) {
    // 第一步的 Prompt：让 LLM 分析文章存在的问题，只输出问题列表
    const analysisPrompt = ChatPromptTemplate.fromMessages([
      ['system', '你是一个专业的文章分析助手，只输出问题列表不要输出其他内容'],
      ['human', '请分析这篇文章存在的问题：{article}'],
    ]);

    // 第二步的 Prompt：让 LLM 根据分析结果对文章进行润色
    const polishPrompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        '你是一个文章的润色助手，根据提供的问题对文章进行润色，改进文章表达，结构用词等方面，使文章更加流畅，清晰具有吸引力',
      ],
      [
        'human',
        '请根据以下分析结果润色这篇文章:{analysis},文章内容是：{article}',
      ],
    ]);

    // 第一步 Chain：将原始字符串包装为 { article } 对象，再送入 analysisPrompt
    // 因为 ChatPromptTemplate 在 LangChain v1 中必须显式接收带 key 的输入对象
    const analysisChain = RunnableSequence.from([
      (input: string) => ({ article: input }),
      analysisPrompt,
      this.llm,
      new StringOutputParser(),
    ]);

    // 第二步 Chain：保留原文 article，并将第一步的 analysis 结果一同传入润色 Prompt
    // RunnablePassthrough 用于透传原始 article，确保第二步仍能拿到原文
    const fullChain = RunnableSequence.from([
      {
        article: new RunnablePassthrough(),
        analysis: analysisChain,
      },
      polishPrompt.pipe(this.llm).pipe(new StringOutputParser()),
    ]);

    // invoke() 返回 Promise，必须 await 等待链执行完成
    const polishedArticle = await fullChain.invoke(article);

    return {
      origin: article,
      polish: polishedArticle,
    };
  }
}
