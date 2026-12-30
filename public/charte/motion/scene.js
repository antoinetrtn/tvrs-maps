/* global matchMedia, MutationObserver, document */
import { introduction } from './intro.js'

// Le film peut finir avant la scène. Seul le filet continue de défiler
// jusqu’au premier rendu ou au repli de l’application.
export function chargerScene(panel) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (!panel || panel.dataset.ready !== 'false' || reduced.matches) return
  const reel = introduction(panel)
  panel.tvrsExit = reel.revealed
  reduced.addEventListener('change',reel.dispose,{once:true})
  const observer = new MutationObserver(()=>{
    if (panel.dataset.ready!=='true') return
    observer.disconnect()
    void reel.exit().then(()=>reduced.removeEventListener('change',reel.dispose))
  })
  observer.observe(panel,{attributes:true,attributeFilter:['data-ready']})
  return reel.finished
}

// Les applications compilées peuvent charger ce module statique avant leur moteur.
const scene = document.querySelector('[data-tvrs-scene]')
if (scene) scene.introduction = chargerScene(scene)
