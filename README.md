# 定稿

> AI 可以提议，只有你能定稿。

![定稿界面](docs/preview.png)

这是一个“控制 AI 改稿”的最小全栈产品。它不是聊天框，也不是一键生成全文的工具。AI 只能改你选中的那一段；每次改动先给你看 diff，再由你决定接受、拒绝或撤销。

## 为什么做

AI 改稿真正让人不安的，不是它写得不够好，而是：

- 它可能改到你没让它改的地方；
- 它直接覆盖原文，你看不出改了什么；
- 它写完就走，没有可回退的记录。

所以这个产品只保留一个核心价值：

> **控制 AI 修改。**

用户使用后的第一反应应该是：

> **修改终于可控。**

## 核心流程

```text
选中一段原文
  → 输入修改意图
  → 后端返回 proposal（原始文本 + 建议文本 + diff + 理由）
  → 用户接受 / 拒绝 / 重新生成
  → 接受后只替换选区，并生成可撤销记录
  → 撤销回到改动前
```

## 产品原则

- **只改选中范围**：选区外内容不发送、不修改。
- **先看 diff 再写入**：任何改动不自动进入正文。
- **接受才生效**：拒绝不产生副作用。
- **可撤销**：每次写入保留上一版全文，可回退。
- **Mock 明确标注**：本地演示不会伪装成真实模型结果。

## 技术结构

```text
dingao/
├─ src/
│  ├─ App.jsx                      # 文档、选区、提案、写入、撤销
│  ├─ components/
│  │  ├─ BrandMark.jsx
│  │  ├─ ProposalPanel.jsx         # 选段 / 指令 / 提案 / diff
│  │  └─ HistoryList.jsx           # 改动记录与撤销
│  ├─ main.jsx
│  └─ styles.css
├─ server/
│  ├─ index.js                     # Express API + 生产静态托管
│  ├─ provider.js                  # mock / OpenAI 兼容模型适配
│  └─ mockProvider.js              # 确定性演示改写
├─ scripts/smoke.mjs               # API 冒烟测试
├─ .github/workflows/pages.yml     # 前端 GitHub Pages
├─ render.yaml                     # 后端 Render 部署示例
└─ README.md
```

## 本地运行

需要 Node.js 22+。

```bash
cd dingao
npm install
npm run dev
```

打开 `http://127.0.0.1:5173`。

生产模式（Express 同时托管 `dist` 和 API）：

```bash
npm run build
npm start
# http://127.0.0.1:3001
```

验证：

```bash
npm test       # 改写器单元测试
npm run smoke  # 健康检查 + 提案 + 写入
```

部署细节见 [DEPLOY.md](DEPLOY.md)。

## 接口

### `GET /api/health`

返回服务状态和当前 provider。

### `POST /api/propose`

```json
{
  "document": "全文",
  "selection": {
    "start": 0,
    "end": 14,
    "text": "远程办公一定能让团队更高效。"
  },
  "instruction": "把这段改得更严谨，补一个限定条件"
}
```

返回 `proposalId`、`scope`、`proposed`、`diff`、`rationale`、`provider`、`mock`。

### `POST /api/apply`

```json
{
  "document": "全文",
  "start": 0,
  "end": 14,
  "replacement": "远程办公往往能让团队更高效。…"
}
```

只替换 `[start, end)`，返回新全文和 `changeId`。

## 接入真实模型

默认 `PROVIDER=mock`，不调用外部模型。接入任意 OpenAI 兼容接口：

```bash
cp .env.example .env
# 编辑 .env
PROVIDER=llm
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=你的密钥
LLM_MODEL=gpt-4o-mini
```

密钥只放在后端 `.env`，不要提交到 GitHub，也不要写进前端。

## 部署说明（重要）

GitHub 能托管**代码**和**前端静态页**，但不能运行 Express 后端。  
所以“前端后端都放在 GitHub”要拆成：

- 前端：GitHub Pages
- 后端：Render / Railway / Cloudflare / 你自己的服务器
- 代码：全部在 GitHub

### 方式 A：前端 Pages + 后端 Render

1. 在 Render 新建 Web Service，连接 GitHub 仓库。
2. Build Command：`npm install && npm run build`
3. Start Command：`npm start`
4. 环境变量：`PROVIDER=mock`（或真实模型配置）
5. 部署后访问 `https://你的服务.onrender.com/api/health`。
6. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions → Variables** 添加：
   - `VITE_API_BASE_URL=https://你的服务.onrender.com`
7. 推送后 `pages.yml` 会构建前端到 GitHub Pages。

### 方式 B：只部署一个 Render 服务

Render 的 `npm start` 会同时托管 `dist` 和 `/api`，前后端同源，不需要 CORS。  
适合先让产品跑起来，再拆前端 Pages。

### 不要做的事

- 不要把 `LLM_API_KEY` 写进前端或提交到仓库；
- 不要让前端直接调用模型；
- 不要在没有稳定后端时假装 API 已连接。

## 下一步

- 接入真实模型后，把 `provider.js` 里的 prompt 调成更严格的“只改选区”约束；
- 增加“锁定段落”，让用户连选区都不给 AI；
- 增加版本 diff 浏览与逐句接受；
- 把来源/引用做成可选插件，而不是产品地基；
- 用真实用户测试：他们第一次看到 diff 时，是否真的觉得“可控”。

## License

MIT
