# 桌面端验证记录

## 当前状态

- 插件 1.0.4 待发布，仅声明支持 DSH Desktop 0.4.0-rc.2。已核对本机安装包和官方接口，完成 79 项自动化测试及 macOS 上的 Electron 侧栏组件集成。正式 DSH 0.4.0-rc.2 端到端验收仍待完成。
- 最近一次正式桌面端实测是 1.0.0 在 macOS / 0.3.0-rc.4 上的验收（见下文）。Windows、Linux、多窗口、崩溃恢复与长期稳定性始终未实测。
- 下文按时间顺序追加，早期小节描述的是当时的原型状态，不代表当前实现；与本节冲突时以本节为准。

## 源码基线

官方标签 dsh-v0.3.0-rc.4，提交 22a53e17f6b4c38096bfa655da76c46f2f9887b3。

- 桌面端使用 Electron WebView，网页端使用 iframe。[侧栏浏览器说明](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/client/ui-sidebar-browser/README.zh.md)
- 展开面板包含会话 ID，标签使用 data-sidebar-right-tab。[SidebarRight.tsx](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/client/ui-sidebar-right/src/client/shell/SidebarRight.tsx)
- WebView 带有 sidebarBrowserFrame 标记，name 和 partition 来自宿主预留的租约和分区。[ElectronWebviewPresentation.ts](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/client/ui-sidebar-browser/src/client/electron/ElectronWebviewPresentation.ts)
- 分区按工作区分配，生命周期限于进程。桥接接口提供申请、释放和监听打开请求。页面自动化需要另行验证。[分区管理](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/apps/desktop/src/browser-guests.ts) · [预加载接口](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/apps/desktop/src/preload-browser.ts)

## 原型边界

工具从执行上下文取得会话 ID，模型无权指定目标。渲染端从展开的侧栏中选择唯一可见的匹配页面，检查租约和分区格式，仅在 HTTP(S) 页面执行固定的正文读取脚本。返回上限为 8000 个 UTF-16 代码单元。导航事件、目标变化或任务取消会使结果作废。

DOM 标记和分区格式只用于识别候选对象，无法证明工作区归属。页面正文仍可能含有敏感信息。客户端先展示可编辑预览。当前缺少可靠的自动脱敏，只允许使用无敏感内容的测试页。

## 0.1.0-dev.1 通信实现

宿主通过 Cordis 注册 browser_snapshot 和 /dsh-built-in-browser 通道。Agent 执行上下文决定会话。每个会话仅保留一个等待请求，任务取消、30 秒超时或插件卸载都会释放请求。客户端使用 DSH 原生 Connection RPC，每秒检查一次前台面板，只有 owner 可以领取，回复必须匹配领取方的 Peer、会话和一次性 ID。

客户端按 DSH 的工作区列表跟踪会话所属目录，未分组会话按会话 ID 隔离。目录仅用于本地比较。窗口失焦、页面导航、工作区切换或连接异常会中止审阅。预览使用插件临时对话框，用户可编辑或拒绝。当前实现没有独立后台服务或浏览器进程。

Peer 可能由多个窗口共用。前台检查、会话归属和请求 ID 仍需多窗口实测，不能据此认定已获得可信窗口身份证明。RPC 测试使用模拟传输和模拟 WebView，覆盖请求领取、回传、取消、卸载、超时和用户拒绝。

## 初始验证计划（执行记录见下文）

1. 验证官方客户端插件能否访问宿主文档和现有 WebView 方法。接口受限时记录宿主限制，保留原生隔离。
2. 通过宿主支持的通信机制绑定可信窗口、工作区、会话和请求 ID。实现超时、取消、卸载清理，拒绝错误来源和迟到响应。
3. 接入读取授权、敏感内容处理和工具注册。使用两个工作区、两个会话和含唯一测试文字的本地测试页，核对返回值与当前可见页一致。
4. 切换会话、关闭页面、重载同一地址、取消任务和禁用插件，确认旧结果无法进入对话。完成只读验证后再接入导航、输入与点击。

## 0.1.0-dev.1 宿主实测

在隔离 DSH_HOME 的 web 配置中以本地链接加载本包及其 cordis.patch.yml，使用官方 @deepseek-ai/dsh 0.3.0-rc.4 执行 `dsh web --no-open`。首次加载发现 RPC 注册必须等待 webServer，已补入宿主 inject。修复后启动无激活警告，使用本机认证 HTTP 客户端验证以下结果。

- 宿主首页返回 200，启动资源包含本插件，组合脚本包含当前构建的 client.js。
- 没有等待任务时，poll 返回成功且值为 null。
- 缺少有效任务 ID 时，reply 返回 sidebar/invalid。

该检查覆盖宿主加载、资源分发与路由。普通 Web 客户端缺少 dshDesktop.browser 时会退出。Electron 真实页面、模型调用和人工确认发送仍需单独验证。

## 0.1.0-rc.1 集成验证

测试使用 Linux 虚拟显示器、通过官方 SHA-256 校验的 Electron 44.11.5 和 DSH 0.3.0-rc.4。先独立运行官方 DesktopBrowserGuests、createDesktopBrowserBridge、ElectronWebviewPresentation 组件，再在 Electron 测试窗口加载官方 DSH Web 宿主的完整 UI。测试配置显式启用官方 ui-sidebar-browser，桌面端默认启用此组件。测试配置及驱动位于仓库外，插件包只注册自身。

1. 通过 workspaceRegistry 和 sessionController 创建隔离工作区和会话。使用测试驱动向该会话 Agent 的 ctx.tools.execute 提交原生工具调用。
2. 在没有浏览器标签的会话调用 browser_open，使用回环地址的搜索测试页，确认原生右侧栏创建标签。另在组件测试中验证同一 WebView 的 loadURL 导航。
3. 调用 browser_snapshot，确认返回 e1 查询框和 e2 搜索按钮。测试窗口逐次确认预览。
4. 调用 browser_type 填入 DeepSeek，调用 browser_click 点击 e2，再次调用 browser_snapshot。断言正文包含“DeepSeek 搜索结果”。
5. 每次操作只传递编号和数据，页面检查函数由插件固定。页面时间源、地址、索引、类型和标签等信息参与元素复核。点击消耗快照。相同特征的动态替换仍可能无法区分。

上述链路已跑通。官方生产桌面安装包、原生对话驱动的在线模型、百度真实站点以及多窗口隔离仍待单独验证。云环境未提供模型配置，对 www.baidu.com 的 HTTPS 请求被网络代理以 403 拒绝。测试驱动没有调用系统浏览器。

### 正式版本验收

在有模型访问权限和百度网络访问的正式桌面端，以原生对话请求“使用内置浏览器打开百度，搜索 DeepSeek，然后告诉我搜索结果”。核实所有页面动作均发生在右侧栏、模型返回与页面一致。随后打开另一个会话和窗口，确认任务不会误用其它页面。最后停用并卸载插件，核实工具消失，手动浏览与原生会话仍可使用。

### 安装与移除记录

将 npm pack 生成的 0.1.0-rc.1 压缩包安装到独立测试 profile，重启宿主后重新执行上述五次工具调用，结果通过。移除依赖及 profile 的插件声明并重启，工具注册表中四个名称均已消失，启动资源不再包含插件，原 RPC POST 返回 405。手动打开原生右侧栏 Browser 后可见地址栏 Enter an HTTP(S) address。此项验证覆盖重启后的卸载，运行时停用另有模拟取消测试。

## 0.2.0 开发验证

本机安装的 DeepSeek Harness 和 npm 官方源的 @deepseek-ai/dsh 最新版本均为 0.3.0-rc.4。保持 engines.dsh 原范围。构建使用该版本的工具和连接类型，历史导航和截图接口参照 [Electron WebView 文档](https://www.electronjs.org/docs/latest/api/webview-tag)。

Node.js 24 下使用 jsdom、模拟 WebView 和模拟宿主验证工具注册、打开和读取、填写和点击、按键后重读、滚动、等待、历史导航、刷新和截图。打包后的客户端覆盖手动和自动模式、自动模式拒绝截图、接管中断等待。另有取消、卸载、会话隔离和过期编号测试。元素复核限于主文档前 100 个可用控件及正文前 8000 个 UTF-16 代码单元，无法保证识别所有页面变化。

本轮未运行 Electron 集成或正式桌面端测试。验收时在独立测试会话中完成搜索和结果复读，分别尝试有无历史记录的前进与后退、刷新后使用旧编号、等待中切换会话和停用插件。确认截图只包含该侧栏网页的可见区域，保存的 PNG 可打开，拒绝时不截图，模型只收到操作状态。

### macOS 正式桌面端首次验收（0.2.0 开发版）

在 0.3.0-rc.4 的原生会话记录中核对到打开本机测试页、读取和输入成功。连续三次快照显示相同编号，两次点击均返回失效错误，截图请求在任务取消后结束。尚未确认点击失败的根因，按键、滚动、等待、历史导航、刷新和截图成功路径仍待验证。

复测版保留最近一次快照的控件对象，区分编号失效和页面变化提示。模拟回归覆盖填写后重新读取、拒绝旧编号、使用新编号点击并复读结果。正式版复测时应记录连续快照编号是否更新、失败提示类别及搜索结果是否出现。

### 0.2.0 正式桌面端复测通过

macOS 15.8.4、DSH Desktop 0.3.0-rc.4，使用本地安装包、原生 Agent 和右侧栏 Electron WebView。通过版本化通信通道隔离旧客户端。直接打开两个地址时后退正常，但点击页面链接后曾跳过相邻记录。改用页面历史 API，并保留宿主可用性检查和逐次授权。

最终一轮 21 次调用覆盖全部 11 个工具。搜索结果包含 DeepSeek，重复提交旧按钮编号被拒绝。按键结果为 Enter，滚动 300 像素并等待 500 毫秒后复读一致。点击下一页、后退、前进、刷新分别读到 B、A、B、B。截图经确认后在本地预览，关闭后只回传状态。

同次验收中还验证了手动拒绝快照、接管中断等待和恢复自动开关。会话隔离和停用清理由模拟测试覆盖。Electron 验证在正式桌面端内完成，未另跑独立 Electron 驱动、跨窗口实机测试或线上百度搜索。

## 0.3.0 桌面验收

macOS 正式 DSH Desktop 0.3.0-rc.4 与 npm 官方源版本一致。使用 Node.js 24、npm ci、npm test 和 npm pack，通过插件管理安装本地包。未单独运行 Electron 驱动。

首次在 GitHub Releases 页将局部组件的加载状态误判成整页未就绪。修正后，原生 Agent 在新会话调用一次打开和一次快照，得到 dsh-v0.3.0-rc.4 预发布版及 Bash 可省略 description 的说明，与 GitHub 发布记录一致。

本机延迟渲染页在右侧栏显示输入框和按钮。填写、查询、再次读取后同一页面显示 DeepSeek。重用旧编号被拒绝。模拟删除按钮触发单次确认，拒绝后页面未执行动作。等待 15 秒期间点击网页输入框触发接管，另一次等待中停止生成，均可重新发起请求。

模拟测试检查加载时的两次重读上限、取消重读、局部组件持续加载、重复填写、手动与自动模式、跨会话隔离、超时后迟到响应和停用清理。只对读取进行自动重试。没有对真实页面执行删除或付款。

首次截图审批到期误报为用户取消。修正后不确认截图，约 30 秒收到超时提示，下一次快照正常返回三个控件。最终构建再次完成 GitHub 查询。切回本机会话仍显示原测试页。手动模式确认一次预览后恢复原开关。卸载后新会话报告无 browser_ 工具，原网页仍能手动输入和查询。宿主签名校验通过，未使用系统浏览器。临时回环服务已关闭，未发现插件独立进程或测试端口监听。页面事件监听的释放通过模拟客户端检查，未对正式宿主进程注入检测代码。

## 1.0.0-dev.1 验收（开发中）

2026-12-20，macOS 15.8.4 arm64。应用版本、npm 官方源与 GitHub 最新预发布均为 0.3.0-rc.4，基线与最新版本重合。保留精确宿主范围。用 Node.js 24.24.0 安装依赖并构建，正式 DSH 通过插件管理安装 npm pack 本地包。未单独运行 Electron 驱动。

- 原生会话打开回环测试页，输入 DeepSeek 并点击查询，输出 DeepSeek。确认下拉选择后输出夏，点击复选框后选中，确认悬停后显示提示。每步重新读取。
- 拒绝模拟删除后输出未变。等待 15 秒期间点击网页输入框中断请求，下一次等待经单次确认后启动，用停止生成取消。随后能重读页面。显示模拟密码框后读取被拦截，提示手动验证。未使用真实凭据。
- 关闭自动开关，另一新会话单次批准打开同址，预览显示未选和就绪，确认后发送。返回详情页仍为关闭。恢复原开关并卸载，新会话报告无浏览器工具。关闭临时服务。沙箱内签名检查异常，沙箱外 codesign 严格递归检查通过，应用包内最近 15 分钟无文件改动。
- 模拟测试覆盖敏感词、引用过期、工作区范围、文件控件排除、表格文字和普通网页对话框。嵌套框架和封闭 Shadow DOM 内控件不分配编号。未提供自动文件传输、拖拽或系统弹窗操作。
- 尚缺 Windows、Linux 正式桌面环境。跨平台工作流只做构建和模拟检查，未执行远程任务。多窗口与跨工作区实机隔离、真实登录态复用、崩溃恢复、长期资源消耗、从旧版升级和卸载监听清理未完整验证。未达到正式发布门槛。

## 1.0.0 正式版验收

正式版采用 macOS 正式桌面抽测和 Windows、macOS、Linux 三平台 GitHub Actions 自动化测试。自动化任务使用 Node.js 24，安装锁定依赖，构建并运行测试，检查 dist 和打包清单。Windows 和 Linux 不声明原生桌面实测。宿主基线与最新版本均为 0.3.0-rc.4。

macOS 15.8.4 arm64 的补充验收使用原生插件管理、原生 Agent 和右侧栏。未启动独立浏览器或调试端口。

- 先安装 0.3.0，关闭自动模式，移除后安装 1.0.0，开关仍为关闭。恢复原有开启状态。
- 本机测试服务用无真实账户信息的 HttpOnly 会话标记模拟登录。默认工作区从绿色页导航到蓝色页仍已登录。独立临时工作区同址为游客，切回原工作区仍已登录。未访问第三方账户。
- 模拟断线出现 ERR_EMPTY_RESPONSE，使用宿主后退恢复。关页后快照被拒绝，重新打开并复读成功。未强制终止宿主或渲染进程。
- 切换时已领取的等待中断。初次测试发现未领取请求可能在返回后执行。新增离开会话通知及 3.5 秒领取期限，重新安装修复包后，后台请求明确返回未执行。回到前台后新快照、填写 V100、点击和复读成功。
- 移除临时工作区列表项，保留会话。卸载后网页仍可点击，新会话报告工具消失。停止测试服务并确认端口无监听，宿主签名严格验证通过。销毁和停用的监听清理通过模拟对象循环 100 次检查，未向正式宿主注入检测代码。
- 验收开始、运行中、卸载后 DSH 进程组 RSS 合计约 1842、1697、1819 MiB，CPU 瞬时合计约 0.1%、2.3%、0.5%。包含宿主及网页共享内存，仅作短时观察，不能归因于插件或证明长期无泄漏。
- 当前正式客户端文件菜单、窗口菜单及会话菜单均未发现新建独立窗口入口。未强制启动第二实例。跨窗口身份隔离仅核对模拟连接，真实多窗口、长期稳定性和进程崩溃恢复仍未实测。

## 1.0.1 发布前验证（2026-12-23）

- 复核并修复了常见高风险动作文案和无冒号验证码等凭据格式的确认缺口；测试覆盖下单、登录、订阅、续费、验证码、访问密钥、邮箱和会话标识。
- 导航与引用失效只处理主框架事件，忽略 iframe 内的正常导航；同时兼容收起停靠栏后仍可见的浮动浏览器。
- 自动执行开关在窗口间同步，另一窗口关闭后，本窗口会撤销自动模式并清空临时会话授权。
- 将 `jsdom` 从 26.1.0 升级到 31.3.0，`parse5` 更新到 8.1.1；补齐 MIT 许可证、图标和中英文插件展示元数据。
- 2026-12-23 使用 Node.js 24.24.0 执行 `npm ci`、`npm test`：52 项测试全部通过；`npm audit --registry=https://registry.npmjs.org/` 报告 0 个漏洞；`npm pack --dry-run` 包含许可证、图标、两份本地化文件和构建后的 `dist`。

本轮没有在修改后的构建上重新执行 Electron 集成或正式桌面端实测。上面的“通过”仅指源码、模拟测试、依赖审计和打包检查；Windows、Linux、原生多窗口、真实登录态和崩溃恢复等未验证项仍沿用前文记录。

## 1.0.2 发布前验证（2026-12-23）

- 插件设置页的自动执行开关改用宿主共享的 `@deepseek-ai/dsh-client-ui-primitives` `Switch` 组件，删除自定义开关样式；开关默认值、跨窗口同步、说明文字和无障碍关联保持不变。
- README 删除 GitHub 版迁移说明与修复记录，按功能、环境要求、安装、自动执行与发送、使用和限制、本地开发重新组织。
- 2026-12-23 使用 Node.js 24.22.3 执行 `npm ci`、`npm test`：53 项测试全部通过，其中新增一项设置页组件测试，确认复用原生开关且状态读写正确；`npm audit --registry=https://registry.npmjs.org/` 报告 0 个漏洞；`npm pack --dry-run` 通过并包含全部构建产物。

本轮只执行构建、自动化测试、依赖审计和打包检查，没有在修改后的构建上重新执行正式桌面端实测。上面的“通过”不代表本次改动已在原生桌面端视觉复核。

## 1.0.3 兼容性核对（2026-12-23）

- 核对对象为 DSH 0.3.0-rc.5。当前安装的 DeepSeek Harness Desktop 运行时上报版本、官方 GitHub 预发布标签和 npm `next` 标签均为 0.3.0-rc.5；npm `latest` 仍指向 0.3.0-rc.4。
- 对比官方 `dsh-v0.3.0-rc.4...dsh-v0.3.0-rc.5` 的 7 个提交、300 个文件：除各包版本号外，改动集中在 pwsh 可省略 `description`、终端卡片将转入后台的 shell 结果显示为普通状态，以及相关测试和预览数据。插件使用的连接 RPC、工具注册、工作区列表、侧栏浏览器 DOM 与 `sidebarRight`、设置页 Slot 和 `Switch` 接口源码均未变更；对照安装中的 rc.5 实际接口声明，未发现需要调整的运行代码。
- 旧声明的 `engines.dsh: 0.3.0-rc.4` 是精确范围，会拒绝 rc.5。现将 `engines.dsh`、`@deepseek-ai/dsh-tools` 的 peer/dev 依赖和 `@deepseek-ai/dsh-client-connection` 的 dev 依赖统一更新为 0.3.0-rc.5，重新生成锁文件；插件版本更新为 1.0.3。
- 使用 Node.js 24.24.0、npm 11.21.3 执行 `npm ci`、`npm test`：54 项自动化测试全部通过，其中新增的清单检查确保宿主版本声明、构建依赖和 README 安装信息一致。`npm audit --registry=https://registry.npmjs.org/` 报告 0 个漏洞；`npm pack --dry-run` 通过。
- 本轮未修改页面控制源码，也未在 rc.5 上重新执行右侧栏页面操作实测。正式桌面端验收沿用 1.0.0 在 rc.4 上的记录；以上兼容性结论来自官方变更核对、rc.5 依赖类型检查、模拟测试和打包检查。Windows、Linux、多窗口、崩溃恢复等未验证范围不变。

## 1.0.4 兼容性核对（2027-01-01）

- 核对对象为 DSH 0.4.0-rc.2。npm `latest`、`next` 均指向 0.4.0-rc.2（`alpha` 为 0.4.1-alpha.1）；官方标签 `dsh-v0.4.0-rc.2`，提交 29eacede。旧声明的 `engines.dsh: 0.3.0-rc.5` 是精确范围，会拒绝新宿主。
- 以无 blob 浅克隆取得 `dsh-v0.3.0-rc.5` 与 `dsh-v0.4.0-rc.2`，对插件依赖的路径逐文件 `git diff`：
  - 宿主侧 SDK（npm 包）：`@deepseek-ai/dsh-client-connection` 的 `rpc.d.ts` 无差异；`@deepseek-ai/dsh-tools` 的 `contracts.d.ts` 仅注释变化；`tools.register()` 与 `connection.rpc.handle()` 仍绑定调用方 Context；`agent.session.id` 保留。0.4 的 SDK 要求 `@deepseek-ai/cordis ~4.3.0`。
  - 桌面桥接与 WebView：`apps/desktop/src/browser-guests.ts`、`preload-browser.ts`，`ui-sidebar-browser` 的 `ElectronWebviewPresentation.ts`、`ElectronWebViewImpl.ts`，以及 `ui-primitives` 的 `Switch.tsx` 零差异；该包只有俄语文案和一个 CSS 规则变化。分区前缀 `dsh-sidebar-browser-`、`data-sidebar-browser-frame="webview"`、`window.__ModuleLoader__.load({ id, factory })` 保留。
  - 右侧栏：`ui-sidebar-right` 有较大重构（`service.ts`、`SidebarRight.tsx`、`stores.ts`、新增 session-views 与 seat）。插件依赖的 `data-sidebar-right-session/-open/-panel/-tab` 与 `data-dockkit-float` 在两个标签中出现次数一致；`sidebarRight.commandTarget(element)`、`openTabs`、`openTab(kind, { params })` 的签名与实现逻辑不变；`BROWSER_KIND` 仍为 `browser`，标签参数仍含 `url`。
  - 工作区：`@deepseek-ai/dsh-api-workspace-controller` 仍是带 `dsh.client` 清单的客户端模块并提供 `workspaces` 服务；`workspaces.list.getSnapshot()` 仍返回 `{ items, phase, … }`，`WorkspaceView.path` 与 `sessionIds` 保留。宿主对未知的 `dsh.client.inject` 包名静默跳过，因此清单中的 inject 条目保持不变，并新增测试锁定。
- 0.4 的客户端类型包新增了对 cordis `Context` 的 `connection` 增强，与宿主句柄类型不再重叠；`src/index.ts` 的 `ctx.get('connection')` 断言改为经 `unknown` 中转。仅类型层面，运行时不变，`dist` 只多一行注释。
- 兼容性提交 `30b8e0e` 最初用 Node.js 26.15.1 通过 55 项测试、依赖审计和打包预览。后续构建切换到 Node.js 24，结果见下文。

## 1.0.4 页面控制与确认（2027-01-01）

### 宿主接口与自动化

- 对照 [DSH 0.4.0-rc.2 的官方发布记录](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.2)和本机应用包，确认桌面版本、WebView 标记和分区、工作区归属、侧栏标签列表与打开接口、设置开关及宿主文档语言。未改动宿主。
- macOS arm64，Node.js 24.24.0、npm 11.21.3。执行 `npm ci`、`npm test`，通过 Biome、TypeScript、构建和 79 项测试。npm 官方源审计报告 0 个已知漏洞。
- jsdom 和模拟宿主覆盖两种模式的打开、读取、输入、点击和复读，以及失效编号、模态框恢复焦点、内网授权、工作区与会话隔离、操作取消、审批期间重新导航、停用清理、本地截图、敏感内容和截断边界。测试通过模拟的可信按钮回调验证授权逻辑。

### Electron 组件集成

使用与本机 DSH 同版的 Electron 44.11.5，下载包的 SHA-256 与官方 npm 包内校验值一致。临时驱动加载安装包内未改动的 `ElectronWebviewPresentation` 和本次构建的 `dist/client.js`，使用真实 WebView、原生对话框和隔离的内存测试页面。侧栏服务、工作区、请求和回复由测试驱动模拟。未连接系统浏览器、调试端口或真实模型。

1. 自动和逐次确认两种模式均完成新标签打开、快照、填写 DeepSeek、点击搜索和复读。页面记录了一次指针按下，结果包含输入值，重用旧编号被拒绝。
2. WebView 获得焦点时，宿主文档报告失焦。首次保留网页焦点等待确认时没有领取请求。点回宿主区域后重新读取，自动模式出现单次恢复确认，两种模式确认后均返回快照。没有放宽前台限制。
3. 手动模式拒绝刷新后未继续操作。模拟切换会话使待确认请求中止。停用客户端后，页面仍连接，测试请求不再被领取。
4. 测试期间 Chromium 输出过 Widget 消息被拒绝的诊断，两组最终断言均通过。该诊断的成因未确认。

### 正式桌面端待验收

使用正式 DSH 0.4.0-rc.2 的插件管理安装候选包，重启后核对开关。用原生会话复测新建标签、替换已有网页、内网授权、手动接管后恢复、敏感操作拒绝、停止生成、会话和窗口切换、卸载后页面保留及工具注销。另需核对浮动面板和多工作区。正式桌面安全路径确认前暂不发布。
