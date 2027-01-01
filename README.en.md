# DSH Built-in Browser

[中文](README.md)

Use the browser in the current DeepSeek Harness Desktop session’s right sidebar. The agent can open a page, read it, fill a search field and click a result. You can take over in the same page at any time.

**New installations automatically perform browser actions and send page text and control labels to the model.** Use this only on trusted pages. For manual review, turn off **Automatically perform browser actions and send page content** on the installed plugin’s detail page. Upgrades preserve an explicit opt-out.

![30-second demo in Chinese. The sidebar looks up the DSH version for plugin 1.0.4, reads the result and asks again after manual takeover.](media/sidebar-demo.gif)

An offline script drives the plugin in the native DSH sidebar component. The left panel shows the steps. The recording includes the actual approval dialogs and uses a [local sample page](CONTRIBUTING.md#复现版本查询).

## Install

Version 1.0.4 targets **DSH Desktop 0.4.0-rc.2**. Web and CLI hosts do not register the browser tools. This version passed Electron component tests and offline tool calls in the installed macOS app. In a separate [online test](docs/desktop.md#在线模型验收), DeepSeek Flash completed three queries on the same local sample page. We also verified cancellation after manual takeover and stopping a running task.

In the third-party plugin installer, enter `@jialehao/dsh-built-in-browser@1.0.4` to install from [npm](https://www.npmjs.com/package/@jialehao/dsh-built-in-browser/v/1.0.4). You can also download either installer from [GitHub Release v1.0.4](https://github.com/JialeHao/dsh-built-in-browser/releases/tag/v1.0.4). Enter the absolute path to the tgz prefixed with `file:`, or extract the zip and select the `package` directory. Keep only one installation source, restart DSH and check the switch.

To build locally, use Node.js 24 and run `npm ci`, `npm test` and `npm pack`. Install the resulting `jialehao-dsh-built-in-browser-1.0.4.tgz` as described above.

If you use [Custom plugin indexes](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.md), paste the following address into **Plugins → Discover → Add index**. This project maintains the single-plugin index. Verify the npm package name and version before installing.

```text
https://raw.githubusercontent.com/JialeHao/dsh-built-in-browser/main/index.json
```

## Try it

Ask the agent to open `https://example.com` with `browser_open`, then list the visible text and control IDs with `browser_snapshot`. Keep one loaded browser page visible in the current session. After a click, key event or navigation, take a fresh snapshot. If a request stops, check the page before trying again.

- A grant on a public page does not include local or intranet pages. A separate local grant covers other local and intranet pages in this session, workspace and window. The address check cannot predict DNS results, redirects or script navigation.
- Replacing a loaded page, pressing keys, selecting, hovering, history navigation, reload and screenshots always need one-time approval. Screenshots stay local.
- Review suspected credentials, instructions embedded in pages and high-risk actions individually. Masking can miss sensitive data. Never provide credentials in tool arguments.
- Clicking inside the page interrupts automation. Return focus to the DSH conversation, request a new snapshot and approve resuming. Complete login and verification yourself.

See the [tool reference](docs/behavior.md#工具), [security notes](SECURITY.md), [version history](CHANGELOG.md) and [verification record](docs/desktop.md) in Chinese.
