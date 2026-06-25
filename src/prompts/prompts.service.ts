import { Injectable } from '@nestjs/common';
import { config } from '../config';
import { ChatOllama } from '@langchain/ollama';
import {
  ChatPromptTemplate,
  PromptTemplate,
  FewShotPromptTemplate,
} from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';

@Injectable()
export class PromptsService {
  // 创建chatollama实例;
  private llm = new ChatOllama({
    model: config.ollama.model,
    temperature: config.ollama.temperature,
    baseUrl: config.ollama.host,
    think: false, // 不要开启 thinking 模式，直接返回结果
    numPredict: 512, // 生成的最大 token 数量，512个token大约是1000字左右
  });
  // 多消息的对话模版
  async translatebaseChat(text: string, targetLanguage: string) {
    // fromMessages接收一个消息数组，消息可以是系统消息、用户消息或助手消息。每个消息都包含一个角色和内容。系统消息用于设定模型的行为，用户消息用于提供输入，助手消息用于提供模型的输出。
    const prompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        `你是一个翻译助手，只输出翻译结果，帮助客户将文本翻译成指定的语言。`,
      ],
      ['user', `请把以下内容翻译成 ${targetLanguage}: ${text}`],
    ]);
    const chain = prompt.pipe(this.llm).pipe(new StringOutputParser());
    const result = await chain.invoke({
      text,
      targetLanguage,
    });
    return {
      original: text,
      translation: result,
    };
  }

  async summarizeText(text: string, wordLimit: number) {
    const prompt = PromptTemplate.fromTemplate(
      `请把以下内容总结成不超过 ${wordLimit} 个字: ${text}`,
    );
    const chain = prompt.pipe(this.llm).pipe(new StringOutputParser());
    const res = await chain.invoke({
      text,
      wordLimit,
    });
    return {
      original: text,
      summary: res,
      wordLimit,
    };
  }

  async classifyText(text: string) {
    const example = [
      { text: '我喜欢这个产品', label: '积极' },
      { text: '这个产品不好', label: '消极' },
      { text: '这个产品一般般', label: '中立' },
    ];
    const examplePrompt = PromptTemplate.fromTemplate(
      `文本: {text}\n情感分类: {label}`,
    );
    const fewShotPrompt = new FewShotPromptTemplate({
      examples: example,
      examplePrompt: examplePrompt,
      prefix: `请根据输入的文本内容进行情感分类，输出积极，消极及中立`,
      suffix: `输入: {text}`,
      inputVariables: ['text'],
    });
    const formattedPrompt = await fewShotPrompt.format({ text: text });
    const res = await this.llm.invoke(formattedPrompt);
    // res.content 可能是 string 或复杂类型，这里做安全转换
    const classification =
      typeof res.content === 'string'
        ? res.content.trim()
        : JSON.stringify(res.content);
    return {
      text,
      classification,
    };
  }
  // 常见的代码审查功能
  async codeReview(code: string, language: string) {
    const prompt = ChatPromptTemplate.fromMessages([
      [
        'system',
        `你是一个资深的{language}代码审核助手，帮助用户找出代码中的错误`,
      ],
      [
        'user',
        `请帮我审查以下{language}代码，并指出其中的错误以及改进措施：{code}`,
      ],
    ]);
    const chain = prompt.pipe(this.llm).pipe(new StringOutputParser());
    const res = await chain.invoke({
      code,
      language,
    });
    return {
      code,
      language,
      review: res,
    };
  }
}
