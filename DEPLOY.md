# 部署清单

## 先明确边界

GitHub Pages 只能托管前端静态文件，不能运行 Express。  
所以代码可以全在 GitHub，但运行时必须拆：

```text
GitHub（代码）
  ├─ GitHub Pages（前端静态页）
  └─ Render / 你的服务器（Express API）
```

## 方案 A：一个 Render 服务（推荐先跑通）

优点：前端和 API 同源，不需要 CORS，也不需要 GitHub Pages。  
缺点：运行时不在 GitHub 域名下，链接是 `onrender.com`。

1. 把 `dingao` 推到 GitHub 仓库。
2. 在 Render 新建 **Web Service**，连接该仓库。
3. Build Command：

   ```bash
   npm install && npm run build
   ```

4. Start Command：

   ```bash
   npm start
   ```

5. 环境变量：

   ```text
   NODE_ENV=production
   PROVIDER=mock
   ```

6. 部署完成后打开：

   ```text
   https://你的服务.onrender.com/
   https://你的服务.onrender.com/api/health
   ```

7. 走一遍：选段 → 更严谨 → 生成 → 接受 → 撤销。

## 方案 B：前端 GitHub Pages + 后端 Render

### 1. 先部署后端

按方案 A 部署，但只把 Render 当 API：

```text
NODE_ENV=production
PROVIDER=mock
CORS_ORIGIN=https://你的用户名.github.io
```

确认：

```bash
curl https://你的服务.onrender.com/api/health
```

### 2. 在 GitHub 配变量

仓库 **Settings → Secrets and variables → Actions → Variables**：

```text
VITE_API_BASE_URL = https://你的服务.onrender.com
```

### 3. 推送并部署前端

把代码推到 `main` 后，`.github/workflows/pages.yml` 会自动构建并部署。

项目页面的地址会是：

```text
https://你的用户名.github.io/仓库名/
```

如果仓库名不是 `你的用户名.github.io`，工作流会自动把 `VITE_BASE_PATH` 设为 `/仓库名/`。

### 4. 检查

- 打开 Pages 页面，开发者工具 Network 里 `/api/health` 应返回 200；
- 不要出现 `API 未连接`；
- 选段后生成提案，来源/理由和 diff 正常；
- 接受后撤销能回到原文。

## 方案 C：自己的服务器（腾讯云等）

1. 安装 Node.js 22+。
2. `git clone` 仓库，`npm install && npm run build`。
3. 用 `pm2` 或 systemd 跑 `npm start`。
4. Nginx 反代 80/443 到 3001。
5. 配置 `CORS_ORIGIN`，前端设置 `VITE_API_BASE_URL`。
6. 不要把 3001 直接暴露成无鉴权公网 API；这是 Demo，不是生产。

## 安全边界

- `.env` 不提交；
- `LLM_API_KEY` 只在后端；
- 生产环境至少加限流、请求大小限制和鉴权；
- 当前 MVP 没有登录、数据库、多人协作，这是故意的范围控制。

## 部署后验收

- [ ] `/api/health` 返回 `status: ok`
- [ ] 选中文本、生成提案
- [ ] diff 同时有删除和新增
- [ ] 拒绝不改正文
- [ ] 接受只改选区
- [ ] 撤销回到改动前
- [ ] 手机宽度不横向溢出
- [ ] Mock 结果有明确标注
