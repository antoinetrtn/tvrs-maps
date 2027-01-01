// La maquette plein écran de Maison est dans une iframe de même origine.
const host = window.frameElement?.hasAttribute('data-maquette') ? window.parent : window
export const viewport = host.visualViewport
const surface = '.tvrs-dialog, [data-tvrs-panel]'
const editable = 'input:not([type=hidden],[type=checkbox],[type=radio],[type=range],[type=file],[type=submit],[type=button]), textarea, [contenteditable=true]'
const visible = el => !el.closest('[hidden],[inert],[aria-hidden=true]') && el.getClientRects().length
const available = el => !el.matches(':disabled,[readonly]') && visible(el)
let panel, field, submit, frame

function reset() {
  cancelAnimationFrame(frame)
  observer.disconnect()
  submit?.removeAttribute('data-tvrs-submit')
  panel?.removeAttribute('data-tvrs-keyboard')
  panel?.removeAttribute('data-tvrs-short')
  panel?.style.removeProperty('--tvrs-visible')
  panel?.style.removeProperty('--tvrs-origin')
  panel = field = submit = null
}

// Un bouton peut être implicite (method=dialog), dans un pied commun,
// ou rattaché à un formulaire par l’attribut form.
function action(input) {
  const buttons = input.form ? Array.from(input.form.elements) : []
  const primary = buttons.find(el=>el.type==='submit' && !el.matches('.tvrs-close') && visible(el))
    ?? Array.from(panel.querySelectorAll('.tvrs-inverse')).find(visible)
  return primary?.closest('.tvrs-actions,[data-tvrs-actions]') ?? primary
}

// Ne faire défiler que le corps du panneau, jamais la page derrière le clavier.
// Inclure la validation dans la zone utile si elle est sous le champ actif.
function reveal() {
  if (!field || !visible(field)) return
  const head = panel.querySelector('.tvrs-panel-head')
  for (let box=field.parentElement; panel.contains(box); box=box.parentElement) {
    if (box.scrollHeight<=box.clientHeight || !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue
    const rect = box.getBoundingClientRect()
    const input = field.getBoundingClientRect()
    const button = submit?.getBoundingClientRect()
    const sticky = head && getComputedStyle(head).position==='sticky'
    const top = Math.max(rect.top,sticky ? head.getBoundingClientRect().bottom : rect.top)
    const overlap = button && input.left<button.right && input.right>button.left
    const bottom = overlap ? Math.min(rect.bottom,button.top-1) : rect.bottom
    const space = bottom-top >= input.height ? bottom : rect.bottom
    box.scrollTop += Math.min(input.top-top,Math.max(0,input.bottom-space+2))
  }
}

function resize() {
  const height = viewport?.height ?? host.innerHeight
  const compact = height < 420
  const keyboard = height < host.innerHeight-1
  if (viewport?.scale>1.01 || (!compact && !keyboard)) return reset()
  const focus = document.activeElement
  const next = focus?.closest(surface) ?? panel
  if (!next || !visible(next)) return reset()
  const input = focus.matches(editable) && available(focus) ? focus
    : Array.from(next.querySelectorAll(editable)).find(available)
  if (!input) return reset()
  if (next!==panel || input!==field) {
    reset()
    panel = next
    field = input
    submit = action(input)
    submit?.setAttribute('data-tvrs-submit','')
    observer.observe(panel,{attributes:true,attributeFilter:['open','hidden','inert','aria-hidden']})
  }
  panel.style.setProperty('--tvrs-origin',(viewport?.offsetTop ?? 0)+'px')
  panel.style.setProperty('--tvrs-visible',height+'px')
  panel.dataset.tvrsKeyboard = compact ? 'compact' : 'open'
  panel.toggleAttribute('data-tvrs-short',height<300)
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(reveal)
}

const observer = new window.MutationObserver(resize)
// Ne pas recentrer au blur : entre pointerdown et click le doigt est déjà
// sur le bouton. Le retour à la hauteur normale rétablit le cadre initial.
document.addEventListener('focusin',event=>{
  if (event.target.matches(editable) && event.target.closest(surface)) resize()
})
document.addEventListener('close',event=>{ if (event.target===panel && !panel.open) reset() },true)
viewport?.addEventListener('resize',resize)
viewport?.addEventListener('scroll',resize)
host.addEventListener('resize',resize)
if (document.activeElement?.closest(surface)) resize()
