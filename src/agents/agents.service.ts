import { Injectable } from '@nestjs/common';
import { ChatOllama } from '@langchain/ollama';
import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { config } from '../config';
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages';

type ProductInfo = {
  stock: number;
  price: number;
  category: string;
};

type AgentTool = {
  invoke(input: unknown): Promise<unknown>;
};

@Injectable()
export class AgentsService {
  // 创建 ChatOllama 实例，集中维护本地 Ollama 服务的连接配置。
  private readonly llm = new ChatOllama({
    model: config.ollama.model,
    temperature: config.ollama.temperature,
    baseUrl: config.ollama.host,
    think: false,
    numPredict: 512,
  });

  // 示例商品数据：查询库存和创建订单都复用同一份数据，避免后期价格不一致。
  private readonly products: Record<string, ProductInfo> = {
    iphone18: { stock: 10, price: 233, category: '手机' },
    iphone17: { stock: 3, price: 222, category: '手机' },
    阿迪达斯: { stock: 0, price: 11, category: '衣服' },
    newblance: { stock: 0, price: 10, category: '鞋' },
  };

  // 将普通函数包装为模型可识别的工具，用于查询商品库存与价格。
  private readonly checkProductTool = tool(
    ({ productName }: { productName: string }) => {
      const product = this.products[productName];

      if (!product) {
        return `没有找到 ${productName} 相关商品`;
      }

      if (product.stock === 0) {
        return `${productName} 缺货`;
      }

      return `商品 ${productName}，库存 ${product.stock}，价格 ${product.price}，属于分类：${product.category}`;
    },
    {
      name: 'check_product',
      description:
        '查询商品库存和价格的工具，输入商品名称，输出库存、价格和分类信息',
      schema: z.object({
        productName: z.string().describe('要查询的商品名称'),
      }),
    },
  );

  // 创建订单工具：校验商品是否存在、库存是否充足，再返回订单摘要。
  private readonly createOrderTool = tool(
    ({
      productName,
      quantity,
      customerName,
    }: {
      productName: string;
      quantity: number;
      customerName: string;
    }) => {
      const product = this.products[productName];

      if (!product) {
        return `无法创建订单，未找到 ${productName} 商品`;
      }

      if (product.stock < quantity) {
        return `无法创建订单，${productName} 库存不足，当前库存 ${product.stock}`;
      }

      const orderId = `ORDER-${Date.now().toString().slice(-6)}`;
      const totalPrice = product.price * quantity;

      return `订单创建成功，订单号 ${orderId}，客户 ${customerName}，商品 ${productName}，数量 ${quantity}，总价 ${totalPrice}`;
    },
    {
      name: 'create_order',
      description:
        '创建订单的工具，输入商品名称、购买数量和客户名称，输出订单创建结果',
      schema: z.object({
        productName: z.string().describe('要创建订单的商品名称'),
        quantity: z.number().positive().describe('要购买的商品数量'),
        customerName: z.string().describe('客户名称'),
      }),
    },
  );

  // 查询订单状态工具：当前用模拟状态，后续可替换为数据库查询。
  private readonly checkOrderStatusTool = tool(
    ({ orderId }: { orderId: string }) => {
      const statuses = ['待付款', '已支付', '已完成', '已取消'];
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      const extra = status === '已取消' ? '，订单因为库存不足被取消' : '';

      return `订单 ${orderId} 的当前状态是 ${status}${extra}`;
    },
    {
      name: 'check_order',
      description: '查询订单状态的工具，输入订单 ID，输出订单当前状态',
      schema: z.object({
        orderId: z.string().describe('要查询状态的订单 ID'),
      }),
    },
  );

  // 申请退款工具：当前只模拟退款流程，实际项目里可在这里调用数据库或支付服务。
  private readonly refundTool = tool(
    ({ orderId, reason }: { orderId: string; reason: string }) => {
      const refundId = `REFUND-${Date.now().toString().slice(-6)}`;

      return `成功提交退款申请，退款 ID 为 ${refundId}，订单 ID 为 ${orderId}，退款原因是 ${reason}`;
    },
    {
      name: 'refund_order',
      description: '申请退款工具，输入订单 ID 和退款原因，输出退款申请结果',
      schema: z.object({
        orderId: z.string().describe('要申请退款的订单 ID'),
        reason: z.string().describe('申请退款原因'),
      }),
    },
  );

  private formatMessageContent(content: AIMessage['content']) {
    if (typeof content === 'string') {
      return content;
    }

    return JSON.stringify(content);
  }

  async runAgent(message: string) {
    const tools = [
      this.checkProductTool,
      this.createOrderTool,
      this.checkOrderStatusTool,
      this.refundTool,
    ];
    const toolMap: Record<string, AgentTool> = {
      check_product: this.checkProductTool,
      create_order: this.createOrderTool,
      check_order: this.checkOrderStatusTool,
      refund_order: this.refundTool,
    };
    // 统一在这里绑定工具，后续新增工具只需要追加到数组中。
    // bindTools这个方法是把工具绑定到llm上面，这样回答的时候可以直接调用这些工具，
    //模型也是会根据用户输入和对话的上下文来判断什么时候需要工具
    const llmmodelWithTools = this.llm.bindTools(tools);
    const messages: BaseMessage[] = [
      new SystemMessage(`你是一个[极速购]电商平台的AI智能客服助手，帮助用户查询商品信息，创建订单，查询订单状态和申请退款
你可以使用以下的工具帮助客户:
check_product:查询商品库存和价格的工具，输入参数是商品名字，输出是一个字符串，包含商品的库存和价格信息
create_order:创建订单的工具，输入参数是商品名字和数量，客户的名字，输出是一个字符串，包含订单创建的结果
check_order:查询订单状态的工具，输入参数是订单ID，输出是一个字符串包含订单的当前状态
refund_order:申请退款的工具，输入参数是订单ID和退款原因，输出是一个字符串包含退款申请的结果
工作原则:
1.先用工具获取真实信息，再给用户回复
2.下单前必须先查询库存，确认有货后才能下单
3.下单的时候要知道用户的姓名，如果用户没有提供姓名，要先询问用户的姓名
回答简洁友好，使用中文`),
      new HumanMessage(message),
    ];

    // 记录一下每一步执行的过程，（用于前端展示或者调试
    const step: string[] = [];
    let roundCound = 0;
    // 限制最大次数 防止死循环
    while (roundCound < 6) {
      roundCound++;
      console.log(`第${roundCound}轮`);
      const response = (await llmmodelWithTools.invoke(messages)) as AIMessage;
      messages.push(response);

      // tool_call的方法是模型回答里面的一个特殊方法，
      // 表示模型在这一轮对话中调用了那些工具以及参数，
      // 我们可以根据这个信息来调用对应的的工具函数，获取函数的输出结果，然后把结果给到模型，让模型继续回答
      const toolCalls = response.tool_calls ?? [];
      if (toolCalls.length === 0) {
        step.push(
          `最终回答：模型回答${this.formatMessageContent(response.content)}`,
        );
        break;
      }
      for (const toolCall of toolCalls) {
        const args = toolCall.args as unknown;
        step.push(
          `模型调用工具，${toolCall.name},输入参数：${JSON.stringify(args)}`,
        );
        const toolfunc = toolMap[toolCall.name];
        if (!toolfunc) {
          const errmesage = `未找到工具函数${toolCall.name}`;
          step.push(`错误${errmesage}`);
          messages.push(
            new ToolMessage({
              content: errmesage,
              tool_call_id: toolCall.id ?? '',
            }),
          );
          continue;
        }
        // 调用函数获取结果
        const toolResult = await toolfunc.invoke(args);
        const toolResultText =
          typeof toolResult === 'string'
            ? toolResult
            : JSON.stringify(toolResult);
        step.push(`工具执行结果${toolResultText}`);
        messages.push(
          new ToolMessage({
            content: toolResultText,
            tool_call_id: toolCall.id ?? '',
          }),
        );
      }
    }

    const finalResponse =
      [...messages]
        .reverse()
        .find((msg): msg is AIMessage => msg instanceof AIMessage) ??
      '很抱歉，我无法处理你的需求';

    return {
      message,
      step,
      totalRounds: roundCound,
      answer:
        finalResponse instanceof AIMessage
          ? this.formatMessageContent(finalResponse.content)
          : finalResponse,
    };
  }
}
