import serverless from 'serverless-http';
import app from '../../server/app.js';

// Netlify Functions 入口：把 Express app 包成 Lambda handler。
export const handler = serverless(app);
