import { viewport } from './saisie.js'
import { sites } from './sites.js'
import { selection, tick } from './haptics.js'
import { normalize, search } from './recherche.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const english = document.documentElement.lang.startsWith('en')
const t = (fr,en) => english ? en : fr
const title = t('Rechercher','Search')
const visible = el => el.getClientRects().length && !el.closest('[hidden],[inert],:disabled,[aria-disabled=true]') &&
  getComputedStyle(el).visibility!=='hidden'
// Reconstruire à l’ouverture pour respecter le choix courant, les traductions et les outils disponibles.
function commands(bar) {
  const entries = []
  const menu = t('Carrousel','Carousel')
  const options = t('Options','Actions')
  const add = (group,text,keywords,run,source) => {
    const {label,subtitle}=typeof text==='string' ? {label:text} : text
    const name=normalize(subtitle ? label+' '+subtitle : label)
    const keys=normalize(keywords)
    if (name) entries.push({name,keys,words:(name+' '+keys).split(' '),group,label,subtitle,run,source})
  }
  function control(el,group) {
    const label = el.dataset.palette || el.getAttribute('aria-label') || el.textContent.trim() || el.title
    const site=sites.find(([,url])=>url===el.href)
    const keys = [el.title,el.dataset.keywords,el.dataset.details,el.textContent,site?.[2]].join(' ')
    add(group,label,keys,query=>{
      const event=new CustomEvent('tvrs:select',{detail:query,cancelable:true})
      if (el.dispatchEvent(event)) el.click()
    },el)
  }
  for (const el of bar?.querySelectorAll('.tvrs-reel > :is(button,a)') ?? []) {
    if (visible(el)) control(el,menu)
  }
  const tools = new Set([
    ...bar?.querySelectorAll(':scope > .tvrs-inverse, .tvrs-tools button, .tvrs-actions button') ?? [],
    ...document.querySelectorAll('[data-palette],.tvrs-views button,.tvrs-header button,.home-hero button,.tvrs-dock-item')
  ])
  for (const el of tools) {
    if (visible(el) && !el.matches('[data-palette-open]') && !el.closest('.tvrs-reel')) control(el,options)
  }
  // Les pages fournissent aussi des choix qui se trouvent dans un volet fermé.
  document.dispatchEvent(new CustomEvent('tvrs:palette',{detail:add}))
  for (const [label,url,keys] of sites) {
    if (new URL(url).hostname===location.hostname || entries.some(e=>e.source?.href===url && e.group===menu)) continue
    add('TVRS',label,keys,()=>location.assign(url))
  }
  // Le bouton, le geste et le raccourci partagent le même groupe prioritaire.
  const first=bar?.querySelector('[data-palette-open]')?.dataset.paletteOpen
  if (first) entries.sort((a,b)=>Number(b.group===first)-Number(a.group===first))
  return entries
}

const dialog = document.createElement('dialog')
dialog.id = 'tvrs-palette'
dialog.className = 'tvrs-palette'
dialog.setAttribute('aria-label',title)
dialog.innerHTML = `
  <div class="palette-wash" aria-hidden="true"></div>
  <div class="palette-panel">
    <div class="palette-head">
      <input type="text" role="combobox" aria-label="${title}" placeholder="${title}…"
        autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="go"
        aria-autocomplete="list" aria-expanded="true" aria-controls="palette-list">
      <button type="button" aria-label="${t('Fermer','Close')}">×</button>
    </div>
    <div id="palette-list" role="listbox" aria-label="${t('Résultats','Results')}"></div>
    <div class="palette-empty" role="status" hidden>${t('Aucun résultat','No results')}</div>
  </div>`
const input = dialog.querySelector('input')
const list = dialog.querySelector('#palette-list')
const empty = dialog.querySelector('.palette-empty')
let entries, results, active, rows, origin
const batch=24

function highlight(index,scroll=true) {
  if (!results.length) return
  rows[active]?.setAttribute('aria-selected','false')
  active=(index+results.length)%results.length
  if (!rows[active]) appendRows(active+batch)
  const row=rows[active]
  row.setAttribute('aria-selected','true')
  input.setAttribute('aria-activedescendant',row.id)
  if (scroll) {
    row.scrollIntoView({block:'nearest'})
    if (results.length>1) tick()
  }
}
function render() {
  results=search(entries,input.value)
  list.replaceChildren()
  rows=[]
  input.removeAttribute('aria-activedescendant')
  empty.hidden=Boolean(results.length)
  appendRows(batch)
  active=0
  highlight(0,false)
  list.scrollTop=0
}
// Garder l’index complet, mais ne construire que les lignes à portée du
// défilement. Les flèches peuvent toujours rejoindre un résultat hors champ.
function appendRows(limit) {
  const fragment=document.createDocumentFragment()
  const grouped=!input.value.trim()
  for (let index=rows.length;index<Math.min(limit,results.length);index++) {
    const entry=results[index]
    if (grouped && results[index-1]?.group!==entry.group) {
      const heading=document.createElement('div')
      heading.className='palette-group'
      heading.setAttribute('role','presentation')
      heading.textContent=entry.group
      fragment.append(heading)
    }
    const row=document.createElement('div')
    row.id='palette-option-'+index
    row.setAttribute('role','option')
    row.setAttribute('aria-posinset',index+1)
    row.setAttribute('aria-setsize',results.length)
    row.setAttribute('aria-selected','false')
    const image=entry.source?.querySelector('img')
    if (image) {
      const mask=entry.source.style.getPropertyValue('--signature')
      if (mask) {
        const icon=document.createElement('i')
        icon.style.mask='url("'+image.src+'") center/contain no-repeat'
        icon.setAttribute('aria-hidden','true')
        row.append(icon)
      } else {
        const icon=new Image()
        icon.alt=''
        icon.src=image.src
        row.append(icon)
      }
    }
    const label=document.createElement('span')
    label.textContent=entry.label
    if (entry.subtitle) {
      const subtitle=document.createElement('small')
      subtitle.className='tvrs-meta'
      subtitle.textContent=entry.subtitle
      label.append(document.createElement('br'),subtitle)
    }
    row.append(label)
    if (entry.source?.matches('[aria-current=true],[aria-pressed=true]')) {
      row.setAttribute('aria-current','true')
    }
    row.onpointermove=e=>{ if (e.pointerType==='mouse' && index!==active) highlight(index,false) }
    row.onclick=()=>choose(index)
    fragment.append(row)
    rows.push(row)
  }
  list.append(fragment)
}
list.addEventListener('scroll',()=>{
  if (!dialog.open || rows.length===results.length) return
  if (list.scrollHeight-list.scrollTop-list.clientHeight<360) appendRows(rows.length+batch)
},{passive:true})
function choose(index) {
  const entry=results[index]
  if (!entry || panel.inert || !dialog.matches(':modal')) return
  const query=normalize(input.value)
  close()
  selection()
  entry.run(query)
}
const panel=dialog.querySelector('.palette-panel')
const wash=dialog.querySelector('.palette-wash')
const mobile=matchMedia('(max-width:640px)')
// Dans un lecteur plein écran, seul le document hôte voit le clavier.
// frameElement est nul si le parent est d’une autre origine.
const embedded=window.frameElement?.hasAttribute('data-maquette')
let planes=[], progress=0, frame, travel, bottom, destination, timer
let cancelPull, returning, next, suppressClick=false
let wheelEnd, lastWheel=-Infinity

function place(value) {
  const offset=bottom+(destination-bottom)*value
  panel.style.transform='translate3d(0,'+offset+'px,0)'
}
// Le clavier borne les résultats, mais le fond descend jusqu’au bord de l’écran.
function measurePanel() {
  const height=viewport?.height ?? innerHeight
  const top=viewport?.offsetTop ?? 0
  const sheet=mobile.matches
  const size=sheet ? Math.min(innerHeight*.68,height) : Math.max(0,Math.min(508,height-32))
  const keyboard=sheet ? Math.max(0,innerHeight-top-height) : 0
  bottom=top+height+keyboard
  destination=top+(height-size)*(sheet ? 1 : .5)
  panel.style.height=size+keyboard+'px'
  panel.style.setProperty('--palette-keyboard',keyboard+'px')
}
function fit() {
  // Le clavier peut se rétracter en plusieurs étapes sous le doigt.
  if (returning?.active) return
  measurePanel()
  place(progress)
}
function startPull(y) {
  cancelAnimationFrame(frame)
  frame=0
  for (const plane of planes) plane.release()
  planes=[]
  progress=0
  fit()
  travel=Math.max(100,y-destination)
  wash.style.opacity='0'
  if (reduced.matches) return
  const target=destination+32
  const shrink=.16
  const scene=document.querySelector('[data-palette-scene]') || document.body
  const layers=scene.querySelectorAll(':scope > :is(header,main,nav,footer,#root,.tvrs-launch)')
  // Mesurer toute la scène avant de démarrer la première animation.
  const height=innerHeight
  const bounds=Array.from(layers,layer=>layer.getBoundingClientRect())
  for (const [index,layer] of layers.entries()) {
    const rect=bounds[index]
    if (!rect.height || rect.bottom<0 || rect.top>height) continue
    // À la réouverture du plan, son bord supérieur ne doit pas remonter.
    const shift=(target-rect.top-rect.height/2)*.28
    const dy=mobile.matches ? Math.min(shift,-rect.height*shrink/2) : shift
    const pose=value=>({transform:'translate3d(0,'+dy*value+'px,0) scale('+(1-shrink*value)+')'})
    // Garder le dessin à sa résolution initiale pendant le zoom piloté
    // au doigt. Une animation en pause ne suffit pas à éviter sa rastérisation.
    layer.dataset.palettePlane=''
    const motion=layer.animate([pose(0),pose(1)],{duration:1000,fill:'both',composite:'add'})
    motion.pause()
    const release=()=>{
      motion.onfinish=null
      motion.cancel()
      delete layer.dataset.palettePlane
    }
    planes.push({motion,pose,release})
  }
}
// Une écriture par image, sans mesure du DOM pendant le glissement.
function pull(value) {
  progress=value
  place(value)
  wash.style.opacity=value
  for (const {motion} of planes) motion.currentTime=value*1000
}
function queuePull(value) {
  next=value
  if (!frame) frame=requestAnimationFrame(()=>{
    frame=0
    pull(next)
  })
}
function settle(to,speed=0) {
  cancelAnimationFrame(frame)
  frame=0
  const remaining=Math.abs(to-progress)
  const duration=reduced.matches ? 0 : Math.round(Math.max(100,(155+150*remaining)/(1+speed*.45)))
  panel.style.transitionDuration=wash.style.transitionDuration=duration+'ms'
  for (const {motion,pose,release} of planes) {
    const effect=motion.effect
    effect.setKeyframes([pose(progress),pose(to)])
    effect.updateTiming({duration,easing:'cubic-bezier(.2,.72,.24,1)'})
    motion.currentTime=0
    motion.play()
    motion.onfinish=to ? null : release
  }
  progress=to
  place(to)
  wash.style.opacity=to
  return duration
}
function prepare(bar,y=innerHeight) {
  lastWheel=-Infinity
  suppressClick=false
  origin=document.activeElement
  // Un geste trop court laisse l’aperçu en train de redescendre.
  // Reprendre sa position et ses lignes sans attendre sa disparition.
  if (dialog.isConnected) {
    const from=grab()
    travel=Math.max(100,y-destination)
    return from
  }
  entries=commands(bar)
  input.value=''
  panel.style.transitionDuration=wash.style.transitionDuration='0ms'
  startPull(y)
  render()
  // Garder le pointeur sur la barre. Le passage dans la couche modale
  // force la mise en page et le focus, même si le geste est ensuite annulé.
  if (cancelPull) {
    dialog.dataset.preview=''
    panel.inert=true
  }
  document.body.append(dialog)
  return 0
}
function settleOpen(speed=0) {
  const duration=settle(1,speed)
  timer=setTimeout(()=>dialog.classList.add('settled'),duration)
}
function open(bar,speed=0) {
  if (!cancelPull || !dialog.isConnected) prepare(bar)
  cancelPull=null
  // Le dernier mouvement et le lâcher peuvent arriver dans la même image.
  if (frame) {
    cancelAnimationFrame(frame)
    frame=0
    pull(next)
  }
  panel.inert=false
  dialog.showModal()
  delete dialog.dataset.preview
  settleOpen(speed)
  if (document.activeElement!==input) input.focus({preventScroll:true})
  if (document.activeElement!==input) requestAnimationFrame(()=>{
    if (dialog.matches(':modal')) input.focus({preventScroll:true})
  })
  viewport?.addEventListener('resize',fit)
  viewport?.addEventListener('scroll',fit)
  selection()
}
function dismiss() {
  clearTimeout(timer)
  dialog.classList.remove('settled')
  dialog.close()
  dialog.remove()
  delete dialog.dataset.preview
  // Ne pas garder les résultats privés ou la saisie entre deux ouvertures.
  entries=[]
  results=[]
  rows=[]
  list.replaceChildren()
  input.value=''
  if (origin?.isConnected && document.activeElement!==origin) origin.focus({preventScroll:true})
}
function close(speed=0) {
  const slide=cancelPull || returning?.active
  clearTimeout(wheelEnd)
  returning=null
  clearTimeout(timer)
  dialog.classList.remove('settled')
  viewport?.removeEventListener('resize',fit)
  viewport?.removeEventListener('scroll',fit)
  if (slide) {
    panel.inert=true
    bottom=Math.max(bottom,innerHeight)
  }
  const duration=settle(0,speed)
  if (slide && duration) timer=setTimeout(dismiss,duration)
  else dismiss()
  cancelPull=null
}
// Reprendre la position affichée, même si le doigt revient avant la fin
// de l’ouverture. Les animations de fond retrouvent leur course complète.
function grab() {
  clearTimeout(timer)
  const y=panel.getBoundingClientRect().top
  // Le clavier déplace la feuille sans changer le zoom de la page.
  // Reprendre séparément les deux positions affichées pour éviter un saut.
  const value=Number(getComputedStyle(wash).opacity)
  if (value>0) destination=bottom-(bottom-y)/value
  dialog.classList.remove('settled')
  panel.style.transitionDuration=wash.style.transitionDuration='0ms'
  for (const {motion,pose} of planes) {
    motion.onfinish=null
    motion.pause()
    motion.effect.setKeyframes([pose(0),pose(1)])
    motion.effect.updateTiming({duration:1000,easing:'linear'})
  }
  pull(value)
  return value
}
function beginReturn(point,time) {
  if (panel.inert || cancelPull || !dialog.open) return
  clearTimeout(wheelEnd)
  suppressClick=false
  returning={x:point.clientX,y:point.clientY,last:point.clientY,time,speed:0}
}
function moveReturn(point,event) {
  const drag=returning
  if (!drag) return
  const y=point.clientY, dx=Math.abs(point.clientX-drag.x)
  if (!drag.active) {
    // Laisser le défilement natif aller jusqu’en butée. Seule la distance
    // parcourue après la butée compte pour fermer le panneau.
    if (list.scrollTop>0 || y<drag.y) {
      beginReturn(point,event.timeStamp)
      return
    }
    const dy=y-drag.y
    if (Math.max(dx,dy)<8) return
    if (dy<dx*1.25) { returning=null; return }
    drag.active=true
    suppressClick=true
    drag.from=reduced.matches ? 1 : grab()
    if (event.pointerId!=null) dialog.setPointerCapture(event.pointerId)
  }
  if (event.cancelable) event.preventDefault()
  const elapsed=event.timeStamp-drag.time
  if (elapsed>0) drag.speed=Math.max(-2,Math.min(2,(y-drag.last)/elapsed))
  drag.time=event.timeStamp
  drag.last=y
  drag.distance=Math.max(0,y-drag.y)
  if (!reduced.matches) queuePull(Math.max(0,drag.from-drag.distance/(bottom-destination)))
}
function endReturn(event,cancelled=false) {
  const drag=returning
  if (drag?.active) {
    if (!cancelled && event.type==='touchend' && event.cancelable) event.preventDefault()
    const speed=event.timeStamp-drag.time<90 ? drag.speed : 0
    const flick=drag.distance>=18 && speed>.55
    if (!cancelled && speed>-.45 && (drag.distance>=42 || flick)) {
      selection()
      close(Math.max(0,speed))
    } else {
      measurePanel()
      settleOpen(Math.max(0,-speed))
    }
  }
  returning=null
}
// Sur écran tactile, les événements pointer sont annulés dès que la liste
// défile. Les événements touch permettent de reprendre le même geste en haut.
dialog.addEventListener('touchstart',e=>{
  if (e.touches.length===1) beginReturn(e.touches[0],e.timeStamp)
  else endReturn(e,true)
},{passive:true})
dialog.addEventListener('touchmove',e=>{
  if (e.touches.length===1) moveReturn(e.touches[0],e)
},{passive:false})
dialog.addEventListener('touchend',e=>endReturn(e))
dialog.addEventListener('touchcancel',e=>endReturn(e,true))
dialog.addEventListener('pointerdown',e=>{
  if (e.pointerType!=='touch' && e.button===0 && e.isPrimary) beginReturn(e,e.timeStamp)
})
dialog.addEventListener('pointermove',e=>{
  if (e.pointerType!=='touch' && e.isPrimary && e.buttons===1) moveReturn(e,e)
})
for (const type of ['pointerup','pointercancel']) dialog.addEventListener(type,e=>{
  if (e.pointerType!=='touch' && e.isPrimary) endReturn(e,type==='pointercancel')
})
// Au pavé tactile, ne pas confondre l’inertie d’une liste qui remonte
// avec un nouveau geste de fermeture commencé en haut.
dialog.addEventListener('wheel',e=>{
  if (e.ctrlKey || Math.abs(e.deltaX)>=Math.abs(e.deltaY) || panel.inert) return
  const fresh=e.timeStamp-lastWheel>260
  lastWheel=e.timeStamp
  if (returning?.wheel==null) {
    if (returning || !fresh || list.scrollTop>0 || e.deltaY>0) return
    beginReturn({clientX:0,clientY:0},e.timeStamp)
    returning.wheel=0
  }
  const unit=e.deltaMode===1 ? 16 : e.deltaMode===2 ? panel.clientHeight : 1
  returning.wheel=Math.max(0,returning.wheel-e.deltaY*unit)
  moveReturn({clientX:0,clientY:returning.wheel},e)
  clearTimeout(wheelEnd)
  wheelEnd=setTimeout(()=>endReturn(e),75)
},{passive:false})
dialog.addEventListener('click',e=>{
  if (suppressClick && e.detail) {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
},true)
dialog.oncancel=e=>{ e.preventDefault(); close() }
// Le retour au sélecteur peut fermer le dialogue depuis le document hôte.
dialog.onclose=()=>{ if (dialog.isConnected && !dialog.open && !dialog.hasAttribute('data-preview')) close() }
dialog.onclick=e=>{ if (e.target===dialog || e.target.closest('button')) close() }
list.onmousedown=e=>e.preventDefault()
input.oninput=render

window.addEventListener('keydown',e=>{
  const shortcut=(e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase()==='k'
  if (cancelPull) {
    e.stopImmediatePropagation()
    e.preventDefault()
    if (shortcut || e.key==='Escape') cancelPull()
    return
  }
  if (dialog.matches(':modal')) {
    e.stopImmediatePropagation()
    if (e.isComposing) return
    if (shortcut && e.repeat) { e.preventDefault(); return }
    if (shortcut || e.key==='Escape') close()
    else if (e.key==='ArrowDown' || e.key==='ArrowUp') highlight(active+(e.key==='ArrowDown'?1:-1))
    else if (e.key==='Enter' && e.target===input) choose(active)
    else return
    e.preventDefault()
  } else if (shortcut && !e.repeat && !dialog.open &&
      !document.querySelector('dialog:modal,[aria-modal=true]:not([aria-hidden=true],[inert])')) {
    e.preventDefault()
    const frame=document.querySelector('iframe[data-ouverte]')
    if (frame) frame.contentWindow.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}))
    else open([...document.querySelectorAll('.tvrs-launch')].find(visible))
  }
},true)

// Actualiser des résultats asynchrones sans perdre la requête ni le clavier.
export function refreshPalette(bar) {
  if (!dialog.isConnected || (!dialog.open && !cancelPull)) return
  entries=commands(bar)
  render()
}

export function closePalette() {
  if (cancelPull) cancelPull()
  else if (dialog.open) close()
}

function attach(bar) {
  if (bar.querySelector('.tvrs-grip')) return
  const grip=document.createElement('button')
  grip.type='button'
  grip.className='tvrs-grip'
  grip.dataset.haptic='manual'
  grip.title=title+' · '+(/Mac|iPhone|iPad/.test(navigator.platform)?'⌘K':'Ctrl+K')
  grip.setAttribute('aria-label',title)
  grip.setAttribute('aria-keyshortcuts','Meta+k Control+k')
  grip.setAttribute('aria-haspopup','dialog')
  bar.append(grip)
  const show=()=>{ if (!dialog.open && !cancelPull) open(bar) }
  grip.onclick=show
  for (const trigger of bar.querySelectorAll('[data-palette-open]')) trigger.onclick=show

  // Verrouiller un seul axe. Un glissement horizontal reste entièrement au carrousel.
  let start, gesture, last, speed, from, suppress=false
  bar.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || dialog.open || cancelPull || start || e.target.closest('[data-dock-ready]')) return
    last=start=e
    speed=0
    suppress=false
    gesture=new AbortController()
    const options={signal:gesture.signal,capture:true}
    window.addEventListener('pointermove',move,options)
    for (const type of ['pointerup','pointercancel']) window.addEventListener(type,end,options)
    for (const type of ['blur','pagehide']) window.addEventListener(type,cancel,{signal:gesture.signal})
    if (embedded && e.pointerType==='touch') {
      // Si le lecteur perd le pointeur, le dernier contact termine le geste.
      for (const type of ['touchend','touchcancel']) window.addEventListener(type,endTouch,options)
    }
  })
  function move(e) {
    if (start?.pointerId!==e.pointerId) return
    const dy=start.clientY-e.clientY
    const dx=Math.abs(start.clientX-e.clientX)
    if (!cancelPull) {
      // Le carrousel peut déjà avoir pris la main à 4 px. Une diagonale
      // ultérieure ne doit alors ni lancer la recherche ni couper son cran.
      const horizontal=dx>=4 && dx>=Math.abs(dy)
      if (!horizontal && Math.max(dx,Math.abs(dy))<8) return
      if (dy<dx*1.25) {
        suppress=start.target===grip
        gesture.abort()
        start=null
        return
      }
      cancelPull=cancel
      suppress=true
      if (bar.isConnected) bar.setPointerCapture(e.pointerId)
      if (!reduced.matches) from=prepare(bar,start.clientY)
    }
    if (reduced.matches || !dialog.isConnected) return
    const elapsed=e.timeStamp-last.timeStamp
    if (elapsed>0) speed=Math.max(0,Math.min(2,(last.clientY-e.clientY)/elapsed))
    last=e
    const ratio=Math.max(0,from+dy/travel)
    // Amortir les derniers pixels sans butée lorsque le doigt dépasse le champ.
    queuePull(ratio<.84 ? ratio : 1-.16/(1+(ratio-.84)/.16))
  }
  function end(e) {
    if (start?.pointerId!==e.pointerId) return
    finish(e.clientY,e.timeStamp,e.type==='pointerup')
  }
  function endTouch(e) {
    if (!e.touches.length) finish(e.changedTouches[0].clientY,e.timeStamp,e.type==='touchend')
  }
  function cancel() {
    finish(start.clientY,start.timeStamp,false)
  }
  function finish(y,time,commit) {
    const dy=start.clientY-y
    gesture.abort()
    start=null
    if (!cancelPull) return
    if (commit && dy>=42) {
      open(bar,time-last.timeStamp<80 ? speed : 0)
    } else if (dialog.isConnected) close()
    else cancelPull=null
  }
  bar.addEventListener('click',e=>{
    if (!suppress || !e.detail) return
    suppress=false
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
}

const bars='.tvrs-launch'
document.querySelectorAll(bars).forEach(attach)
// Maps monte et remplace les barres en React.
const root=document.getElementById('root')
if (root) new MutationObserver(changes=>{
  for (const change of changes) for (const node of change.addedNodes) {
    if (node.nodeType!==1) continue
    if (node.matches(bars)) attach(node)
    else node.querySelectorAll(bars).forEach(attach)
  }
}).observe(root,{childList:true,subtree:true})
