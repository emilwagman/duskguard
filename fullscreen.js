// The document stays fullscreen as the player opens and closes modal screens.
export function setupFullscreen() {
  const root = document.documentElement
  const $ = selector => document.querySelector(selector)
  if (root.hasAttribute('data-game-viewport')) return
  const active = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement)
  const installed = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const canEnter = () => document.fullscreenEnabled !== false &&
    document.webkitFullscreenEnabled !== false &&
    Boolean(root.requestFullscreen || root.webkitRequestFullscreen)

  // Keep the battlefield and modal screens at the same visible height. The
  // renderer already watches body size, so this needs no WebGL resize calls.
  let frame = 0
  function measure() {
    frame = 0
    const vv = window.visualViewport
    if (vv && Math.abs(vv.scale - 1) > 0.02) return
    const height = Math.round(vv?.height || innerHeight)
    const width = Math.round(vv?.width || innerWidth)
    if (!height || !width) return
    const landscape = width > height
    root.style.setProperty('--game-height', height + 'px')
    root.setAttribute('data-game-viewport', landscape && height <= 385 ?
      (height <= 294 ? 'low' : 'short') : 'normal')
  }
  function queueMeasure() {
    if (!frame) frame = requestAnimationFrame(measure)
  }
  measure()
  for (const event of ['pageshow', 'resize', 'orientationchange']) {
    window.addEventListener(event, queueMeasure)
  }
  window.visualViewport?.addEventListener('resize', queueMeasure)

  function showHelp() {
    if ($('#screen-help')) return
    // Reuse the game's pause path to suspend combat and checkpoint progress.
    const fromBattle = document.body.classList.contains('fighting') && !$('#panel').open
    if (fromBattle) $('#pause').click()
    const help = document.createElement('dialog')
    help.id = 'screen-help'
    help.setAttribute('aria-labelledby', 'screen-help-title')
    let heading = 'More room to play'
    let copy
    if (active()) {
      heading = 'Leave full screen'
      copy = 'Use your device’s Back gesture or press Escape to return to the browser.'
    } else if (installed()) {
      heading = 'Home Screen mode'
      copy = 'You’ve already opened the game without a browser toolbar. Your device manages the remaining system controls.'
    } else if (location.protocol === 'file:' || window.duskguardOffline) {
      copy = 'This viewer doesn’t offer full screen. Open the game’s website in Safari or Chrome and choose <strong>Add to Home Screen</strong>. Launch it from the new icon.'
    } else if (apple) {
      copy = 'Open this page in <strong>Safari</strong>. Tap <strong>Share</strong>, choose <strong>Add to Home Screen</strong> and tap <strong>Add</strong>. If you see <strong>Open as Web App</strong>, keep it on. Launch the new icon to play without the browser bars.'
    } else {
      copy = 'This browser didn’t allow full screen. Open the game directly in Chrome or Safari. In the browser menu, choose <strong>Install app</strong> or <strong>Add to Home Screen</strong> if available, then launch the new icon.'
    }
    help.innerHTML = '<h2 id="screen-help-title">' + heading + '</h2><p>' + copy +
      '</p><button type="button">' + (fromBattle ? 'Return to battle' : 'Got it') + '</button>'
    help.querySelector('button').onclick = () => help.close()
    help.onclose = () => {
      help.remove()
      if (fromBattle && !document.hidden && $('#panel').open) $('#panel #resume')?.click()
    }
    document.body.append(help)
    help.showModal()
  }

  let pending = false
  async function toggle() {
    if (pending) return
    pending = true
    try {
      if (active()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen
        if (!exit) return showHelp()
        await exit.call(document)
      } else if (!canEnter()) {
        showHelp()
      } else if (root.requestFullscreen) {
        await root.requestFullscreen({navigationUI:'hide'})
      } else {
        await root.webkitRequestFullscreen()
      }
    } catch {
      showHelp()
    } finally {
      pending = false
      sync()
    }
  }

  // Gilt corners contract toward the central lozenge in fullscreen mode.
  function button() {
    const el = document.createElement('button')
    el.type = 'button'
    el.className = 'screen-key'
    el.innerHTML = '<svg aria-hidden="true" focusable="false" viewBox="0 0 28 28">' +
      '<path class="screen-expand" d="M3 11V3H11 M17 3H25V11 M25 17V25H17 M11 25H3V17"/>' +
      '<path class="screen-shrink" d="M3 10H10V3 M18 3V10H25 M25 18H18V25 M10 25V18H3"/>' +
      '<path class="screen-gem" d="M14 9 18 14 14 19 10 14Z"/></svg>'
    el.onclick = toggle
    return el
  }
  function sync() {
    const on = active()
    const label = on ? 'Exit full screen' : canEnter() ? 'Enter full screen' : 'Full screen options'
    document.querySelectorAll('button.screen-key').forEach(el => {
      el.setAttribute('aria-label', label)
      el.setAttribute('aria-pressed', String(on))
      el.title = label
    })
    queueMeasure()
  }
  $('#splash').append(button())
  $('#hud .controls').insertBefore(button(), $('#pause'))
  const atlas = $('#atlas')
  function equipMap() {
    const header = atlas.querySelector('.atlas-top')
    if (header && !header.querySelector('.screen-key')) header.append(button())
    sync()
  }
  new MutationObserver(equipMap).observe(atlas, {childList:true})
  equipMap()
  for (const name of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(name, sync)
  // Older WebKit fires an error event instead of returning a rejecting Promise.
  document.addEventListener('webkitfullscreenerror', showHelp)
}
