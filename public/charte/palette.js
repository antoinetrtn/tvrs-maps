import { selection, tick } from './haptics.js'
import { normalize, search } from './recherche.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const english = document.documentElement.lang.startsWith('en')
const t = (fr,en) => english ? en : fr
const title = t('Rechercher','Search')
const visible = el => el.getClientRects().length && !el.closest('[hidden],[inert],:disabled,[aria-disabled=true]') &&
  getComputedStyle(el).visibility!=='hidden'
const sites = [
  ['TVRS','https://tvrs.fr/','accueil'],
  ['Maps','https://maps.tvrs.fr/','carte géographie quiz pays globe'],
  ['Maison','https://home.tvrs.fr/','maquette 3D visite Sognolles Aix'],
  ['Logos','https://branding.tvrs.fr/','atelier signatures orchidées'],
  ['Earth','https://earth.tvrs.fr/','affiches panneaux campagne'],
  ['Contact','https://contact.tvrs.fr/','vcard LinkedIn Antoine Trontin'],
  ['Camera','https://camera.tvrs.fr/','photo pellicules']
]

// Reconstruire à l’ouverture pour respecter le choix courant, les traductions et les outils disponibles.
function commands(bar) {
  const entries = []
  const menu = t('Carrousel','Carousel')
  const options = t('Options','Actions')
  const add = (group,label,keywords,run,source) => {
    const name=normalize(label)
    const keys=normalize(keywords)
    if (name) entries.push({name,keys,words:(name+' '+keys).split(' '),group,label,run,source})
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
    ...document.querySelectorAll('[data-palette],.tvrs-views button,.tvrs-header button,.home-hero button')
  ])
  for (const el of tools) {
    if (visible(el) && !el.closest('.tvrs-reel')) control(el,options)
  }
  // Les pages fournissent aussi des choix qui se trouvent dans un volet fermé.
  document.dispatchEvent(new CustomEvent('tvrs:palette',{detail:add}))
  for (const [label,url,keys] of sites) {
    if (new URL(url).hostname===location.hostname || entries.some(e=>e.source?.href===url && e.group===menu)) continue
    add('TVRS',label,keys,()=>location.assign(url))
  }
  return entries
}

const dialog = document.createElement('dialog')
dialog.className = 'tvrs-palette'
dialog.setAttribute('aria-label',title)
dialog.innerHTML = `
  <div class="palette-panel">
    <div class="palette-head">
      <input type="text" role="combobox" aria-label="${title}" placeholder="${title}…"
        autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="go"
        aria-autocomplete="list" aria-expanded="true" aria-controls="palette-list" autofocus>
      <button type="button" aria-label="${t('Fermer','Close')}">×</button>
    </div>
    <div id="palette-list" role="listbox" aria-label="${t('Résultats','Results')}"></div>
    <div class="palette-empty" role="status" hidden>${t('Aucun résultat','No results')}</div>
  </div>`
const input = dialog.querySelector('input')
const list = dialog.querySelector('#palette-list')
const empty = dialog.querySelector('.palette-empty')
let entries, results, active, rows, origin

function highlight(index,scroll=true) {
  if (!results.length) return
  rows[active]?.setAttribute('aria-selected','false')
  active=(index+results.length)%results.length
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
  input.removeAttribute('aria-activedescendant')
  empty.hidden=Boolean(results.length)
  let group
  rows=results.map((entry,index)=>{
    if (!input.value.trim() && group!==entry.group) {
      group=entry.group
      const heading=document.createElement('div')
      heading.className='palette-group'
      heading.setAttribute('role','presentation')
      heading.textContent=group
      list.append(heading)
    }
    const row=document.createElement('div')
    row.id='palette-option-'+index
    row.setAttribute('role','option')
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
    row.append(label)
    if (entry.source?.matches('[aria-current=true],[aria-pressed=true]')) {
      row.setAttribute('aria-current','true')
    }
    row.onpointermove=e=>{ if (e.pointerType==='mouse' && index!==active) highlight(index,false) }
    row.onclick=()=>choose(index)
    list.append(row)
    return row
  })
  active=0
  highlight(0,false)
  list.scrollTop=0
}
function choose(index) {
  const entry=results[index]
  if (!entry || !dialog.matches(':modal')) return
  close()
  selection()
  entry.run(normalize(input.value))
}
function fit() {
  const viewport=window.visualViewport
  dialog.style.setProperty('--visible-height',(viewport?.height ?? innerHeight)+'px')
  dialog.style.setProperty('--visible-top',(viewport?.offsetTop ?? 0)+'px')
}
// Les éléments convergent vers le champ avec le même avancement que le voile.
// Animer séparément les plans évite de transformer le dialogue ou de déplacer
// le repère des éléments fixes de la page entière.
let layers=[], progress=0, frame
function startPull() {
  cancelAnimationFrame(frame)
  if (reduced.matches || layers.length) return
  const target=innerHeight*(innerWidth<=640 ? .36 : .46)
  const planes=document.querySelectorAll('body > :is(header,main,nav,footer,#root,.tvrs-launch)')
  for (const layer of planes) {
    const rect=layer.getBoundingClientRect()
    if (!rect.height || rect.bottom<0 || rect.top>innerHeight) continue
    const center=rect.top+rect.height/2
    const y=(target-center)*.28
    const animation=layer.animate([
      {scale:'1',translate:'0 0'},
      {scale:'.84',translate:'0 '+y+'px'}
    ],{duration:1000,fill:'both',composite:'add'})
    animation.pause()
    layers.push(animation)
  }
}
function pull(value) {
  progress=value
  if (dialog.isConnected) dialog.style.setProperty('--progress',value)
  for (const layer of layers) layer.currentTime=value*1000
}
function settle(to) {
  cancelAnimationFrame(frame)
  const from=progress
  const start=performance.now()
  function step(now) {
    const t=reduced.matches || to===from ? 1 : Math.min(1,Math.max(0,(now-start)/(to ? 335 : 270)))
    pull(to+(from-to)*(1-t)**3)
    if (t<1) frame=requestAnimationFrame(step)
    else if (!to) {
      for (const layer of layers) layer.cancel()
      layers=[]
      if (dialog.inert) {
        dialog.remove()
        dialog.removeAttribute('open')
      }
    }
  }
  step(start)
}
function prepare(bar) {
  origin=document.activeElement
  entries=commands(bar)
  input.value=''
  document.body.append(dialog)
  fit()
  render()
  startPull()
}
function open(bar) {
  if (!dialog.isConnected) prepare(bar)
  // Sortir de l’aperçu avant de donner le focus au champ dans la couche modale.
  if (dialog.open) dialog.close()
  dialog.inert=false
  settle(1)
  dialog.showModal()
  input.focus({preventScroll:true})
  if (document.activeElement!==input) requestAnimationFrame(()=>{
    if (dialog.matches(':modal')) input.focus({preventScroll:true})
  })
  window.visualViewport?.addEventListener('resize',fit)
  window.visualViewport?.addEventListener('scroll',fit)
  selection()
}
function close() {
  if (dialog.matches(':modal')) {
    dialog.close()
    dialog.remove()
  }
  settle(0)
  window.visualViewport?.removeEventListener('resize',fit)
  window.visualViewport?.removeEventListener('scroll',fit)
  if (origin?.isConnected && document.activeElement!==origin) origin.focus({preventScroll:true})
}
dialog.oncancel=e=>{ e.preventDefault(); close() }
dialog.onclick=e=>{ if (e.target===dialog || e.target.closest('button')) close() }
list.onmousedown=e=>e.preventDefault()
input.oninput=render

window.addEventListener('keydown',e=>{
  const shortcut=(e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase()==='k'
  if (dialog.matches(':modal')) {
    e.stopImmediatePropagation()
    if (e.isComposing) return
    if (shortcut && e.repeat) { e.preventDefault(); return }
    if (shortcut || e.key==='Escape') close()
    else if (e.key==='ArrowDown' || e.key==='ArrowUp') highlight(active+(e.key==='ArrowDown'?1:-1))
    else if (e.key==='Enter' && e.target===input) choose(active)
    else return
    e.preventDefault()
  } else if (shortcut && !e.repeat && !dialog.isConnected &&
      !document.querySelector('dialog:modal,[aria-modal=true]:not([aria-hidden=true],[inert])')) {
    e.preventDefault()
    const frame=document.querySelector('iframe[data-ouverte]')
    if (frame) frame.contentWindow.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true}))
    else open([...document.querySelectorAll('.tvrs-launch')].find(visible))
  }
},true)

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
  grip.onclick=()=>{ if (!dialog.isConnected) open(bar) }

  // Verrouiller un seul axe. Un glissement horizontal reste entièrement au carrousel.
  let start, gesture, pulling=false, suppress=false
  bar.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0 || dialog.isConnected || start) return
    start=e
    suppress=false
    gesture=new AbortController()
    const options={signal:gesture.signal,capture:true}
    window.addEventListener('pointermove',move,options)
    for (const type of ['pointerup','pointercancel']) window.addEventListener(type,end,options)
  })
  function move(e) {
    if (start?.pointerId!==e.pointerId) return
    const dy=start.clientY-e.clientY
    const dx=Math.abs(start.clientX-e.clientX)
    if (!pulling) {
      if (Math.max(dx,Math.abs(dy))<8) return
      if (dy<dx*1.25) {
        suppress=start.target===grip
        gesture.abort()
        start=null
        return
      }
      pulling=true
      suppress=true
      if (bar.isConnected) bar.setPointerCapture(e.pointerId)
      if (!reduced.matches) {
        prepare(bar)
        dialog.inert=true
        dialog.setAttribute('open','')
      }
    }
    if (!dialog.isConnected) return
    const progress=Math.max(0,Math.min(1,dy/145))
    pull(progress)
  }
  function end(e) {
    if (start?.pointerId!==e.pointerId) return
    const dy=start.clientY-e.clientY
    gesture.abort()
    start=null
    if (!pulling) return
    pulling=false
    if (e.type==='pointerup' && dy>=42) open(bar)
    else if (dialog.isConnected) close()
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
