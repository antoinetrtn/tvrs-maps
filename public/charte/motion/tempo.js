/* global document */
// Temps normalisé de chaque geste. Le ressort revient exactement au repos à 1.
export const phase = (t,a,b) => Math.max(0, Math.min(1,(t-a)/(b-a)))
export const out = t => 1-(1-t)**3
export const smooth = t => t*t*(3-2*t)
export const spring = (t,k=1.6) => 1+(t-1)**2*((k+1)*t-1)

export function sheet(w,h) {
  const layer=document.createElement('canvas')
  layer.width=Math.round(w)
  layer.height=Math.round(h)
  return layer.getContext('2d')
}
