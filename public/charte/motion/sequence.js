/* global Image */
import { drawing, marks } from '../traces.js'

// Les introductions partagent les mêmes tracés et la cadence de l’accueil.
// La signature de chaque expérience termine sa propre séquence.
export function sequence(canvas, sources) {
  const queue = Object.entries(sources).map(([id,src]) => {
    const image = new Image()
    image.src = src
    return {image,id}
  })
  let paint, last
  function draw(time) {
    const index = Math.min(queue.length-1,Math.floor(time/410))
    const {id,image} = queue[index]
    if (last !== id && image.naturalWidth) {
      const recipe = marks[id]
      canvas.width = Math.round(recipe.width*2)
      canvas.height = recipe.height*2
      paint = drawing(canvas,image,id,recipe)
      last = id
    }
    if (last===id) paint?.(Math.min(1,.08+(time-index*410)/360))
    return last
  }
  return {draw,images:queue.map(item=>item.image)}
}
