// Deux segments identiques défilent à vitesse constante. Le navigateur
// poursuit le mouvement pendant le décodage et la préparation de WebGL.
export function meter(panel) {
  const bar = panel.querySelector('.meter > i')
  const movement = bar.animate(
    [{transform:'translateX(-50%)'},{transform:'translateX(0)'}],
    {duration:1250,easing:'linear',iterations:Infinity}
  )
  return () => {
    movement.cancel()
    bar.style.backgroundColor = 'currentColor'
  }
}
