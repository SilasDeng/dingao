import app from '../server/app.js';

// Vercel Node Function: 所有 /api/* 请求通过 vercel.json 的 rewrite 进入这里。
export default app;
