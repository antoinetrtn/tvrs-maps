/* global Path2D */
import { phase, smooth, out, spring } from './tempo.js'

// Sans fleur · le V et le R servent de charnière. Les deux grandes
// capitales se déplient comme les ailes d’un éventail, puis la flèche part.
export function fan({ctx,ink}) {
  const cuts=[
    ['M206 145 Q252 148 267 183 V147 L291 125 H387 L333 338 H289Z',308,318, .63,0],
    ['M387 125 H513 L538 190 550 228 531 234 V356 L334 334 Z',394,322,-.63,.045],
    ['M40 1 H257 L267 147 V183 Q252 148 206 145 L286 344 99 458 97 387 147 263 149 148 41 180Z',253,321, .89,.085],
    ['M511 110 L645 0 699 185 615 195 726 391 622 435 531 356 531 231 563 228 538 189Z',542,344,-.87,.13],
    ['M2 194 H94 L146 258 94 362 H2Z',77,289,0,.39]
  ].map(([d,...rest])=>[new Path2D(d),...rest])
  return t=>{
    if (t>=.9) return ink()
    for (const [cut,x,y,angle,delay] of cuts) {
      const u=phase(t,delay,delay+(angle ? .71 : .48))
      if (!u) continue
      const fold=1-spring(u,1.04)
      ctx.save()
      ctx.translate(x+(!angle?-128*fold:0),y)
      ctx.rotate(angle*fold)
      if (angle) ctx.scale(1-.84*fold,1-.72*fold)
      ctx.translate(-x,-y)
      ctx.clip(cut)
      ink()
      ctx.restore()
    }
  }
}

// Cercle · les deux branches tournent à contre-sens autour du même axe.
export function circle({ctx,ink}) {
  const left=new Path2D('M-3 -3 H99 L83 37 V75 L127 110 139 164 138 194 117 207 89 202 86 184 49 197 H-3Z')
  const right=new Path2D()
  right.rect(-4,-4,236,237)
  right.addPath(left)
  const arcs=[left,right]
  return t=>{
    arcs.forEach((arc,i)=>{
      const u=phase(t,.065*i,.85+.065*i)
      if (!u) return
      const remaining=1-spring(u,.6)
      const scale=1-(i ? .57 : .83)*(1-out(phase(u,0,.86)))
      ctx.save()
      ctx.translate(114,114)
      ctx.rotate((i?1:-1)*3.95*remaining)
      ctx.scale(scale,scale)
      ctx.translate(-114,-114)
      ctx.clip(arc,'evenodd')
      ink()
      ctx.restore()
    })
  }
}

// Arcades · quatre portiques se lèvent, les lettres tombent dans les baies.
// La flèche de retour soulève chaque lettre sur son passage.
export function arcades({ctx,ink}) {
  const bays=Array.from({length:4},(_,i)=>{
    const x=18+80*i
    const vault=new Path2D()
    vault.rect(i?x:6,0,i===0 || i===3 ? 92.4 : 80.4,159.5)
    const opening=new Path2D()
    opening.rect(x+11,54,58,105)
    vault.addPath(opening)
    const letter=i ? new Path2D() : new Path2D('M31 56 V146 H46 L55 161 H85 V56 Z')
    if (i) letter.rect(x+13,56,54,105)
    return {x,vault,letter}
  })
  const tip=new Path2D('M4 180 L37 147 52 162 44 169 H60 V191 H44 L52 198 37 213Z')
  const elbow=new Path2D('M310 168 H327 V154 H350 V195 H310Z')
  return t=>{
    const run=phase(t,.51,.91)
    const shift=256*(1-smooth(run))
    const lift=x=>15*(1-smooth(phase(Math.abs(x-37-shift),18,68)))*(1-smooth(phase(t,.84,.93)))
    for (const [i,{x,vault,letter}] of bays.entries()) {
      const u=phase(t-i*.073,0,.37)
      if (!u) continue
      ctx.save()
      ctx.beginPath()
      ctx.rect(0,0,353,159.5)
      ctx.clip()
      // La pointe passe sous les trois piliers intermédiaires.
      for (const pillar of [98,178,258]) {
        const notch=new Path2D()
        notch.rect(0,0,353,163)
        notch.rect(pillar-11,159.5-lift(pillar),22,20)
        ctx.clip(notch,'evenodd')
      }
      ctx.translate(0,159)
      ctx.scale(1,spring(u,.74))
      ctx.translate(0,-159)
      ctx.clip(vault,'evenodd')
      ctx.beginPath()
      ctx.rect(0,0,353,153)
      ctx.rect(0,152,24,8)
      ctx.rect(34,152,318,7)
      ctx.clip()
      ink()
      ctx.restore()
      const v=phase(t-i*.073,.125,.51)
      if (!v) continue
      ctx.save()
      ctx.beginPath()
      ctx.rect(x+12,49,56,110)
      ctx.clip()
      ctx.translate(x+40,106-72*(1-spring(v,1.08))-lift(x+40))
      ctx.scale(1,.3+.7*out(v))
      ctx.translate(-x-40,-106)
      ctx.clip(letter)
      ink()
      ctx.restore()
    }
    const turn=phase(t,.43,.55)
    if (!turn) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(350-40*turn,158,40,38)
    ctx.clip()
    ctx.clip(elbow)
    ink()
    ctx.restore()
    if (!run) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(52+shift,169,264-shift,22)
    ctx.clip()
    ink()
    ctx.restore()
    ctx.save()
    ctx.translate(shift,0)
    ctx.clip(tip)
    ink()
    ctx.restore()
  }
}
