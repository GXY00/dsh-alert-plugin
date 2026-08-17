// alert-plugin 客户端 bundle：监听当前会话的 running 状态，回答完毕（true → false）
// 时播放 /alert-sound。纯 JS，不 require 任何模块（sessions 服务来自运行时注入）。
//
// 必须使用 window.__ModuleLoader__.load({ id, factory }) 包裹，id = 包名。

window.__ModuleLoader__.load({
  id: 'alert-plugin',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    var SOUND_URL = '/alert-sound'

    // 浏览器自动播放策略：无用户交互时 play() 会被拒绝。
    // 首次点击页面时播放一次静音音频完成解锁，之后回答完毕即可正常响铃。
    var unlockInstalled = false
    function unlockAutoplay() {
      if (unlockInstalled) return
      unlockInstalled = true
      window.addEventListener('pointerdown', function prime() {
        try {
          var probe = new Audio(SOUND_URL)
          probe.volume = 0
          probe.play().catch(function () {})
        } catch (error) { /* ignore */ }
      }, { once: true })
    }

    function playAlert() {
      unlockAutoplay()
      try {
        var audio = new Audio(SOUND_URL)
        audio.volume = 1
        audio.play().catch(function () { /* 自动播放被拦截时静默，下一次交互后恢复 */ })
      } catch (error) { /* ignore */ }
    }

    // 订阅会话列表快照；当前会话 running 从 true 跳变为 false 即"回答完毕"。
    function apply(ctx) {
      var store = ctx.sessions.list
      var previousRunning = false

      function check() {
        var snapshot = store.getSnapshot()
        var current = snapshot.current
        var running = current !== void 0 ? Boolean(snapshot.byId[current] && snapshot.byId[current].running) : false
        if (previousRunning === true && running === false) playAlert()
        previousRunning = running
      }

      // 建立基线（页面加载时已有进行中的回答，则从 running=true 开始，答完仍会响）
      check()

      ctx.effect(function () {
        return store.subscribe(check)
      }, 'alert-plugin: turn-complete watcher')

      unlockAutoplay()
    }

    exports.inject = ['sessions']
    exports.apply = apply
    return module.exports
  }
})
