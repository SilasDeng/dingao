import { setTimeout as sleep } from 'node:timers/promises';

const base = process.env.SMOKE_BASE || 'http://127.0.0.1:3001';
const document = '远程办公一定能让团队更高效。\n\n这是一段用于测试的原文。';
const selection = { start: 0, end: 14, text: '远程办公一定能让团队更高效。' };

async function json(url, options) {
  const response = await fetch(`${base}${url}`, options);
  const data = await response.json();
  if (!response.ok) throw new Error(`${url} ${response.status}: ${JSON.stringify(data)}`);
  return data;
}

const health = await json('/api/health');
console.log('health', health);

const proposal = await json('/api/propose', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    document,
    selection,
    instruction: '把这段改得更严谨，补一个限定条件',
  }),
});
console.log('proposal', {
  provider: proposal.provider,
  mock: proposal.mock,
  proposed: proposal.proposed.slice(0, 80),
  diffParts: proposal.diff.length,
});

await sleep(100);
const applied = await json('/api/apply', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    document,
    start: selection.start,
    end: selection.end,
    replacement: proposal.proposed,
  }),
});
console.log('apply', {
  changeId: applied.changeId,
  replaced: applied.content.slice(0, 40),
  originalPreserved: applied.content.includes('这是一段用于测试的原文。'),
});
