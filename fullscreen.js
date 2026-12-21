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

  const screen=document.createElement('button')
  screen.type='button'
  screen.className='screen-key'
  screen.onclick=toggle
  $('#splash').append(screen)
  function sync(){
    screen.textContent=active()?'Exit full screen':'Full screen'
    screen.setAttribute('aria-pressed',String(active()))
    queueMeasure()
  }
  sync()
  for (const name of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(name, sync)
  // Older WebKit fires an error event instead of returning a rejecting Promise.
  document.addEventListener('webkitfullscreenerror', showHelp)
  return toggle
}
