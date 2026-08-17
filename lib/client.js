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
    var APPROVAL_SOUND_URL = '/alert-approval-sound'

    // 浏览器自动播放策略：无用户交互时 play() 会被拒绝。
    // 首次点击页面时播放一次静音音频完成解锁，之后即可正常响铃。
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

    function playSound(url) {
      unlockAutoplay()
      try {
        var audio = new Audio(url)
        audio.volume = 1
        audio.play().catch(function () { /* 自动播放被拦截时静默，下一次交互后恢复 */ })
      } catch (error) { /* ignore */ }
    }

    // 订阅会话列表快照；任一非子代理会话的 running 从 true 跳变为 false 即"回答完毕"。
    // 用 sessionId → lastRunning 映射观察全部会话（含后台）：切换会话不改变任何会话的
    // running，因此天然不会误响；切走后后台会话答完也会响。
    function apply(ctx) {
      var store = ctx.sessions.list
      var runningById = {} // sessionId -> 上次见到的 running

      function check() {
        var snapshot = store.getSnapshot()
        var byId = snapshot.byId || {}
        var completed = false
        for (var id in byId) {
          if (!Object.prototype.hasOwnProperty.call(byId, id)) continue
          var s = byId[id]
          if (!s || s.origin === 'subagent') continue // 子代理会话不参与（沿用文档边界）
          var running = s.running === true
          var last = runningById[id]
          if (last === undefined) {
            runningById[id] = running // 首次见到 = 基线，不响（避免刷新页面误响）
            continue
          }
          if (last === true && running === false) completed = true // 该会话（含后台）答完
          runningById[id] = running
        }
        if (completed) playSound(SOUND_URL)
        // 清理已消失的会话，避免映射无限增长
        for (var key in runningById) {
          if (!Object.prototype.hasOwnProperty.call(byId, key)) delete runningById[key]
        }
      }

      // 建立基线（页面加载时已有进行中的回答，则从 running=true 开始，答完仍会响）
      check()

      ctx.effect(function () {
        return store.subscribe(check)
      }, 'alert-plugin: turn-complete watcher')

      // ── 审批监听：任务运行中需要审批时也响铃 ───────────────────────────────
      // 审批到达时（approval/requested），会话快照的 pending 里会出现
      // kind === 'approval' 的等待项。通过 sessions.binding(current).session
      // 订阅会话快照，按 approvalId 去重做边沿触发。
      var seenApprovals = new Set()
      var sessionObject = null
      var unsubscribeSession = null

      function attachSession(session) {
        if (session === sessionObject) return
        if (unsubscribeSession !== null) {
          unsubscribeSession()
          unsubscribeSession = null
        }
        sessionObject = session
        if (session === null || session === void 0) return
        // 初始基线：已存在的审批记为已见，不响（避免刷新页面时误响）
        try {
          var initial = session.getSnapshot()
          var initialPending = initial && Array.isArray(initial.pending) ? initial.pending : []
          initialPending.forEach(function (w) {
            if (w && w.kind === 'approval' && w.payload && w.payload.approvalId !== void 0) {
              seenApprovals.add(w.payload.approvalId)
            }
          })
        } catch (error) { /* ignore */ }
        unsubscribeSession = session.subscribe(function () {
          var snap
          try { snap = session.getSnapshot() } catch (error) { return }
          var pending = snap && Array.isArray(snap.pending) ? snap.pending : []
          pending.forEach(function (w) {
            if (w && w.kind === 'approval' && w.payload && w.payload.approvalId !== void 0 && !seenApprovals.has(w.payload.approvalId)) {
              seenApprovals.add(w.payload.approvalId)
              playSound(APPROVAL_SOUND_URL)
            }
          })
        })
      }

      function syncSession() {
        var snap = store.getSnapshot()
        var current = snap.current
        var session = null
        if (current !== void 0) {
          try {
            var binding = ctx.sessions.binding(current)
            if (binding !== void 0 && binding !== null) session = binding.session
          } catch (error) { session = null }
        }
        attachSession(session)
      }

      syncSession()
      ctx.effect(function () {
        var timer = setInterval(syncSession, 2000) // 兜底：绑定出现但列表未通知时重试
        var unsub = store.subscribe(syncSession)
        return function () {
          clearInterval(timer)
          unsub()
          if (unsubscribeSession !== null) unsubscribeSession()
        }
      }, 'alert-plugin: approval watcher')

      unlockAutoplay()
    }

    exports.inject = ['sessions']
    exports.apply = apply
    return module.exports
  }
})
