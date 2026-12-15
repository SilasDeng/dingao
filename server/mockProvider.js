const OPENERS = {
  rigor: '这一判断成立的前提是：信息透明、决策可追溯，并且团队对同一份事实有共识。',
  counter: '不过，这个判断也有反例：当协作依赖高密度即时讨论时，远程反而会增加沟通成本。',
  concise: '远程办公不一定提高效率，真正起作用的是信息透明与决策可追溯。',
};

function splitSentences(text) {
  return text
    .split(/(?<=[。！？!?])/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function clamp(text, max = 220) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= max) return normalized;
  return `${normalized.slice(0, max - 1)}…`;
}

/**
 * 这是一个确定性的演示改写器。
 * 它的目的不是冒充大模型，而是让前端在没有 API Key 时也能完整演示
 * 「提案 → diff → 接受 / 拒绝」的控制流程。
 */
export function mockRewrite({ selection, instruction }) {
  const original = selection.text.trim();
  const text = instruction.trim();
  let proposed = original;
  let reason = '按你的指令，只重写选中的这一段。';

  if (/压缩|精简|简短|短一点/.test(text)) {
    const sentences = splitSentences(original);
    proposed = sentences.slice(0, Math.max(1, Math.ceil(sentences.length / 2))).join('');
    if (proposed.length > 110) proposed = clamp(proposed, 110);
    reason = '压缩为更短版本，保留原段落的核心判断。';
  } else if (/严谨|限定|条件|客观|反例/.test(text)) {
    proposed = original
      .replace(/一定/g, '往往')
      .replace(/必然/g, '可能')
      .replace(/所有人/g, '不少人');
    if (proposed === original) proposed = `${original} ${OPENERS.rigor}`;
    else proposed = `${proposed} ${OPENERS.rigor}`;
    reason = '弱化绝对化表达，并补上一个成立条件。';
  } else if (/正式|专业|书面/.test(text)) {
    proposed = original
      .replace(/我觉得/g, '我认为')
      .replace(/挺/g, '较为')
      .replace(/很多/g, '不少')
      .replace(/东西/g, '内容');
    if (proposed === original) proposed = `${original} 这一判断仍需结合具体场景验证。`;
    reason = '调整为更正式、可引用的书面表达。';
  } else {
    proposed = `${original} ${OPENERS.counter}`;
    reason = '保留原判断，同时补上一个反例，避免单边结论。';
  }

  if (proposed === original) {
    proposed = `${original} 这段仍需要补充一个限定条件。`;
    reason = '原文没有明显可替换的表达，补充一个限定条件。';
  }

  return {
    proposed,
    rationale: reason,
    provider: 'mock',
    mock: true,
    warning: '当前为本地演示改写，不调用外部模型；接入真实模型后响应结构不变。',
  };
}
