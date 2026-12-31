// Même impulsion que dans Maps pour une commande ou un cran de sélection.
// Ne jamais produire de son ni déplacer le focus si le moteur est indisponible.
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let lastPulse = -Infinity, lastSelection = -Infinity, label

function pulse(duration,reel=false) {
  if (reduced.matches || document.hidden) return
  const now = performance.now()
  // La roue valide au plus un choix par image. Sur les écrans rapides,
  // raccourcir les impulsions rapprochées pour garder deux crans distincts.
  const gap = now-lastSelection
  if (!reel && (duration===10 ? gap<90 : now-lastPulse<22)) return
  const length = reel && gap<45 ? 6 : duration
  try {
    if (navigator.vibrate) {
      if (navigator.userActivation?.hasBeenActive === false || !navigator.vibrate(length)) return
    } else {
      // Safari sur iPhone actionne le moteur via le commutateur natif.
      if (!navigator.maxTouchPoints || !('switch' in HTMLInputElement.prototype)) return
      if (!label) {
        const input = document.createElement('input')
        input.type = 'checkbox'
        input.setAttribute('switch','')
        input.tabIndex = -1
        label = document.createElement('label')
        label.setAttribute('aria-hidden','true')
        // Aucune surface à peindre ni cible de focus pendant le glissement.
        label.hidden = true
        label.addEventListener('click', event=>event.stopPropagation())
        label.append(input)
      }
      const active = document.activeElement
      const host = active?.closest('dialog[open]') ?? document.body
      if (label.parentElement!==host) host.append(label)
      label.click()
      // Certains moteurs transmettent au commutateur le focus de l’étiquette.
      if (document.activeElement===label.control) {
        active?.focus({preventScroll:true})
        if (document.activeElement===label.control) label.control.blur()
      }
    }
    lastPulse = now
    if (duration===10) lastSelection = now
  } catch { /* Le navigateur ou le système peut refuser la vibration. */ }
}

export function tick() {
  pulse(1)
}

// La mise à jour de la page peut elle-même demander une vibration.
// N’en émettre qu’une, après validation du nouveau choix, même à grande vitesse.
let turning = false
export function selection({rail,turn}={}) {
  if (turning) return
  if (!turn) return pulse(10)
  const current = () => rail.querySelector('[aria-current=true]')
  const before = current()
  turning = true
  try { turn() } finally { turning = false }
  const after = current()
  if (after && after!==before) pulse(10,true)
}

// Certains navigateurs n’appliquent :active qu’au relâchement. Suivre le
// contact sans capturer le pointeur ni anticiper le clic ou la vibration.
document.addEventListener('pointerdown', start => {
  if (start.pointerType!=='touch' || !start.isPrimary) return
  const control = start.target.closest('button,a[href]')
  if (!control || control.matches(':disabled,[aria-disabled=true],[data-tvrs-sticker],.tvrs-grip')) return
  const gesture = new AbortController()
  const {signal} = gesture
  control.dataset.tvrsHeld = ''
  function release() {
    delete control.dataset.tvrsHeld
    gesture.abort()
  }
  function track(event) {
    if (event.pointerId!==start.pointerId) return
    if (event.type==='pointermove' && Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY)<8) return
    release()
  }
  for (const type of ['pointermove','pointerup','pointercancel','lostpointercapture']) {
    window.addEventListener(type,track,{signal,capture:true,passive:true})
  }
  window.addEventListener('blur',release,{signal})
  window.addEventListener('pagehide',release,{signal})
}, {capture:true, passive:true})

// Les glissements et les boutons dont le résultat est différé déclenchent
// eux-mêmes le retour au moment du changement.
document.addEventListener('click', event => {
  if (!event.isTrusted) return
  const control = event.target.closest('button,a[href],[role="button"],summary')
  if (!control || control.closest('[data-haptic="manual"],[aria-disabled=true],:disabled')) return
  if (control.closest('.tvrs-rail,.tvrs-actions,[aria-pressed],[data-turn]')) selection()
  else tick()
})

// Pour les curseurs continus de Maison, limiter les crans au lieu de
// déclencher le moteur à chaque pixel ou pendant une lecture automatique.
const buckets = new WeakMap()
document.addEventListener('input', event => {
  const el = event.target
  if (!event.isTrusted || el.type!=='range') return
  const min = Number(el.min || 0), max = Number(el.max || 100)
  const bucket = Math.round(32*(el.valueAsNumber-min)/(max-min))
  if (bucket===buckets.get(el)) return
  buckets.set(el,bucket)
  tick()
})
