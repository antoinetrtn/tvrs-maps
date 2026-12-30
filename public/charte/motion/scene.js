/* global matchMedia, MutationObserver, document */
import { introduction } from './intro.js'

// Le film peut finir avant la scène. Garder la signature immobile et le dernier
// cran du filet en réserve jusqu’au premier rendu ou au repli de l’application.
export function chargerScene(panel) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (!panel || panel.dataset.ready !== 'false' || reduced.matches) return
  const reel = introduction(panel)
  reduced.addEventListener('change',reel.stop,{once:true})
  const observer = new MutationObserver(()=>{
    if (panel.dataset.ready!=='true') return
    observer.disconnect()
    reel.stop()
    reel.complete()
  })
  observer.observe(panel,{attributes:true,attributeFilter:['data-ready']})
  return reel.finished.finally(()=>reduced.removeEventListener('change',reel.stop))
}

// Les applications compilées peuvent charger ce module statique avant leur moteur.
const scene = document.querySelector('[data-tvrs-scene]')
if (scene) scene.introduction = chargerScene(scene)
