# 桌面端验证记录

## 当前状态

插件 1.0.4 为本地候选版，精确匹配 DSH Desktop 0.4.0-rc.2。macOS arm64 上的 89 项自动化测试、Electron 组件测试和正式 DSH 原生工具离线验收通过。在线模型请求在工具调用前返回认证错误。Windows 和 Linux 桌面、两个独立窗口之间的切换、跨工作区实机隔离、崩溃恢复及长期运行尚未验证。旧版记录见[版本历史](../CHANGELOG.md)。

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
- 本机 Electron 默认解压器无法载入原生模块。本轮核对下载包与锁定版 npm 包内的 SHA-256 后使用 macOS 的 `ditto` 解压。通过 `ELECTRON_OVERRIDE_DIST_PATH` 指向该运行时，重新执行 `npm run test:electron`，两种模式都通过。

## 正式版 DSH Desktop

- 隔离配置加载候选包，检查注册表中有 13 个工具，每个工具的超时设置为 35 秒。移除后重启，注册数量为 0。
- 在桌面端使用第三方插件入口安装本地 tgz，核对 v1.0.4、组件运行状态和已开启的自动开关。在专用会话打开本机测试页后，手动输入和查询成功，并能把焦点交还对话区。两次在线请求均在工具调用前收到“API 密钥无效（AUTH）”。本轮没有修改模型和认证设置。恢复认证后还需用原生对话复测在线调用及停止生成。
- 已安装插件的 18 个构建文件与本地提交逐字节相同。关闭自动开关后停用插件，设置区域随之移除。原生网页仍保留测试词和查询计数。切换至新会话未显示原页面，返回后原标签和结果仍在。重新启用时自动开关保留关闭状态，核验后已恢复原选择。这些手动检查只验证桌面界面和页面生命周期。

### 正式版原生工具离线验收

通过 DSH 的插件管理临时安装测试命令。在项目专用会话中手动发起命令，使用该会话的 Agent 和 `ctx.tools.execute`，保留原生工具权限、插件确认、实际右侧栏和 WebView。内容来自 `npm run test:page` 的本机静态页。没有调用在线模型，临时命令不随插件交付。

| 验收路径 | 实际结果 |
| --- | --- |
| 自动模式打开、读取、输入、点击和复读 | 无标签时请求打开回环地址，先询问本机授权。选择本会话自动后，页面返回测试词 DeepSeek，查询和指针按下各一次。 |
| 手动接管和恢复 | 点击网页输入框后回到 DSH 对话区。下一次读取只允许单次发送或取消。批准后返回三个控件和正确计数，未误报取消。 |
| 敏感点击与旧编号 | 即使已有会话授权，模拟提交仍需单次确认。取消后页面保持原结果。连续两次读取后，用第一次的编号点击被拒绝，查询次数没有增加。 |
| 手动模式替换和重读 | 关闭开关后再次打开同一地址，先提示未保存内容可能丢失。替换后页面计数归零。分别批准读取、输入、查询和复读，查询和指针按下仍各一次。 |
| 停止与隔离 | 12 秒等待期间发出工具取消信号或切换至空白新会话，操作均中止。待确认时取消或最小化窗口，弹窗关闭。切回后没有重放。 |
| 卸载与清理 | 移除主插件后原网页仍在。首次卸载后还能手动继续查询。第二轮卸载后重启，原会话注册数量从 13 降到 0。移除测试命令，核对两个包均已从安装列表、依赖及插件目录移除，关闭测试标签和本机服务。 |

最小化测试后，自动化工具恢复窗口时没有重新取得对话框的输入焦点。正常重启 DSH 后恢复，随后才核对注册数量。本轮未单独确认最小化后无需重启即可继续自动化输入的路径。
