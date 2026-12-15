import { mockRewrite } from './mockProvider.js';

function buildPrompt({ document, selection, instruction }) {
  return [
    {
      role: 'system',
      content:
        '你是一个受控的文档改写引擎。你只能改写用户选中的文本，不得改动选区外内容，不得新增未提供的事实、数字或来源。只返回 JSON：{"proposed":"改写后的选中文本","rationale":"一句话说明改了什么"}。',
    },
    {
      role: 'user',
      content: [
        `完整文档（仅供参考上下文）：\n${document}`,
        `选中的原文（唯一允许修改的范围）：\n${selection.text}`,
        `用户的修改指令：${instruction}`,
        '请只返回改写后的选中文本，不要返回整篇文档，不要解释 JSON 之外的内容。',
      ].join('\n\n'),
    },
  ];
}

async function callCompatibleLLM({ document, selection, instruction }) {
  const base = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const key = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL || 'gpt-4o-mini';
  if (!key) throw new Error('未配置 LLM_API_KEY');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: buildPrompt({ document, selection, instruction }),
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`模型接口返回 ${response.status}: ${text.slice(0, 200)}`);
    const payload = JSON.parse(text);
    const raw = payload?.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(raw);
    if (!parsed?.proposed || typeof parsed.proposed !== 'string') {
      throw new Error('模型没有返回 proposed 字段');
    }
    return {
      proposed: parsed.proposed,
      rationale: parsed.rationale || '按你的指令重写了选中的这一段。',
      provider: 'llm',
      mock: false,
      warning: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function createProposal(input) {
  const mode = (process.env.PROVIDER || 'mock').toLowerCase();
  if (mode === 'llm') {
    try {
      return await callCompatibleLLM(input);
    } catch (error) {
      const fallback = mockRewrite(input);
      return {
        ...fallback,
        provider: 'mock-fallback',
        mock: true,
        warning: `真实模型调用失败，已回退到本地演示改写：${error.message}`,
      };
    }
  }
  return mockRewrite(input);
}
