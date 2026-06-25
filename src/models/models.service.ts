import { Injectable } from '@nestjs/common';
import { config } from '../config';
import { ChatOllama } from '@langchain/ollama';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import type { Response } from 'express';
import { StringOutputParser } from '@langchain/core/output_parsers';
@Injectable()
export class ModelsService {
  // 创建chatollama实例
  private llm = new ChatOllama({
    model: config.ollama.model,
    temperature: config.ollama.temperature,
    baseUrl: config.ollama.host,
    think: false, // 不要开启 thinking 模式，直接返回结果
    numPredict: 512, // 生成的最大 token 数量，512个token大约是1000字左右
  });
  async baseChat(message: string) {
    const response = await this.llm.invoke([new HumanMessage(message)]);
    console.log(response, 'response');
    return {
      question: message,
      answer: response.content,
      usage: response.usage_metadata,
    };
  }
  // SystemMessage 设定模型角色
  async baseChatStream({
    system,
    message,
  }: {
    system?: string;
    message: string;
  }) {
    const response = await this.llm.invoke([
      ...(system ? [new SystemMessage(system)] : []), //可选的系统消息
      new HumanMessage(message), //用户输入的消息
    ]);
    return {
      system: system || 'default',
      question: message,
      answer: response.content,
      usage: response.usage_metadata,
    };
  }

  async baseChatStream2({ message }: { message: string }, res: Response) {
    //设置一个响应头告诉客户这是一个流式响应
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*'); //允许跨域请求
    // res.flushHeaders(); // flush the headers to establish SSE with client
    const stream = await this.llm.stream([new HumanMessage(message)]);
    // let answer = '';
    for await (const chunk of stream) {
      // answer += chunk.content; //累计的回答
      res.write(`data: ${chunk.content}\n\n`); //发送数据到客户端
    }
    res.write('data: [DONE]\n\n'); //发送结束标志
    res.end(); //结束响应
    // return {
    //   question: message,
    //   answer: answer, //返回累计的回答
    // };
  }

  async chatParser(message: string) {
    //prompt模板，包含一个系统消息和一个用户消息
    //llm
    //parser 解析器
    const chain = this.llm.pipe(new StringOutputParser());
    const answer = await chain.invoke([new HumanMessage(message)]);
    return {
      question: message,
      answer: answer,
    };
  }
}
