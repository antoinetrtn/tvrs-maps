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

// Un seul mouvement de croissance, sans palier entre les perles et les
// lettres. Le rayon continue d’augmenter jusque dans les bords de la trame.
const drops=beads.map(([x,y],i)=>({x,y,start:x*.00074+(i*7%5)*.016}))

export function bobbly({ctx,image}) {
  return t=>{
    ctx.save()
    ctx.beginPath()
    for (const {x,y,start} of drops) {
      const age=t-start
      if (age<=0) continue
      const r=31*age+48*Math.max(0,t-.76)**2
      ctx.moveTo(x+r,y)
      ctx.arc(x,y,r,0,Math.PI*2)
    }
    ctx.clip()
    ctx.resetTransform()
    ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height)
    ctx.restore()
  }
}
