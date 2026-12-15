import assert from 'node:assert/strict';
import test from 'node:test';
import { mockRewrite } from '../server/mockProvider.js';

const selection = { text: '远程办公一定能让团队更高效。' };

test('更严谨：弱化绝对化表达并补条件', () => {
  const result = mockRewrite({ selection, instruction: '把这段改得更严谨，补一个限定条件' });
  assert.equal(result.mock, true);
  assert.match(result.proposed, /往往/);
  assert.match(result.proposed, /前提/);
  assert.notEqual(result.proposed, selection.text);
});

test('压缩：结果更短', () => {
  const longSelection = {
    text: '远程办公一定能让团队更高效。会议变少了，通勤消失了，产出似乎自然提高。但真正决定效率的，是信息是否透明。',
  };
  const result = mockRewrite({ selection: longSelection, instruction: '压缩到一半，保留核心判断' });
  assert.ok(result.proposed.length < longSelection.text.length);
});

test('默认：补一个反例，不返回原文', () => {
  const result = mockRewrite({ selection, instruction: '再改一下' });
  assert.notEqual(result.proposed, selection.text);
  assert.match(result.rationale, /反例/);
});
