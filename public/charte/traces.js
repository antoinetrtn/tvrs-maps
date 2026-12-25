/* global document, Path2D, matchMedia, devicePixelRatio, cancelAnimationFrame,
   performance, requestAnimationFrame, customElements, HTMLElement, AbortController */
// Les guides ne portent aucune encre. Ils découvrent les pixels du tirage choisi,
// y compris les points de la trame, dans le repère du dessin couleur d’origine.
// Chaque trait indique son départ et sa fin (0 à 1), sa largeur puis son parcours.
export const marks = {
  '13': { // Courbes · quatre coups de pinceau.
    width:322, height:133, strokes:[
      [0,.3,36,'M12 56 Q24 17 58 38 C91 54 95 19 139 16'],
      [.12,.42,38,'M79 37 Q69 67 53 114'],
      [.23,.58,33,'M116 54 C83 65 88 122 107 107 Q156 80 176 9'],
      [.4,.74,32,'M141 114 L199 44 C242 2 263 82 206 83 L167 89 215 118'],
      [.56,.96,37,'M244 94 C278 143 315 103 282 73 C232 18 315 4 307 50']
    ]
  },
  '14': { // Cercle · les flèches se rejoignent dans le sens horaire.
    width:228, height:229, strokes:[
      [0,.52,17,'M86 10 Q53 13 72 45 Q74 64 58 56 L40 45 Q19 53 35 65 L50 78 Q36 136 26 114 L26 92 Q16 77 9 92 Q3 147 40 190'],
      [.09,.61,17,'M94 46 Q119 39 143 48 Q161 40 138 28 L117 24 Q106 4 127 7 Q168 11 189 37 L161 62 169 68 H211 Q225 94 215 130 Q204 141 199 125 L200 103 Q180 78 181 111 Q183 144 153 169 Q149 192 172 183 L190 163 Q211 155 201 178 Q144 241 61 203'],
      [.51,.86,16,'M10 154 H60 Q81 180 128 179 L109 163'],
      [.76,.88,16,'M127 179 L113 195'],
      [.75,.95,18,'M82 193 L58 202 66 222']
    ]
  },
  '23': { // Arcades · les piliers montent puis chaque travée se referme.
    width:353, height:217,
    strokes:Array.from({length:4},(_,i)=>{
      const x=18+80*i, delay=i*.095
      return [delay,.32+delay,23,`M${x} 160 V55 a40 40 0 0 1 80 0 V157`]
    })
  }
}

// Sans fleur et Orchids partagent le T fléché, le V et le S du bestiaire.
const word = {
  width:730.8, height:460, strokes:[
    [0,.23,65,'M4 344 Q71 268 119 262 M81 209 V348'],
    [.09,.39,79,'M47 167 L109 20 Q142 94 261 137'],
    [.12,.48,66,'M173 82 Q169 348 106 438 L159 373 Q224 327 266 338 L221 225'],
    [.21,.59,54,'M214 148 L310 325 374 145 H313 C282 146 363 225 303 219 Q273 215 257 155'],
    [.36,.81,88,'M685 181 L638 22 Q620 81 549 124 C561 218 717 336 653 380 Q613 371 563 332 L534 229']
  ]
}
const rStroke = [.29,.69,54,'M352 145 H462 Q563 154 489 220 L390 231 M390 148 V304 L356 322 H442 M466 230 L511 336 530 259']
const phase = (t,a,b) => Math.max(0, Math.min(1,(t-a)/(b-a)))
const smooth = t => t*t*(3-2*t)
const spring = t => 1+(t-1)**2*(2.5*t-1)

// Une seule mesure du parcours à la sélection. Aucun calcul de longueur par image.
function trace([a,b,width,d]) {
  const guide = document.createElementNS('http://www.w3.org/2000/svg','path')
  guide.setAttribute('d',d)
  const length = guide.getTotalLength(), path = new Path2D(d)
  return (ctx,t) => {
    if (t <= a) return
    const u = phase(t,a,b)
    ctx.lineWidth = width
    ctx.setLineDash(u===1 ? [] : [length*(u+smooth(u))/2,length+1])
    ctx.stroke(path)
  }
}

function bloom(ctx,t,parts) {
  function open(x,y,r,start,end) {
    ctx.beginPath()
    ctx.arc(x,y,r*smooth(phase(t,start,end)),0,2*Math.PI)
    ctx.fill()
  }
  // Pied, tige, corolles. Le dernier mouvement rejoint les pivots de la fleur.
  open(435,322,102,.25,.58)
  open(453,233,99,.38,.72)
  open(448,152,99,.5,.82)
  for (const {x,y,lag} of parts) open(x,y-38,96,.54+lag*.03,.94)
  open(453,97,128,.72,.97)
}

function arcades() {
  const turn = trace([.60,.70,24,'M338 152 Q338 180 313 180 H306'])
  const tip = new Path2D('M4 180 L37 147 52 162 44 169 H60 V191 H44 L52 198 37 213Z')
  const letters = Array.from({length:4},(_,i)=>{
    const x=31+80*i
    if (i===0) return new Path2D('M31 56 V146 H46 L55 161 H85 V56 Z')
    const cut=new Path2D()
    cut.rect(x,56,54,105)
    return cut
  })
  return (ctx,t,ink)=>{
    // Éviter que les extrémités rondes des piliers n’effleurent la flèche.
    ctx.clearRect(0,160,353,57)
    ctx.clearRect(24,153.5,8,8)
    turn(ctx,t)
    const run=phase(t,.68,.96)
    const shift=260*(1-smooth(run))
    // Les piliers et les lettres dégagent le passage de la flèche, du S au T.
    const crest=37+shift+78*(1-smooth(phase(t,.58,.68)))
    const lift=x=>16*(1-smooth(phase(Math.abs(x-crest),16,82)))*(1-smooth(phase(t,.92,1)))
    for (const x of [98,178,258]) ctx.clearRect(x-11,160-lift(x),22,8+lift(x))
    if (run>0) ctx.fillRect(52+shift,169,269-shift,22)
    ink(true)
    letters.forEach((cut,i)=>{
      const u=phase(t,.16+.09*i,.51+.09*i)
      if (!u) return
      ctx.save()
      ctx.beginPath()
      ctx.rect(31+80*i,42,54,119)
      ctx.clip()
      ctx.translate(0,Math.max(-16,105*(1-spring(u))-lift(58+80*i)))
      ctx.clip(cut)
      ink()
      ctx.restore()
    })
    if (!run) return
    // Découper la vraie pointe du tirage et la faire courir devant le filet.
    ctx.save()
    ctx.translate(shift,0)
    ctx.clip(tip)
    ink()
    ctx.restore()
  }
}

// Une seule feuille intermédiaire pour Onde. Les décalages suivent la crête
// de gauche à droite et retombent à zéro avant le retour au tirage fixe.
function ripple(ctx,sheet,t) {
  const {width:w,height:h}=sheet
  const step=Math.ceil(w/400)
  ctx.clearRect(0,0,w,h)
  for(let x=0;x<w;x+=step) {
    const u=phase(t-x/w*.48,0,.51)
    const dy=h*.085*Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u)
    ctx.drawImage(sheet,x,0,step,h,x,dy,step,h)
  }
}

// Les deux tirages sont cadrés différemment. Tous les guides restent dans le
// repère d’origine, y compris pour le cercle et la planche tramée 700 × 460.
export function drawing(canvas,image,id,parts,catalogue=marks) {
  const n=id.slice(1), screen=id[0]==='T', sign='FT'.includes(id[0])
  const {width,height,strokes} = sign ? catalogue[n] : word
  const w=screen?700:width, h=screen?460:height
  const unit=screen ? (n==='23'?700/width:Math.min(656/width,394/height)) : 1
  const ww=w/unit, hh=h/unit, left=(width-ww)/2, top=(height-hh)/2
  const guides=strokes.map(trace)
  if (!sign && !parts) guides.push(trace(rStroke))
  const arches=sign && n==='23' && arcades()
  const wave=sign && n==='12'
  const sheet=wave ? canvas.cloneNode() : canvas
  const ctx=sheet.getContext('2d'), output=canvas.getContext('2d')
  if (!ctx || !output) return
  const ink=masked=>{
    if (masked) ctx.globalCompositeOperation='source-in'
    ctx.drawImage(image,left,top,ww,hh)
    ctx.globalCompositeOperation='source-over'
  }
  return t=>{
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.save()
    ctx.scale(canvas.width/ww,canvas.height/hh)
    ctx.translate(ww/2,hh/2)
    if (sign) {
      const settle=spring(phase(t,0,.92))
      if (n==='14') ctx.rotate(-2.2*(1-settle))
      if (n==='01') ctx.scale(.68+.32*settle,1)
      if (n==='03') ctx.scale(1,.77+.23*settle)
      if (n==='10') ctx.transform(.65+.35*settle,0,.6*(1-settle),.5+.5*settle,0,0)
      if (n==='11') ctx.translate(-62*(1-settle),0)
      if (n==='13') ctx.scale(.84+.16*settle,.84+.16*settle)
    }
    ctx.translate(-width/2,-height/2)
    ctx.lineCap=ctx.lineJoin='round'
    for (const paint of guides) paint(ctx,t)
    if (parts) bloom(ctx,t,parts)
    if (!arches && t>.84) {
      // Raccorder les bords fins et les points dispersés à la fin du geste.
      ctx.globalAlpha=smooth(phase(t,.84,1))
      ctx.fillRect(left,top,ww,hh)
      ctx.globalAlpha=1
    }
    if (arches) arches(ctx,t,ink)
    else ink(true)
    ctx.restore()
    if (wave) ripple(output,sheet,t)
  }
}

// L’image accessible et le lien PNG restent ceux du tirage. Seule la feuille
// d’entrée est temporaire, sans dépendance au nombre d’images par seconde.
export function animateLogo(canvas,image,id,parts,catalogue=marks) {
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  if (reduce.matches || document.hidden) return
  const ratio=Math.min(image.clientWidth/image.naturalWidth,image.clientHeight/image.naturalHeight)
  const scale=ratio*Math.min(devicePixelRatio,2)
  if (!scale) return
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
  canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
  const paint=drawing(canvas,image,id,parts,catalogue)
  if (!paint) return
  const duration=parts || id.endsWith('23') ? 1180 : 970
  let frame
  function stop() {
    cancelAnimationFrame(frame)
    canvas.hidden=true
    reduce.removeEventListener('change',stop)
    document.removeEventListener('visibilitychange',stop)
  }
  const start=performance.now()
  function step(now) {
    const t=(now-start)/duration
    if (t>=1) return stop()
    paint(Math.max(.02,t))
    frame=requestAnimationFrame(step)
  }
  step(start)
  canvas.hidden=false
  reduce.addEventListener('change',stop)
  document.addEventListener('visibilitychange',stop)
  return stop
}

// L'image seule définit les dimensions et le nom accessible. Un tracé à
// l'arrivée, puis à la demande au survol ou à la prise de focus du lien.
if (typeof customElements !== 'undefined' && !customElements.get('tvrs-trace')) {
  customElements.define('tvrs-trace', class extends HTMLElement {
    connectedCallback() {
      const image = this.querySelector('img')
      const motif = this.getAttribute('motif')
      if (!image || !(motif === 'C00' || (motif?.startsWith('F') && marks[motif.slice(1)]))) return
      const canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden', 'true')
      canvas.hidden = true
      this.append(canvas)
      const events = new AbortController()
      const {signal} = events
      let stop
      const play = () => {
        if (!canvas.hidden || !image.naturalWidth || !image.clientWidth || signal.aborted) return
        stop = animateLogo(canvas,image,motif)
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
