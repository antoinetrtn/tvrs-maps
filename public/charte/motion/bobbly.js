import { phase } from './tempo.js'

const beads = [
  [15,48], [39,35], [62,41], [87,36], [111,25], [137,15],
  [68,63], [58,86], [51,110],
  [115,56], [99,73], [100,98], [126,93], [148,69], [165,43], [178,17],
  [144,112], [162,89], [182,68], [199,44], [216,26], [235,38],
  [232,64], [213,79], [192,88], [208,108], [222,118],
  [247,96], [263,110], [287,108], [296,93], [283,72], [270,51],
  [271,28], [291,20], [306,35], [308,54]
]

// Un peu d’air entre les gouttes avant que les lettres se soudent.
// Prélever la matière dans le plein du R, au même pas de trame que le mot.
const drops=beads.map(([x,y],i)=>({
  x,y,start:x*.00074+(i*7%5)*.016,
  sway: Math.sin(i*2.7)*12, rise: 14+12*Math.cos(i*3.5),
  size: 6+(i*7%6)
}))

export function bobbly({ctx,image,screen}) {
  const scale=screen ? 656/322 : 1
  const w=screen ? 700/scale : 322, h=screen ? 460/scale : 133
  const sx=(image.naturalWidth||image.width)/w, sy=(image.naturalHeight||image.height)/h
  const stamp=({x,y,rx,ry})=>{
    ctx.moveTo(x+rx,y)
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  }
  return t=>{
    const foam=[]
    ctx.save()
    ctx.beginPath()
    for (const drop of drops) {
      const age=t-drop.start
      if (age<=0) continue
      const u=phase(age,0,.49)
      const drift=(1-u)**2
      const x=drop.x+drop.sway*drift*Math.cos(u*6)
      const y=drop.y+Math.min(126-drop.y,drop.rise)*drift*Math.cos(u*5)
      const stretch=1-.27*Math.cos(u*10)*drift
      const r=31*age+48*Math.max(0,t-.76)**2
      stamp({x,y,rx:r*stretch,ry:r/stretch})
      if (u===1) continue
      const radius=drop.size*Math.sin(Math.PI*u)**.82
      foam.push({x,y,rx:radius*stretch,ry:radius/stretch})
    }
    ctx.clip()
    ctx.resetTransform()
    ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height)
    ctx.restore()
    // Les reflets sont découpés dans l’encre, donc transparents sur les
    // deux papiers. Les bulles disparaissent à l’intérieur des pleins.
    for(const bead of foam){
      const {x,y,rx,ry}=bead
      ctx.save()
      ctx.beginPath()
      stamp(bead)
      ctx.clip()
      ctx.drawImage(image,(180+(w-322)/2-rx)*sx,(83+(h-133)/2-ry)*sy,
        rx*2*sx,ry*2*sy,x-rx,y-ry,rx*2,ry*2)
      ctx.globalCompositeOperation='destination-out'
      ctx.beginPath()
      ctx.ellipse(x,y,rx*.68,ry*.68,0,3.54,4.38)
      ctx.lineWidth=rx*.19
      ctx.stroke()
      ctx.restore()
    }
  }
}
