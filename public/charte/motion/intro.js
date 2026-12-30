/* global URL, clearTimeout, cancelAnimationFrame, requestAnimationFrame, setTimeout */
import { sequence } from './sequence.js'
import { meter } from './meter.js'

// Une seule partition pour l’accueil et les expériences qui chargent une scène.
// La dernière image reste en place, sans redessiner le canevas en attendant la 3D.
export function introduction(panel) {
  const art = new URL('./',import.meta.url).href
  const canvas = panel.querySelector('canvas')
  const reel = sequence(canvas, {
    F13: art+'F13.png', F14: art+'F14.png', F23: art+'F23.svg', C00: art+'tvrs.svg'
  })
  const progress = meter(panel)
  const duration = 1700
  let frame, start, timeout, finish
  const finished = new Promise(resolve=>{ finish = resolve })
  function stop() {
    clearTimeout(timeout)
    cancelAnimationFrame(frame)
    finish()
  }
  function step(now) {
    start ??= now
    const elapsed = now-start
    if (reel.draw(elapsed)) canvas.hidden = false
    progress(elapsed/duration,false)
    if (elapsed < duration) frame = requestAnimationFrame(step)
    else stop()
  }
  // Une image absente ou un onglet en arrière-plan ne bloque jamais le lecteur.
  timeout = setTimeout(stop, 2700)
  void Promise.race([
    finished,
    Promise.allSettled(reel.images.map(img=>img.decode()))
  ]).then(decoded=>{
    if (decoded) frame = requestAnimationFrame(step)
  })
  return {finished, stop, complete:()=>progress(1,true)}
}
