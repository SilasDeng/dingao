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
│  ├─ app.js                       # Express app（API + 本地静态托管）
│  ├─ index.js                     # 本地启动入口
│  ├─ provider.js                  # mock / OpenAI 兼容模型适配
│  └─ mockProvider.js              # 确定性演示改写
├─ api/index.js                    # Vercel Function 入口
├─ vercel.json                     # Vercel 构建与 /api 路由
├─ scripts/smoke.mjs               # API 冒烟测试
├─ .github/workflows/pages.yml     # 前端 GitHub Pages（可选）
├─ render.yaml                     # Render 部署（需要绑卡时可用）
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
免费、不绑卡的方案是 **Vercel**：前端静态页和 API Function 放在同一个项目里，一个链接。

### 方式 A：Netlify（推荐，不绑卡，通常不要求手机）

1. 打开 `https://app.netlify.com/start`，用 GitHub 登录。
2. 选择仓库 `SilasDeng/dingao`。
3. Netlify 会读取根目录的 `netlify.toml`：
   - 构建 `npm run build`，发布 `dist`
   - `/api/*` 转发到 `netlify/functions/api.js`
   - `netlify/functions/api.js` 用 `serverless-http` 包住 Express
4. 环境变量可留空，默认 `PROVIDER=mock`。
5. 部署后访问 `https://你的项目.netlify.app/api/health`。

### 方式 B：Vercel（不绑卡，但可能需要手机验证）

1. 在 Vercel 导入 GitHub 仓库 `SilasDeng/dingao`。
2. Framework Preset 会自动识别为 Vite；Build Command 用 `npm run build`，Output Directory 用 `dist`。
3. Vercel 会读取根目录 `vercel.json`：
   - `/api/*` 重写到 `api/index.js`
   - `api/index.js` 导出 `server/app.js`
4. 环境变量可留空，默认 `PROVIDER=mock`。
5. 部署后访问 `https://你的项目.vercel.app/api/health`。

### 方式 C：前端 Pages + 后端 Render

Render 目前可能要求绑卡验证；如果以后可用：

1. 在 Render 新建 Web Service，Build Command：`npm install && npm run build`，Start Command：`npm start`。
2. 部署后访问 `https://你的服务.onrender.com/api/health`。
3. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions → Variables** 添加 `VITE_API_BASE_URL=https://你的服务.onrender.com`。
4. 推送后 `.github/workflows/pages.yml` 会部署前端。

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
