// Même progression sur l’accueil et sur Earth. Le dernier cran attend le rendu.
export function meter(panel) {
  const bar = panel.querySelector('.meter > i')
  bar.style.transform = 'scaleX(0)'
  return (progress, ready) => {
    bar.style.transform = 'scaleX(' + (ready ? 1 : Math.min(.96,progress)) + ')'
  }
}
