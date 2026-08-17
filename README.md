# dsh-alert-plugin

DeepSeek Harness 插件：**你提问后，模型回答完毕的瞬间播放提示音**。声音文件由你自己提供，替换即换音。

## 功能

- 整轮回答（含工具调用）结束的瞬间响铃 —— 边沿触发，不会在流式输出中间态误响；
- 音频文件由用户提供：放入插件 `assets/` 目录或配置 `soundPath` 指定任意路径；
- 换音无需重启：覆盖文件 / 改配置后刷新页面即生效（音频路由 `no-cache`）；
- 自动处理浏览器自动播放策略（首次点击页面完成解锁）。

## 安装

需要 DeepSeek Harness 环境与 `web` profile，GitHub 仓库公开可访问：

```bash
# 安装最新版
dsh plugin --profile web add github:GXY00/dsh-alert-plugin

# 锁定版本（推荐）
dsh plugin --profile web add github:GXY00/dsh-alert-plugin#v0.1.0
```

安装完成后**重启 `dsh web`**，刷新浏览器页面。随便问一句 —— 回答滚动完的瞬间响铃。

## 配置提示音

插件默认从包内 `assets/` 目录读取音频文件。两种方式：

**方式一（默认）**：把音频文件放到安装后的包目录：

```
~/.dsh/profiles/web/node_modules/alert-plugin/assets/
```

- 支持扩展名：`.mp3` / `.wav` / `.ogg` / `.m4a` / `.aac` / `.flac`；
- 优先读取 `alert.mp3`，不存在时按名称排序取目录内第一个音频文件；
- 若该目录是指向 pnpm store 的符号链接，请写入链接指向的真实目录。

**方式二（推荐，更稳定）**：在 `~/.dsh/profiles/web/cordis.patch.yml` 里覆盖配置，指定任意绝对路径：

```yaml
- insert:
    - id: alert-plugin
      name: alert-plugin
      config:
        soundPath: 'D:\sounds\my-alert.wav'
```

## 卸载

```bash
dsh plugin --profile web remove alert-plugin
```

## 已知边界

- 只对**当前选中的会话**响铃；后台 / 子代理会话完成不响；
- 页面完全没有任何用户交互时，首次响铃可能被浏览器自动播放策略拦截（静默），此后任意一次点击页面即可恢复。

## 工作原理

- **回答完毕信号**：客户端 `sessions` 服务的会话快照中，每个会话有 `running: boolean`（整轮回答期间为 `true`，答完翻 `false`）。插件监听**当前会话** `running` 从 `true → false` 的跳变。
- **音频供给**：Host 端用 `ctx.webServer` 注册精确路由 `/alert-sound`，每次请求重新读盘返回音频文件；浏览器 `new Audio('/alert-sound').play()`。
- **双面 bundle**：`cordis.patch.yml` 一个 host 条目；`dsh.client` 声明让客户端半区被自动发现。客户端零依赖。

## 文件结构

```
alert-plugin/
├── package.json        # dsh.bundle.patch + dsh.client(platform: web)
├── cordis.patch.yml    # loader 补丁：- insert: [{ id: alert-plugin, name: alert-plugin }]
├── assets/             # 提示音文件目录（默认）
├── src/index.js        # Host：/alert-sound 路由（仅依赖 node: 内置模块）
└── lib/client.js       # 客户端：running 跳变检测 + 播放
```

## License

[MIT](LICENSE)
