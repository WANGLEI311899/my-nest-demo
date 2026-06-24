// 【修改】追加 LangChain 配置
export const config = {
  ollama: {
    // 这个是ollama的服务器地址
    host: 'http://localhost:11434',
    // 模型
    model: 'qwen3.5:0.8b',
    // 向量化的模型名称
    embedModel: 'mxbai-embed-large:latest',
    // 生成文本的随机程度。值也大越随机，越小生成的文本越确定
    temperature: 0.3,
  },
};
