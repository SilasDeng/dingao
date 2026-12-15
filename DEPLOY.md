# 部署清单

## 先明确边界

GitHub 能托管**代码**和**前端静态页**，但不能运行 Express 后端。  
不绑卡的方案是 **Netlify 或 Vercel**：前端静态页和 API Function 放在同一个项目，一个链接。

## 方案 A：Netlify（推荐，不绑卡，通常不要求手机）

1. 打开 `https://app.netlify.com/start`，用 GitHub 登录。
2. 选择仓库 `SilasDeng/dingao`。
3. Netlify 自动读取 `netlify.toml`：
   - build: `npm run build`
   - publish: `dist`
   - functions: `netlify/functions`
   - `/api/*` 重写到 `/.netlify/functions/api/:splat`
4. 环境变量可留空，默认 `PROVIDER=mock`。
5. 部署后验证：

   ```text
   https://你的项目.netlify.app/api/health
   ```

## 方案 B：Vercel（不绑卡，但可能要求手机验证）

1. 打开 Vercel，使用 GitHub 登录。
2. 导入仓库 `SilasDeng/dingao`。
3. Framework Preset 自动识别为 Vite：
   - Build Command：`npm run build`
   - Output Directory：`dist`
4. Vercel 会自动读取根目录 `vercel.json`：
   - `/api/*` → `api/index.js`
   - `api/index.js` 导入 `server/app.js`
5. 环境变量可以先不填，默认 `PROVIDER=mock`。
6. 部署完成后验证：

   ```text
   https://你的项目.vercel.app/api/health
   ```

   应返回：

   ```json
   { "status": "ok", "provider": "mock", "mock": true }
   ```

7. 打开主页，走一遍：
   选段 → 更严谨 → 生成改动提案 → 接受并写入 → 撤销。

## 方案 C：Render（需要绑卡时再用）

Render 现在可能会要求信用卡验证。配置见仓库 `render.yaml`：

- Build Command：`npm install && npm run build`
- Start Command：`npm start`
- 环境变量：`PROVIDER=mock`
- 单服务同时托管前端和 API，同源，不需要 CORS

## 方案 D：自己的服务器（腾讯云等）

1. 安装 Node.js 22+。
2. `git clone`，`npm install && npm run build`。
3. `npm start` 启动，端口 3001。
4. 用 Nginx 反代 80/443 到 3001。
5. 当前无登录，不要直接暴露为生产 API；需要加限流、鉴权、日志。

## 安全边界

- `.env` 不提交；
- `LLM_API_KEY` 只在后端；
- 当前 MVP 没有登录、数据库、多人协作，这是故意的范围控制；
- CORS 目前是 demo 级别（允许任意来源），加登录后必须改白名单。

## 部署后验收

- [ ] `/api/health` 返回 `status: ok`
- [ ] 选中文本、生成提案
- [ ] diff 同时有删除和新增
- [ ] 拒绝不改正文
- [ ] 接受只改选区
- [ ] 撤销回到改动前
- [ ] 手机宽度不横向溢出
- [ ] Mock 结果有明确标注
