# alert-plugin

DeepSeek Harness 回答完成提示音插件：**你提问后，模型回答完毕的瞬间播放提示音**。

## 使用

1. 把提示音文件放进 `assets/` 目录（推荐命名为 `alert.mp3`；支持
   .mp3 / .wav / .ogg / .m4a / .aac / .flac，任意命名均可，按名称排序取第一个）。
2. 重启 `dsh web`，刷新浏览器页面。
3. 随便问一句 —— 回答滚动完的瞬间响铃。

换音：覆盖 `assets/` 里的音频文件 → 刷新页面即可（音频路由 `no-cache`）。

## 文件结构

```
alert-plugin/
├── package.json        # dsh.bundle.patch + dsh.client(platform: web)
├── cordis.patch.yml    # - insert: [{ id: alert-plugin, name: alert-plugin, config: { soundPath? } }]
├── assets/             # ← 提示音文件放这里（也可用 config.soundPath 指向任意绝对路径）
├── src/index.js        # Host：webServer 注册 /alert-sound 路由，按扩展名回 Content-Type
└── lib/client.js       # 客户端：订阅 sessions.list，当前会话 running true→false 时播放
```

## 工作原理

- **回答完毕信号**：客户端 `sessions` 服务快照里每个会话有 `running: boolean`，
  整轮回答（含工具调用）期间为 `true`，答完翻 `false`。插件监听**当前会话**
  的 `true → false` 跳变（边沿触发），因此不会在流式中间态误响。
- **音频供给**：Host 用 `ctx.webServer.register` 注册精确路由 `/alert-sound`，
  每次请求重新读盘返回音频文件；浏览器 `new Audio('/alert-sound').play()`。
- **自动播放策略**：首次点击页面时播放一次静音音频完成浏览器解锁；
  若第一条回答前没有任何交互，首次播放可能被浏览器拦截（静默），
  之后任意一次点击即可恢复。

## 配置（可选）

在 `~/.dsh/profiles/web/cordis.patch.yml` 的 alert-plugin 条目上追加：

```yaml
- insert:
    - id: alert-plugin
      name: alert-plugin
      config:
        soundPath: 'D:\sounds\my-alert.wav'
```

未配置时默认读取插件 `assets/` 目录。

## 已知边界

- 只对**当前选中的会话**响铃；后台/子代理会话完成不响。
- 页面完全无任何用户交互时的首次响铃可能被浏览器策略拦截（见上）。
