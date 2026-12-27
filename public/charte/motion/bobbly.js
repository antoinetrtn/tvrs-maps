import { phase, smooth, out } from './tempo.js'

// Les bulles ouvrent des fenêtres sur le tirage, en suivant le geste
// de la plume. L’encre et les points de trame restent immobiles.
const beads = [
  [15,48], [39,35], [62,41], [87,36], [111,25], [137,15],
  [68,63], [58,86], [51,110],
  [115,56], [99,73], [100,98], [126,93], [148,69], [165,43], [178,17],
  [144,112], [162,89], [182,68], [199,44], [216,26], [235,38],
  [232,64], [213,79], [192,88], [208,108], [222,118],
  [247,96], [263,110], [287,108], [296,93], [283,72], [270,51],
  [271,28], [291,20], [306,35], [308,54]
]

export function bobbly({ctx,image}) {
  return t=>{
    ctx.save()
    if (t<.8) {
      ctx.beginPath()
      for (const [i,[x,y]] of beads.entries()) {
        const delay=x*.00082+(i*7%5)*.021
        const rise=out(phase(t,delay,delay+.31))
        if (!rise) continue
        const cy=y+12*(1-rise)
        const r=(7+i%5)*rise+44*smooth(phase(t,.39+delay*.52,.79))
        ctx.moveTo(x+r,cy)
        ctx.arc(x,cy,r,0,Math.PI*2)
      }
      ctx.clip()
    }
    ctx.resetTransform()
    ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height)
    ctx.restore()
  }
}
