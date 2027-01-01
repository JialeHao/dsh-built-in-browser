# 桌面端验证记录

## 当前状态

插件 1.0.4 为本地候选版，精确匹配 DSH Desktop 0.4.0-rc.2。本轮在 macOS arm64 核验。Windows 和 Linux 桌面、多窗口切换、崩溃恢复及长期运行仍未完成实机验证。旧版记录已移至[版本历史](../CHANGELOG.md)。

## 1.0.4 兼容性核对（2027-01-01）

- 核对对象为 DSH 0.4.0-rc.2。npm `latest`、`next` 均指向 0.4.0-rc.2；官方标签 `dsh-v0.4.0-rc.2`，提交 29eacede。旧声明的 `engines.dsh: 0.3.0-rc.5` 是精确范围，会拒绝新宿主。
- 以无 blob 浅克隆取得 `dsh-v0.3.0-rc.5` 与 `dsh-v0.4.0-rc.2`，对插件依赖的路径逐文件 `git diff`：
  - 宿主侧 SDK（npm 包）：`@deepseek-ai/dsh-client-connection` 的 `rpc.d.ts` 无差异；`@deepseek-ai/dsh-tools` 的 `contracts.d.ts` 仅注释变化；`tools.register()` 与 `connection.rpc.handle()` 仍绑定调用方 Context；`agent.session.id` 保留。0.4 的 SDK 要求 `@deepseek-ai/cordis ~4.3.0`。
  - 桌面桥接与 WebView：`apps/desktop/src/browser-guests.ts`、`preload-browser.ts`，`ui-sidebar-browser` 的 `ElectronWebviewPresentation.ts`、`ElectronWebViewImpl.ts`，以及 `ui-primitives` 的 `Switch.tsx` 零差异；该包只有俄语文案和一个 CSS 规则变化。分区前缀 `dsh-sidebar-browser-`、`data-sidebar-browser-frame="webview"`、`window.__ModuleLoader__.load({ id, factory })` 保留。
  - 右侧栏：`ui-sidebar-right` 有较大重构（`service.ts`、`SidebarRight.tsx`、`stores.ts`、新增 session-views 与 seat）。插件依赖的 `data-sidebar-right-session/-open/-panel/-tab` 与 `data-dockkit-float` 在两个标签中出现次数一致；`sidebarRight.commandTarget(element)`、`openTabs`、`openTab(kind, { params })` 的签名与实现逻辑不变；`BROWSER_KIND` 仍为 `browser`，标签参数仍含 `url`。
  - 工作区：`@deepseek-ai/dsh-api-workspace-controller` 仍是带 `dsh.client` 清单的客户端模块并提供 `workspaces` 服务；`workspaces.list.getSnapshot()` 仍返回 `{ items, phase, … }`，`WorkspaceView.path` 与 `sessionIds` 保留。宿主对未知的 `dsh.client.inject` 包名静默跳过，因此清单中的 inject 条目保持不变，并新增测试锁定。
- 0.4 的客户端类型包新增了对 cordis `Context` 的 `connection` 增强，与宿主句柄类型不再重叠；`src/index.ts` 的 `ctx.get('connection')` 断言改为经 `unknown` 中转。该次核对之后另行接入官方服务类型和桌面宿主识别。
- 兼容性提交 `30b8e0e` 最初用 Node.js 26.15.1 通过 55 项测试、依赖审计和打包预览。后续构建切换到 Node.js 24，结果见下文。

## 自动化测试

- 在 Node.js 24.24.0 和 npm 11.21.3 上运行 `npm ci`、`npm test` 和官方源依赖审计。Biome 格式与静态检查、TypeScript 7 编译、构建和 89 项测试通过，审计报告 0 个已知漏洞。测试读取构建后的文件，并逐个比对源码映射内的 TypeScript。
- jsdom 和模拟宿主覆盖自动和手动模式的打开、读取、输入、点击和复读，以及旧编号、对话框焦点恢复、内网授权、确认期间重新导航、遮盖边界与中英文切换。还覆盖模拟双窗口的授权隔离和后台不读取、工作区重复归属、领取期间瞬时切换会话、空闲轮询、超时清理、停用和截图。按钮回调以测试事件触发。
- 使用对应版本的官方客户端、宿主、Electron 和 React 类型核对调用接口。模拟 web、cli 和未知配置时无工具或通信通道注册。桌面宿主使用 `profileContext.name` 识别，通道为 `/dsh-built-in-browser-v1`。

## Electron 组件集成

`npm run test:electron` 使用 Electron 44.11.5、DSH 0.4.0-rc.2 的 `ElectronWebviewPresentation` 和构建后的客户端。页面在隔离分区中从内存加载。窗口、WebView 和对话框来自 Electron，工作区、请求、会话与侧栏服务由测试提供。点击事件仅发给测试窗口。

- 自动及手动模式完成新标签打开、快照、填写 DeepSeek、点击查询和复读。指针按下与查询计数均为一次，旧编号被拒绝。
- 拒绝敏感点击，转移焦点到网页再点回对话区，单次批准后复读成功。截图预览加载成功，仅回传文字。取消、切换会话能结束待确认请求，停用后网页保留。
- 本机 Electron 默认解压器无法载入原生模块。本轮核对下载包与锁定版 npm 包内的 SHA-256 后使用 macOS 的 `ditto` 解压，直接启动同一测试入口。

## 正式版 DSH Desktop

- 隔离配置加载候选包，检查注册表中有 13 个工具，每个工具的超时设置为 35 秒。移除后重启，注册数量为 0。
- 在已登录的桌面端使用第三方插件入口安装本地 tgz，核对 v1.0.4、组件运行状态和已开启的自动开关。在专用会话打开本机测试页后，手动输入和查询成功，并能把焦点交还对话区。两次在线请求均在工具调用前收到 `AUTH`，未验证在线模型驱动。
