# Dairy Deploy App

这是一个独立、可部署的新版本，不会修改父目录中的原始设计材料。

## 已包含

- 引导式日记输入与自由编辑
- 编辑中的草稿自动保存在当前浏览器，刷新后可恢复
- 服务端 DeepSeek API 代理，浏览器不会接触 DeepSeek Key
- 专门为真实日记写作设计的系统 Prompt
- Firebase 匿名登录与 Firestore 云同步
- Firebase 未配置或连接失败时，自动使用浏览器本地存储
- Vercel Serverless Functions 与部署配置

## 1. 本地运行

需要 Node.js 18 或更高版本。

```bash
cd deploy-app
npm install
vercel dev
```

代码检查和接口自动测试：

```bash
npm run check
npm test
```

复制 `.env.example` 为 `.env.local`，至少填写：

```dotenv
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_MODEL=deepseek-v4-flash
```

浏览器打开 Vercel CLI 输出的本地地址。访问 `/api/health` 可检查 DeepSeek
和 Firebase 环境变量是否齐全。

## 2. 配置 Firebase

1. 在 Firebase Console 创建项目。
2. 创建一个 Web App，并从项目设置中取得 Web 配置。
3. 在 Authentication 中启用 Anonymous 匿名登录。
4. 创建 Firestore Database。
5. 在 Authentication 的 Authorized domains 中加入正式 Vercel 域名。
6. 使用 Firebase CLI 选择项目并部署当前目录的规则：

```bash
firebase login
firebase use --add
firebase deploy --only firestore:rules
```

7. 把 `.env.example` 中的 Firebase 环境变量填入 Vercel。

## 3. 部署到 Vercel

在 Vercel 新建项目，并把 Root Directory 设置为：

```text
deploy-app
```

在项目环境变量中填写 `.env.example` 内的所有变量，然后重新部署。

建议先只配置 `DEEPSEEK_API_KEY` 完成第一次部署。打开以下地址检查：

```text
https://你的域名/api/health
```

应返回：

```json
{
  "ok": true,
  "deepseekConfigured": true,
  "deepseekModel": "deepseek-v4-flash",
  "firebaseConfigured": false
}
```

此时 AI 写作已经可用，日记会先保存在当前浏览器。随后配置 Firebase，
部署 Firestore Rules，并重新部署 Vercel；再次访问 `/api/health` 时，
`firebaseConfigured` 应变为 `true`。

Firebase 的最低必填环境变量是 `FIREBASE_API_KEY`、
`FIREBASE_AUTH_DOMAIN`、`FIREBASE_PROJECT_ID` 和 `FIREBASE_APP_ID`。

也可以从本目录运行：

```bash
vercel
vercel --prod
```

## 隐私与安全

- `DEEPSEEK_API_KEY` 只能配置在 Vercel 环境变量中，不能放到前端文件。
- DeepSeek 接口包含基础的 IP 频率限制，但 Serverless 内存限流不能替代完整防护。
  正式公开发布前，建议在 Vercel Firewall 中为 `/api/deepseek` 增加速率限制。
- Firebase Web Config 是客户端标识，不是管理员密钥；数据访问由
  `firestore.rules` 控制。
- 当前版本使用匿名身份。用户清除浏览器站点数据后会获得新的匿名身份，
  因此正式产品建议后续增加邮箱或第三方登录。
- 如果允许公众注册和长期使用，建议启用 Firebase App Check，并为匿名登录、
  Firestore 写入量和 DeepSeek 接口设置预算告警。
- 浏览器草稿和离线缓存存放于 localStorage，并未在设备上额外加密。

## 原始材料

父目录中的以下文件未被修改：

- `index.html`
- `ios-frame.jsx`
- `primitives.jsx`
- `screens-main.jsx`
- `screens-other.jsx`
- `tweaks-panel.jsx`
- `app.jsx`
- `data.js`
- `design-canvas.jsx`

这个目录是独立的新实现。待原始项目能够被正常读取和运行后，可以再把其中
需要保留的视觉组件逐步迁入本目录，而不用动 DeepSeek、Firebase 和 Vercel
后端结构。
