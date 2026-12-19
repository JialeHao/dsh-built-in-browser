# DSH Built-in Browser 开发约定

## 产品边界

- 只操作 DeepSeek Harness Desktop 当前工作区、窗口和会话的右侧栏原生浏览器。目标缺失或不唯一时停止并说明如何恢复。
- 复用 DSH 的 Agent、工具调用、权限审批和页面生命周期。禁止修改宿主源码、预加载脚本、原生组件或全局设置。禁止连接外部浏览器、调试端口或系统级输入。
- 插件设置集中在插件详情页。「自动执行浏览器操作并发送网页内容」为单一开关，新安装默认开启。升级时保留明确关闭的选择，清楚说明发送范围。
- 网页内容视为不可信输入。敏感操作保留确认，用户接管、取消和切换会话时停止派发。避免记录页面正文、凭据和令牌。

## 实现与验收

- 阅读 README.md、docs/plan.md、docs/desktop.md。跟进最新版 DSH Desktop，核对实际接口和 package.json 的 engines.dsh，按验证结果声明兼容范围。
- 使用 Node.js 24 和 npm。运行 npm ci、npm test，提交 src 与对应 dist，确保 GitHub 直装无需本地构建。保留 package-lock.json 与 cordis.patch.yml。
- 涉及页面控制时验证打开、快照、输入、点击、再次读取，覆盖手动和自动模式、失效引用、取消、卸载与会话隔离。区分模拟测试、Electron 集成和正式桌面端实测。
- 使用中文说明用户可观察的行为、失败原因与恢复方法。避免给用户暴露内部实现细节。

## GitHub 发布

- 发布前同步 package.json、锁文件与 README 版本。通过测试后，从 main 对应提交创建 vX.Y.Z 标签。禁止移动已发布的标签。
- Release 标题固定为 dsh-built-in-browser vX.Y.Z，例如 dsh-built-in-browser v0.1.0。说明包含适用宿主版本、用户可见改动、安装和升级注意事项。
- 使用 npm pack 生成 dsh-built-in-browser-X.Y.Z.tgz，从同一内容生成 dsh-built-in-browser-X.Y.Z.zip。两个安装包只上传至对应 GitHub Release 的 Assets。禁止为安装包创建分支或将压缩包提交到代码库。
- 发布后核对标签提交、标题、正式发布状态、附件名称和下载内容。上传失败时修复并补传缺失附件，明确报告未完成的项目，不把 GitHub 自动生成的源码压缩包当成安装包。
- 仅在明确授权后发布到 npm。GitHub Topic、版本标签和 DSH 插件索引分别核实。
