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
  //顺序链，博客生成的例子（关键词-大纲-文章-seo标题）
  async generateBlog(keyword: string, style: string) {
    // 三步chain 上一步的输出给到下一步
    const outLineprompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        '你是一个博客大纲生成助手，搜索用户提供的关键词和风格要求生成一篇博客文章的大纲',
      ],
      [
        'human',
        '请根据以下关键词和风格要求生成一篇博客文章的大纲，关键词：{keyword},风格要求：{style}',
      ],
    ])
      .pipe(this.llm)
      .pipe(new StringOutputParser());

    const articleprompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        '你是一个博客文章生成助手，搜索用户提供的博客大纲和风格要求生成一篇博客文章',
      ],
      [
        'human',
        '请根据以下博客大纲和风格要求生成一篇博客文章，关键词：{outline}',
      ],
    ])
      .pipe(this.llm)
      .pipe(new StringOutputParser());
    const seotitleprompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        '你是一个seo标题生成助手，搜索用户提供的博客文章内容和风格要求生成5个seo标题',
      ],
      [
        'human',
        '请根据以下博客文章内容和风格要求生成一个seo标题，博客文章内容：{article}',
      ],
    ])
      .pipe(this.llm)
      .pipe(new StringOutputParser());

    const outline = await outLineprompt.invoke({ keyword, style });
    const article = await articleprompt.invoke({ outline });
    const seoTitle = await seotitleprompt.invoke({ article });

    return {
      keyword,
      style,
      outline: outline,
      article,
      seoTitle,
    };
  }

  async smartRouter(question: string) {
    // 智能路由的例子 用户输入一个问题，模型会根据问题的内容和类型来判断功能模块和用那个功能模块来处理问题比如翻译 总结 分类等
    const routerPrompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        `分析用户的问题，只输出分类标签:
    技术问题——TECH
    退款问题——REFUND
    订单问题——ORDER
    投诉建议——COMPLAINT
    其他——OTHER
    `,
      ],
      ['human', '{question}'],
    ])
      .pipe(this.llm)
      .pipe(new StringOutputParser());

    const category = (await routerPrompt.invoke({ question })).trim();

    // 第二步根据分类结果调用不同的处理模块
    const systemMap: Record<string, string> = {
      TECH: '你是一个技术支持助手，帮助用户解决技术难题',
      REFUND: '你是一个客服助手，帮助用户处理退款问题',
      ORDER: '你是一个订单助手，帮助客户查询和修改订单问题',
      COMPLAINT: '你是一个投诉处理助手，帮助用户提交和跟进投诉建议',
      OTHER: '你是一个通用助手，帮助用户解答各种问题',
    };

    const systemMessage = systemMap[category] || systemMap['OTHER'];

    // 第三步吧系统角色和用户问题一起传给模型。让模型根据不通角色的信息生成不同的回答内容
    const answerPrompt = ChatPromptTemplate.fromMessages([
      ['system', systemMessage],
      ['human', '{question}'],
    ])
      .pipe(this.llm)
      .pipe(new StringOutputParser());

    const answer = await answerPrompt.invoke({ question });

    return { question, category, answer };
  }
}
