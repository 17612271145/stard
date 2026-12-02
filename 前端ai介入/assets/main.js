(function () {
  // SEO 页面通过此脚本启动，业务包执行前需与 PC/App 模板取得相同的助手配置。
  window.__AGENT_UI_URL__ = "https://static001.geekbang.org/static/mutable/agent-ui/learning/v0/elements.js"
  window.__AGENT_PILOT_COURSES__ = "100002201"
  window.__AGENT_COURSE_ACCESS_MODE__ = "pilot"

  function loadJS (url, success) {
    var domScript = document.createElement('script')
    domScript.src = url
    domScript.onload = domScript.onreadystatechange = function () {
      if (!this.readyState || this.readyState === 'loaded' || this.readyState === 'complete') {
        success && success()
        this.onload = this.onreadystatechange = null
        this.parentNode.removeChild(this)
      }
    }
    document.getElementsByTagName('head')[0].appendChild(domScript)
  }

  // 头部 / 底部导航（time.ui Web Components），与入口并行加载
  loadJS('https://static001.geekbang.org/static/mutable/time-ui/v2/geek-elements.js')
  loadJS('https://static001.geekbang.org/static/time/js/index.baab9e6c.js', function () {
    loadJS('https://static001.geekbang.org/static/time/js/chunk-vendors.afa843c0.js', function () {
      // loadJS('$app')
    })
  })
})()

