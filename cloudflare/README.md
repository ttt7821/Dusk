# dusk · Cloudflare Workers 部署版

这个目录包含网页、Worker API 和 SQLite Durable Object 配置。首次部署使用云端空数据库。访客通过当前浏览器的 Cookie 访问自己的记录。晚安搭子可分享网页链接，或手动输入完整邀请码。

## Windows 部署

使用 Node.js 24 LTS。当前锁定的 Cloudflare CLI 声明支持 Node.js 24.22.0 及更新的 24.x 版本。打开 PowerShell，在本目录执行以下命令。第一次使用 Cloudflare CLI 时，脚本会打开浏览器请求登录授权。

```powershell
.\deploy.cmd
```

默认 Worker 名为 `dusk`。若想另外创建一个测试站，先修改 `cloudflare.config.ts` 里的 `name`。执行部署会更新所选 Cloudflare 账号中这个名称的 Worker。若 CLI 提示选择账号，请选择拥有该 Worker 的账号。部署成功后打开终端输出的 `workers.dev` 地址。

脚本会在缺少依赖时按锁文件安装，然后登录并运行 `cf deploy`。Cloudflare CLI 会构建网页和后端，并配置云端 SQLite Durable Object。控制台的静态上传入口只处理网页资源，完整项目请从本目录运行脚本，避免将源码和 `node_modules` 拖到上传区。

## 本地验证

安装依赖后，`npm run dev` 启动本地 Workers 预览，`npm run build` 仅构建，`npm test` 用本地 SQLite 检查 Worker API 的新访客、事项保存与重读、访客隔离和对局邀请。

云端版从空库开始。仓库根目录的本机版数据库不会自动同步。访客清除 Cookie 或换浏览器会失去原记录的访问权限，可在「我的 → 个人资料」导出数据。原局域网内测管理属于本机版。
