# DSH Built-in Browser

[English](README.en.md) · [工具与确认规则](docs/behavior.md) · [安全说明](SECURITY.md)

让 Agent 在当前 DeepSeek Harness Desktop 会话的右侧栏打开网页、填写搜索框、点击并读取结果。你可以随时点进同一个网页手动接管。

**新安装默认自动执行操作，并把页面正文和控件列表发送给模型。** 只在可信页面使用。需要逐次确认时，在「插件 → 内置浏览器 → 设置」关闭「自动执行浏览器操作并发送网页内容」。升级保留明确关闭的选择。

![30 秒演示。侧栏查询插件 1.0.4 适配的 DSH 版本，读取结果，手动接管后取消发送。](media/sidebar-demo.gif)

这段演示用离线脚本调用插件，实录 DSH 原生侧栏组件和确认框。左侧是步骤说明。可在本机[复现版本查询](CONTRIBUTING.md#复现版本查询)。另在 macOS 正式版用 DeepSeek 账号下的 Flash [完成了三次在线查询](docs/desktop.md#在线模型验收)，并核对了接管后取消和停止生成。

## 安装或升级

1. **1.0.4 仅适配 DSH Desktop 0.4.0-rc.2**。Web 和命令行宿主不注册这些工具。其他宿主版本需重新验证。验证范围见[桌面端记录](docs/desktop.md)。
2. 在「插件 → 添加插件 → 安装第三方插件」安装。只保留一个来源，启用插件，按提示重启并核对自动开关。
   - 本地安装可在仓库中用 Node.js 24 执行 `npm ci`、`npm test`、`npm pack`，生成 `jialehao-dsh-built-in-browser-1.0.4.tgz`。输入带 `file:` 前缀的绝对路径，例如 `file:/Users/用户名/Downloads/jialehao-dsh-built-in-browser-1.0.4.tgz` 或 `file:C:/Downloads/jialehao-dsh-built-in-browser-1.0.4.tgz`。
   - 从 [GitHub Release v1.0.4](https://github.com/JialeHao/dsh-built-in-browser/releases/tag/v1.0.4) 的 Assets 下载 `dsh-built-in-browser-1.0.4.tgz`，或解压 `dsh-built-in-browser-1.0.4.zip` 并选择 `package` 目录。
   - 从 [npm](https://www.npmjs.com/package/@jialehao/dsh-built-in-browser/v/1.0.4) 安装时，在「包名或地址」中输入 `@jialehao/dsh-built-in-browser@1.0.4`。

如果已启用 DSH 的[自定义插件索引](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.zh.md)，也可以在「插件 → 发现 → 添加索引源」粘贴以下地址。这是本项目维护的单插件索引。安装前请核对 npm 包名和版本。

```text
https://raw.githubusercontent.com/JialeHao/dsh-built-in-browser/main/index.json
```

## 第一次使用

新建会话，保持 DSH 在前台，试着发送下面这句话。

> 用 browser_open 打开 https://example.com，再用 browser_snapshot 读取页面正文和控件编号。

没有浏览器标签时，插件会请求打开新标签。已有标签时，只保留一个加载完成的网页可见。替换当前网页前请保存未提交的内容。点击或导航后请重新读取，核对结果再决定下一步。

## 什么时候会询问

- 本机和内网地址需要单独确认。选择“本会话自动执行并发送”后，授权覆盖本窗口、当前工作区和会话中的其他本机及内网页面。关闭自动开关可撤销本窗口的临时授权。
- 替换网页、历史导航、选择、悬停、按键、刷新、截图、接管后恢复以及疑似敏感操作仍须逐次确认。截图仅在本地预览或保存。
- 发送前可编辑预览或取消。敏感内容识别可能漏检，不要在对话或工具参数中填写凭据。登录或验证码请在右侧栏手动完成。

## 操作中断后

点回 DSH 对话区，请求新快照并确认继续。切换会话、失焦、取消或超时会停止后续操作。已经发出的动作无法撤回，请先检查页面，避免重复提交。

[完整工具清单与限制](docs/behavior.md#工具) · [版本历史](CHANGELOG.md) · [开发路线](docs/plan.md) · [贡献与测试](CONTRIBUTING.md) · [MIT 许可证](LICENSE)
