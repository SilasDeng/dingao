import app from './app.js';

const PORT = Number(process.env.PORT || 3001);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[dingao] http://127.0.0.1:${PORT} provider=${process.env.PROVIDER || 'mock'}`);
});
