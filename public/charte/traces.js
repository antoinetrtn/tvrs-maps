/* global document, matchMedia, devicePixelRatio, cancelAnimationFrame,
   performance, requestAnimationFrame, customElements, HTMLElement, AbortController */
import { phase, smooth } from './motion/tempo.js'
import { fan, circle, arcades } from './motion/motifs.js'
import { bobbly } from './motion/bobbly.js'

export const marks = {
  C00: {width:730.8,height:460,duration:460,scene:fan},
  F13: {width:322,height:133,duration:600,scene:bobbly},
  F14: {width:228,height:229,duration:510,scene:circle},
  F23: {width:353,height:217,duration:560,scene:arcades}
}

// Les gestes sont exprimés dans le repère du logo couleur. La trame
// l’inscrit dans une planche de 700 × 460, avec son propre blanc tournant.
export function drawing(canvas,image,id,recipe,options={}) {
  const ctx=canvas.getContext('2d')
  if (!ctx) return
  const n=id.slice(1), screen=id[0]==='T'
  const {width,height,scene}=recipe
  const unit=screen ? (n==='23'?700/width:Math.min(656/width,394/height)) : 1
  const ww=screen ? 700/unit : width, hh=screen ? 460/unit : height
  const left=(width-ww)/2, top=(height-hh)/2
  const ink=()=>ctx.drawImage(image,left,top,ww,hh)
  const play=scene({ctx,image,ink,width,height,n,screen,...options})
  return t=>{
    ctx.clearRect(0,0,canvas.width,canvas.height)
    if (t>=.94) return ctx.drawImage(image,0,0,canvas.width,canvas.height)
    ctx.save()
    ctx.scale(canvas.width/ww,canvas.height/hh)
    ctx.translate(-left,-top)
    ctx.lineCap=ctx.lineJoin='round'
    play(t)
    ctx.restore()
  }
}

// La vignette sert uniquement à la navigation. L'encre du tout premier
// mouvement est celle du tirage final, à la densité de pixels de l'écran.
export function animateLogo(canvas,image,id,recipe,options={}) {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  if (reduce.matches || document.hidden) return
  const {mark=false,needed=[]}=options
  let frame, stopped=false
  function stop() {
    if (stopped) return
    stopped=true
    cancelAnimationFrame(frame)
    canvas.hidden=true
    canvas.style.opacity=''
    if (mark) image.style.opacity=''
    reduce.removeEventListener('change',stop)
    document.removeEventListener('visibilitychange',stop)
  }
  function begin() {
    if (stopped || !image.naturalWidth) return stop()
    // Dimensionner le canevas après décodage, avec le même object-fit:contain.
    const ratio=Math.min(image.clientWidth/image.naturalWidth,image.clientHeight/image.naturalHeight)
    if (!ratio) return stop()
    const scale=ratio*Math.min(devicePixelRatio,3)
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
    const paint=drawing(canvas,image,id,recipe,options)
    if (!paint) return stop()
    const start=performance.now()
    const step=now=>{
      const t=Math.max(.02,(now-start)/recipe.duration)
      if (t>=1) return stop()
      paint(t)
      // Le dernier mouvement se fond dans l'image native, déjà en place.
      const native=smooth(phase(t,.80,.97))
      canvas.style.opacity=1-native
      if (mark) image.style.opacity=native
      frame=requestAnimationFrame(step)
    }
    step(start)
    canvas.hidden=false
  }
  reduce.addEventListener('change',stop)
  document.addEventListener('visibilitychange',stop)
  const sources=[image,...needed]
  if (sources.every(source=>source.complete && source.naturalWidth)) begin()
  else {
    // Une sélection suivante annule la lecture, même si le réseau répond ensuite.
    if (!mark) {
      canvas.width=1
      canvas.hidden=false
    }
    Promise.all(sources.map(source=>source.decode())).then(begin).catch(stop)
  }
  return stop
}

// L'image seule définit les dimensions et le nom accessible. Un tracé à
// l'arrivée, puis à la demande au survol ou à la prise de focus du lien.
if (typeof customElements !== 'undefined' && !customElements.get('tvrs-trace')) {
  customElements.define('tvrs-trace', class extends HTMLElement {
    connectedCallback() {
      const image = this.querySelector('img')
      const motif = this.getAttribute('motif')
      if (!image || !Object.hasOwn(marks,motif)) return
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden', 'true')
      canvas.hidden = true
      this.append(canvas)
      const events = new AbortController()
      const {signal} = events
      let stop
      const play = () => {
        if (!canvas.hidden || !image.naturalWidth || !image.clientWidth || signal.aborted) return
        stop = animateLogo(canvas,image,motif,marks[motif],{mark:true})
      }
      if (image.complete) play()
      else image.addEventListener('load',play,{once:true,signal})
      this.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') play()
      }, {signal})
      this.closest('a')?.addEventListener('focus',play,{signal})
      this.dispose = () => {
        events.abort()
        stop?.()
        canvas.remove()
      }
    }
    disconnectedCallback() { this.dispose?.() }
  })
}
