# DSH Built-in Browser

面向 DeepSeek Harness Desktop 0.3.0-rc.4 的右侧栏浏览器插件。Agent 通过 DSH 原生工具系统请求操作，用户在同一个内置页面中查看结果并接管。

## 从 GitHub 安装 0.1.0-rc.1

在 DSH Desktop 0.3.0-rc.4 打开「插件 → 添加插件 → 安装第三方插件」，在「包名或地址」中粘贴以下地址。

```text
https://github.com/JialeHao/dsh-built-in-browser.git
```

确认安装并启用，按提示重启 DSH。仓库随附编译后的 dist 目录，可直接安装。新建会话，要求 Agent「用 browser_open 打开 https://example.com，再用 browser_snapshot 读取页面标题和正文」。确认网页出现在右侧栏，并逐次审阅操作请求。

## 本地开发与打包

此候选版已在 DSH 宿主和 Electron 组合环境中完成本地搜索测试。正式桌面安装包和在线模型的百度搜索仍待验收。请使用独立测试配置和无敏感内容的网页。

修改源码后请将重新构建的 dist 一起提交。在仓库根目录使用 Node.js 24 和 npm 执行以下命令。

```sh
npm ci
npm test
npm pack
```

生成的 tgz 包包含宿主入口、客户端模块和 Cordis 配置层。包声明的 DSH 版本为 0.3.0-rc.4，其他版本需重新验证。桌面配置由 Electron 应用管理，请通过其插件管理功能使用支持的本地包安装方式。

## 使用示例

在 DSH 当前会话中请求“用内置浏览器打开搜索页，输入 DeepSeek，点击搜索并总结结果”。保持 DSH 窗口在前台。首次使用可由插件请求打开原生浏览器标签。已有标签时请展开右侧栏并只保留一个可见的已加载网页。

| 工具 | 用法 |
| --- | --- |
| browser_open | 传入 url，支持无嵌入凭据的 HTTP(S) 地址。新标签异步加载。 |
| browser_snapshot | 审阅页面文本和元素编号，例如 [e1] input 查询。发送前可删除敏感文字。 |
| browser_type | 传入 ref 和 text，填写普通文本、搜索框或多行文本框。 |
| browser_click | 传入 ref，点击一次。随后重新读取快照，确认实际结果。 |

每个请求有 30 秒确认时间。取消、失焦、页面变化或超时后应先核实页面状态。已发出的网页动作无法撤销。插件不操作系统浏览器。当前仅处理主文档常用控件，暂缺跨框架访问、可靠的自动脱敏和复杂页面适配。请勿在模型对话或工具参数中提供登录凭据。

## 开发资料

- [版本路线与验收标准](docs/plan.md)
- [桌面端验证记录](docs/desktop.md)
- [宿主入口](src/index.ts) · [桌面端通信](src/client.ts) · [页面操作](src/actions.ts)
