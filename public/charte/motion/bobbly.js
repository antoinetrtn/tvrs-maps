import { phase, smooth, out, spring, sheet } from './tempo.js'

// Centres d’arrivée sur les pleins du T, du V, du R et du S.
// Rayon, temps de départ et dérive horizontale sont propres à chaque bulle.
const beads = [
  [15,48,13,.08,-6], [44,39,19,.025,-12], [71,44,16,0,9],
  [111,27,17,.10,5], [137,15,12,.16,-7], [58,82,17,.06,-8], [51,110,13,.15,9],
  [114,58,12,.15,6], [102,96,19,.05,12], [141,82,15,.11,-9], [173,23,16,.08,4],
  [145,111,12,.18,4], [178,85,18,.14,9], [196,58,14,.08,-10],
  [231,49,20,.18,5], [209,109,16,.22,-10],
  [249,100,12,.18,5], [285,104,19,.11,11], [280,73,14,.23,10],
  [269,38,19,.16,-11], [303,35,15,.22,6]
]

// Distance signée au bord de la silhouette. Deux passages sur une grille
// fixe, une fois pour les deux encres, indépendamment de la taille de l’écran.
const w=644, h=266
let silhouette
function distance(image) {
  const mask=sheet(w,h)
  mask.drawImage(image,0,0,w,h)
  const data=mask.getImageData(0,0,w,h).data
  const d=new Float32Array(w*h)
  for (let i=0;i<d.length;i++) {
    const a=data[4*i+3]
    d[i]=a>0 && a<255 ? Math.abs(.5-a/255) : 64
  }
  for (let i=w+1;i<d.length;i++) {
    d[i]=Math.min(d[i],d[i-1]+1,d[i-w]+1,d[i-w-1]+1.414,d[i-w+1]+1.414)
  }
  for (let i=d.length-w-2;i>=0;i--) {
    d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w+1]+1.414,d[i+w-1]+1.414)
  }
  for (let i=0;i<d.length;i++) d[i]*=data[i*4+3]>127 ? -.5 : .5
  // Lisser la grille en deux passes pour que l’entre-deux garde des bords ronds.
  const row=d.slice()
  for (let i=3;i<d.length-3;i++) {
    row[i]=(d[i-3]+2*d[i-2]+3*d[i-1]+4*d[i]+3*d[i+1]+2*d[i+2]+d[i+3])/16
  }
  for (let i=3*w;i<d.length-3*w;i++) {
    d[i]=(row[i-3*w]+2*row[i-2*w]+3*row[i-w]+4*row[i]+3*row[i+w]+2*row[i+2*w]+row[i+3*w])/16
  }
  return d
}

// Union arrondie des disques. Le col entre deux bulles naît juste avant
// le contact. Ne parcourir que le voisinage immédiat de chaque disque.
function bubble(field,cx,cy,r,k) {
  const x0=Math.max(0,Math.floor(2*(cx-r-16))), x1=Math.min(w,2*(cx+r+16))
  const y0=Math.max(0,Math.floor(2*(cy-r-16))), y1=Math.min(h,2*(cy+r+16))
  for (let y=y0;y<y1;y++) {
    const dy=(y*.5-cy)**2
    for (let x=x0,i=y*w+x0;x<x1;x++,i++) {
      const d=Math.sqrt((x*.5-cx)**2+dy)-r
      const neck=Math.max(0,k-Math.abs(d-field[i]))
      field[i]=Math.min(d,field[i])-neck*neck/(4*k)
    }
  }
}

export function bobbly({ctx,image,screen,flat,ink,mark}) {
  if (!silhouette) silhouette=distance(screen ? flat : image)
  const layer=sheet(w,h), field=new Float32Array(w*h)
  const frame=layer.createImageData(w,h), pixels=frame.data
  const mix=new Float32Array(w)
  // Seul le débord des bulles demande un échantillon de trame hors des lettres.
  let texture
  if (screen) {
    const dots=sheet(72,72)
    dots.drawImage(image,405,490,72,72,0,0,72,72)
    texture=sheet(ctx.canvas.width,ctx.canvas.height)
    texture.save()
    texture.scale(ctx.canvas.width/2100,ctx.canvas.height/1380)
    texture.fillStyle=texture.createPattern(dots.canvas,'repeat')
    texture.fillRect(0,0,2100,1380)
    // Hors des lettres, prolonger le grain dans les bulles. À l'intérieur,
    // chaque point provient du tirage T13, à sa position finale.
    const height=1968*133/322
    texture.globalCompositeOperation='destination-out'
    texture.drawImage(flat,66,(1380-height)/2,1968,height)
    texture.restore()
    texture.drawImage(image,0,0,texture.canvas.width,texture.canvas.height)
  }
  return t=>{
    if (t>=.85) return ink()
    field.fill(16)
    const join=smooth(phase(t,.24,.63))
    const lights=[]
    for (const [x,y,size,delay,drift] of beads) {
      const u=phase(t,delay,delay+.31)
      if (!u) continue
      const rise=1-spring(phase(t,delay,delay+.46),1.2)
      const r=size*spring(u,2)*(.91+.08*join)
      const cx=Math.max(r+1,Math.min(321-r,x+drift*rise))
      const cy=Math.max(r+1,Math.min(132-r,y+(y>88?14:38)*rise))
      bubble(field,cx,cy,r,2+6*join)
      if (t<.53 && r>5) lights.push([cx,cy,r])
      if (size>16 && u<1) {
        const gap=(1-out(u))*19
        bubble(field,cx-drift*.9,cy-gap-8,3.8*Math.sin(u*Math.PI),3)
      }
    }
    // De plus petites perles ferment les intervalles le long de la plume.
    if (join>0) {
      for (const [x,y] of [[85,40],[63,62],[98,77],[124,98],[156,55],[170,91],
        [206,40],[232,69],[211,86],[194,100],[263,111],[294,86],[266,55],[288,23]]) {
        bubble(field,x,y,10*join,6)
      }
    }
    // À la fusion, chaque groupe prend la courbure exacte de sa lettre.
    for (let x=0;x<w;x++) mix[x]=smooth(phase(t-.087*x/w,.32,.753))
    for (let y=0,i=0;y<h;y++) {
      for (let x=0;x<w;x++,i++) {
        const d=field[i]+(silhouette[i]-field[i])*mix[x]
        pixels[i*4+3]=255*(.5-2*d)
      }
    }
    layer.putImageData(frame,0,0)
    const bounce=Math.sin(phase(t,.54,.93)*Math.PI*2)*(1-phase(t,.54,.93))
    ctx.save()
    ctx.translate(161,96)
    ctx.scale(1+.028*bounce,1-.054*bounce)
    ctx.translate(-161,-96)
    ctx.drawImage(layer.canvas,0,0,322,133)
    ctx.globalCompositeOperation='destination-out'
    ctx.globalAlpha=1-smooth(phase(t,.28,.53))
    for (const [x,y,r] of lights) {
      ctx.lineWidth=.145*r
      ctx.beginPath()
      ctx.arc(x,y,.62*r,3.48,4.36)
      ctx.stroke()
    }
    ctx.restore()
    // Les bulles dessinent un masque. L’encre ne rebondit pas avec le
    // contour. Les points gardent les coordonnées exactes du tirage.
    ctx.save()
    ctx.globalCompositeOperation='source-in'
    if (screen) {
      ctx.save()
      ctx.resetTransform()
      ctx.drawImage(texture.canvas,0,0)
      ctx.restore()
    } else if (mark) ink()
    else {
      ctx.fillStyle='#000'
      ctx.fillRect(-10,-10,342,153)
    }
    // Raccorder le champ de distance et le tirage avant la dernière pose,
    // sans épaissir les contours semi-transparents.
    const joinInk=smooth(phase(t,.48,.85))
    if (joinInk) {
      ctx.globalAlpha=joinInk
      ctx.globalCompositeOperation='destination-out'
      ctx.fillRect(-20,-48,362,229)
      ctx.globalCompositeOperation='lighter'
      ink()
    }
    ctx.restore()
  }
}
