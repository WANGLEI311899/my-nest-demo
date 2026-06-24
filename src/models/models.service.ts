import { Injectable } from '@nestjs/common';
import { config } from '../config';
import { ChatOllama } from '@langchain/ollama';
import { HumanMessage } from '@langchain/core/messages';
@Injectable()
export class ModelsService {
  // 创建chatollama实例
  private llm = new ChatOllama({
    model: config.ollama.model,
    temperature: config.ollama.temperature,
    baseUrl: config.ollama.host,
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
}
