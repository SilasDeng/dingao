# 从 0 手搓「定稿」：学习路径

这份文档不是 API 手册，而是“你自己重做一遍”的顺序。每一步都可以先跑现有代码，再删掉重写。

## 第 1 步：只做“选区”

先不要接 AI。只做一个 textarea：

- 用户拖动选中文本；
- 记录 `selectionStart` / `selectionEnd`；
- 页面显示“第几到第几字、选了什么”。

你要先感受到：**选区是一个明确的数据结构，不是一句自然语言。**

对应文件：`src/App.jsx` 的 `syncSelection`。

练习：

- 选中时显示字数；
- 没选中时禁用“生成提案”；
- 点“选中第 1 段试试”自动设置选区。

## 第 2 步：做“提案”而不是“直接改”

后端不要返回“新全文”，只返回：

```json
{
  "proposed": "只替换选区的新文本",
  "rationale": "为什么这样改"
}
```

前端拿到后先存起来，不写回正文。  
这是整个产品的分界线：**AI 的输出只是提案，不是事实。**

对应文件：

- `server/index.js` 的 `/api/propose`
- `src/components/ProposalPanel.jsx`

## 第 3 步：做 diff

不要只显示“修改后”，要同时显示删除了什么、增加了什么。

后端用 `diffWords(original, proposed)` 生成数组，前端用颜色渲染：

- 红色删除线：原来的字；
- 绿色背景：新加的字；
- 普通文本：没变的部分。

对应文件：`src/components/ProposalPanel.jsx` 的 `Diff`。

练习：

- 只改一个词，观察 diff；
- 把整段替换，观察 diff 是否还可读；
- 思考：diff 太长时要不要折叠？

## 第 4 步：接受 / 拒绝 / 撤销

“接受”不是 `setText(proposed)`，而是：

1. 把 `document` 的 `[start, end)` 替换成 `proposed`；
2. 保留替换前的全文；
3. 生成一条 history；
4. 允许撤销。

对应文件：`server/index.js` 的 `/api/apply`，以及 `App.jsx` 的 `handleApply` / `handleUndo`。

练习：

- 写入后立刻撤销，确认正文回到原文；
- 只允许撤销最近一次写入；
- 思考：如果用户连续接受 3 次，怎么撤销到第 2 次？

## 第 5 步：把“控制”做成界面

产品不是靠文案说“可控”，而是靠界面让用户看见：

- 选区卡片：第几到第几字；
- “选区外内容不会被修改”；
- 提案标签：等待你定稿；
- 写入后的“撤销这次写入”；
- Mock 结果明确标注。

对应文件：`src/components/ProposalPanel.jsx`、`src/styles.css`。

## 第 6 步：接真实模型

先保持 `/api/propose` 的返回结构不变，只替换 `server/provider.js`：

- `PROVIDER=llm`；
- 调 OpenAI 兼容接口；
- 在 prompt 里强调“只改写选中文本，不新增事实”；
- 失败时回退到 mock，并在返回值里标注。

练习：

- 把模型 temperature 调低；
- 对比“只返回改写文本”和“返回整篇文档”的差异；
- 如果模型返回整篇，前端如何拒绝？

## 第 7 步：部署

先明确边界：

- GitHub Pages 只能放前端静态文件；
- Express 后端需要 Render / Railway / 自己的服务器；
- 前端通过 `VITE_API_BASE_URL` 找后端；
- 密钥只在后端。

顺序：

1. 本地 `npm run build && npm start`，确认 3001 能跑；
2. 后端上 Render，拿到 HTTPS 地址；
3. 配 `VITE_API_BASE_URL`，前端上 Pages；
4. 用手机/无痕窗口打开公开链接，走一遍主流程。

## 最后：产品判断

每做完一步，问自己：

> 用户看到这个界面，第一反应是“AI 好厉害”，还是“修改终于可控”？

如果是前者，说明你还在做“AI 写作工具”。  
如果是后者，才是「定稿」。
