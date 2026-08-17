# dsh-alert-plugin

DeepSeek Harness 插件：**你提问后，模型回答完毕播放提示音；任务运行中需要你审批时播放另一提示音**。两个音效各用一个文件，由你自己提供，替换即换音。

## 功能

- **回答完毕响铃**：整轮回答（含工具调用）结束的瞬间响 —— 边沿触发，不会在流式输出中间态误响；**任意会话（含后台）回答完毕都会响**，回答中切换会话不会误响；
- **审批响铃**：任务运行中弹出审批请求（需要你确认/拒绝）时响，按 `approvalId` 去重，只在**新审批**出现时响一次；
- **双音效分离**：回答完毕用 `assets/alert.mp3`（或 `config.soundPath`），审批用 `assets/sp.mp3`（或任意 `sp.*` 音频 / `config.approvalSoundPath`）；
- 换音无需重启：覆盖文件 / 改配置后刷新页面即生效（音频路由 `no-cache`）；
- 自动处理浏览器自动播放策略（首次点击页面完成解锁）。

## 安装

需要 DeepSeek Harness 环境与 `web` profile，GitHub 仓库公开可访问：

```bash
# 安装最新版
dsh plugin --profile web add github:GXY00/dsh-alert-plugin

# 锁定版本（推荐）
dsh plugin --profile web add github:GXY00/dsh-alert-plugin#v1.0.0
```

安装完成后**重启 `dsh web`**。

> **注意：仓库不包含任何音效文件**（版权/体积考虑，由你自备）。安装后需按下方"配置提示音"放入你自己的音频文件，否则只有界面生效、不响铃。

## 配置提示音

插件默认从包内 `assets/` 目录读取音频文件，**两个音效各一个文件**：

| 触发点 | 默认文件 | 说明 |
|---|---|---|
| 回答完毕 | `assets/alert.mp3` | 优先读 `alert.mp3`，不存在时按名称取第一个音频 |
| 审批 | `assets/sp.mp3` | 优先读 `sp.mp3`，不存在时取任意 `sp.*` 音频（如 `sp.wav`） |

**方式一（默认）**：把音频文件放到安装后的包目录：

```
~/.dsh/profiles/web/node_modules/alert-plugin/assets/
```

- 支持扩展名：`.mp3` / `.wav` / `.ogg` / `.m4a` / `.aac` / `.flac`；
- 若该目录是指向 pnpm store 的符号链接，请写入链接指向的真实目录。

**方式二（推荐，更稳定）**：在 `~/.dsh/profiles/web/cordis.patch.yml` 里覆盖配置，指定任意绝对路径：

```yaml
- insert:
    - id: alert-plugin
      name: alert-plugin
      config:
        soundPath: 'D:\sounds\my-alert.wav'           # 回答完毕音效
        approvalSoundPath: 'D:\sounds\my-approve.wav' # 审批音效
```

## 卸载

```bash
dsh plugin --profile web remove alert-plugin
```

## 已知边界

- **子代理会话**的完成或审批不响（后台普通会话完成会响）；
- 页面完全没有任何用户交互时，首次响铃可能被浏览器自动播放策略拦截（静默），此后任意一次点击页面即可恢复；
- 审批响铃只对**审批类请求**（approval）触发；模型用 `ask_user_question` 提问不响（如需可再扩展）。

## 工作原理

- **回答完毕信号**：客户端 `sessions` 服务的会话快照中，每个会话有 `running: boolean`（整轮回答期间为 `true`，答完翻 `false`）。插件维护 `sessionId → running` 映射，观察**所有非子代理会话**（含后台）的 `running` 跳变，任一会话 `true → false` 即响；切换会话不改变任何会话的 running，因此不会误响；页面加载时已存在的运行状态记为基线，不误响。
- **审批信号**：审批到达时（`approval/requested`），当前会话快照的 `pending` 数组会出现 `kind === 'approval'` 的等待项。插件通过 `sessions.binding(current).session` 订阅该快照，按 `approvalId` 去重，**新审批出现即响**；页面加载时已存在的审批记为已见，不误响。
- **音频供给**：Host 端用 `ctx.webServer` 注册两条精确路由 —— `/alert-sound`（回答完毕）与 `/alert-approval-sound`（审批），每次请求重新读盘返回音频文件；浏览器 `new Audio(url).play()`。
- **双面 bundle**：`cordis.patch.yml` 一个 host 条目；`dsh.client` 声明让客户端半区被自动发现。客户端零依赖。

## 文件结构

```
alert-plugin/
├── package.json        # dsh.bundle.patch + dsh.client(platform: web)
├── cordis.patch.yml    # loader 补丁：- insert: [{ id: alert-plugin, name: alert-plugin }]
├── assets/             # 音效目录（用户自备，不入库；仅 assets/README.md 入库）
├── src/index.js        # Host：/alert-sound + /alert-approval-sound 双路由（仅依赖 node: 内置模块）
└── lib/client.js       # 客户端：回答完毕 + 审批 pending 双触发检测 + 播放
```

## License

[MIT](LICENSE)
