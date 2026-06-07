# 诗签部署说明

当前根目录是可部署运行版，`design.html` 是原始设计画布。

## 需要上传到 GitHub 的文件

上传根目录中的全部运行文件和以下文件夹：

- `index.html`
- `design.html`
- `runtime-app.jsx`
- `app-services.js`
- 原始设计文件：`data.js`、`primitives.jsx`、`screens-main.jsx`、`screens-other.jsx`、`app.jsx`、`design-canvas.jsx`、`tweaks-panel.jsx`
- `api/`
- `package.json`
- `vercel.json`
- `firestore.rules`
- `.env.example`

不要上传真实 `.env`，也不要把 DeepSeek API Key 写进任何代码文件。

## Vercel 环境变量

在 Vercel Project Settings -> Environment Variables 添加：

```text
DEEPSEEK_API_KEY
DEEPSEEK_MODEL=deepseek-chat
FIREBASE_API_KEY
FIREBASE_AUTH_DOMAIN
FIREBASE_PROJECT_ID
FIREBASE_STORAGE_BUCKET
FIREBASE_MESSAGING_SENDER_ID
FIREBASE_APP_ID
```

Firebase 六项配置来自 Firebase Console -> Project settings -> Your apps -> Web app。

## Firebase

1. Authentication 中启用 Anonymous。
2. 创建 Cloud Firestore。
3. 把 `firestore.rules` 内容粘贴到 Firestore -> Rules，点击 Publish。

## 部署后检查

- 上传前可在 `D:\dairy` 运行 `npm test` 做静态检查。
- 打开 `/api/health`，确认返回 `ok: true`。
- 首页能看到原设计样式。
- 写一篇日记并保存，刷新页面后仍然存在。
- 写一篇日记并点“摇签求诗”，结果页应显示 `DEEPSEEK`。
- 打开 `/design.html`，应看到完整原始设计画布。

如果 DeepSeek Key 曾出现在截图或聊天中，请先在 DeepSeek 控制台撤销旧 Key，再把新 Key 填入 Vercel。
