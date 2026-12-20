# 桌面端验证记录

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
