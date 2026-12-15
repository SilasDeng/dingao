import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { diffWords } from 'diff';
import { createProposal } from './provider.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PROVIDER = (process.env.PROVIDER || 'mock').toLowerCase();

app.disable('x-powered-by');
// 这是无登录的 Demo：允许任意来源，避免 Vercel / 本地端口切换时被 CORS 拦住。
// 如果后续加登录、计费或私有数据，请改成明确的白名单。
app.use(cors({ origin: true }));
app.use(express.json({ limit: '256kb' }));

// Netlify 有时会把函数入口路径一起传给 Express，例如
// /.netlify/functions/api/health。这里统一还原成 /api/health。
app.use((req, _res, next) => {
  const prefix = '/.netlify/functions/api';
  if (req.url?.startsWith(prefix)) {
    req.url = `/api${req.url.slice(prefix.length)}` || '/api';
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'dingao-api',
    provider: PROVIDER,
    mock: PROVIDER !== 'llm',
    timestamp: new Date().toISOString(),
  });
});

function validateProposal(body) {
  if (!body || typeof body !== 'object') return '请求体必须是 JSON';
  if (typeof body.document !== 'string' || !body.document.trim()) return 'document 不能为空';
  if (body.document.length > 20000) return 'document 过长';
  if (!body.selection || typeof body.selection !== 'object') return 'selection 不能为空';
  const { start, end, text } = body.selection;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) {
    return '选区位置不合法';
  }
  if (end > body.document.length) return '选区超出文档范围';
  if (typeof text !== 'string' || !text.trim()) return '选中的文本不能为空';
  if (body.document.slice(start, end) !== text) return '选区与文档内容不一致，请重新选择';
  if (typeof body.instruction !== 'string' || !body.instruction.trim()) return '请填写修改指令';
  if (body.instruction.length > 300) return '修改指令不能超过 300 字';
  return null;
}

app.post('/api/propose', async (req, res) => {
  const error = validateProposal(req.body);
  if (error) return res.status(400).json({ error: { code: 'INVALID_INPUT', message: error } });

  try {
    const { document, selection, instruction } = req.body;
    const result = await createProposal({ document, selection, instruction });
    const original = selection.text;
    const diff = diffWords(original, result.proposed);

    return res.json({
      proposalId: randomUUID(),
      scope: {
        start: selection.start,
        end: selection.end,
        original,
        charCount: original.length,
      },
      proposed: result.proposed,
      rationale: result.rationale,
      diff,
      provider: result.provider,
      mock: result.mock,
      warning: result.warning || null,
    });
  } catch (err) {
    console.error('[propose]', err);
    return res.status(500).json({
      error: { code: 'PROPOSAL_FAILED', message: err?.message || '生成改动提案失败' },
    });
  }
});

app.post('/api/apply', (req, res) => {
  const { document, start, end, replacement } = req.body || {};
  if (typeof document !== 'string' || !Number.isInteger(start) || !Number.isInteger(end)) {
    return res.status(400).json({ error: { code: 'INVALID_INPUT', message: '参数不完整' } });
  }
  if (start < 0 || end <= start || end > document.length) {
    return res.status(400).json({ error: { code: 'INVALID_RANGE', message: '选区不合法' } });
  }
  if (typeof replacement !== 'string') {
    return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'replacement 必须是字符串' } });
  }
  const content = `${document.slice(0, start)}${replacement}${document.slice(end)}`;
  return res.json({
    content,
    changeId: randomUUID(),
    appliedAt: new Date().toISOString(),
    appliedRange: { start, end: start + replacement.length },
  });
});

// 本地生产模式下，同一个服务同时托管前端构建产物和 API。
// Vercel 由静态构建单独托管前端，API 由 api/index.js 进入。
const distDir = path.join(__dirname, '..', 'dist');
if (existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { index: false }));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(distDir, 'index.html'));
    }
    return next();
  });
}

app.use((err, _req, res, _next) => {
  if (res.headersSent) return;
  console.error(err);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '服务内部错误' } });
});

export default app;
