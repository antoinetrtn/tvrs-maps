// Ce contrôle est partagé avec Maison et Maps, sans dépendance de compilation.
import { glob, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const angles = ['left top', 'right top', 'left bottom', 'right bottom']

function quatreAngles(valeur) {
  // Deux traits par angle, même si les calques sont permutés ou le motif renommé.
  const positions = valeur.toLowerCase()
    .replace(/\b(top|bottom)\s+(left|right)\b/g, '$2 $1')
    .replace(/\s+/g, ' ')
    .replace(/(?<![\w.%])(0%?|100%) (0%?|100%)(?![\w.%])/g, (_,x,y) =>
      (x==='100%' ? 'right' : 'left')+' '+(y==='100%' ? 'bottom' : 'top'))
  return angles.every(angle => positions.split(angle).length >= 3)
}

export function coinsDecoratifs(source) {
  if (/\btvrs-proof\b/.test(source)) return true
  let marques = 0
  for (const [,classes] of source.matchAll(/\bclass(?:Name)?\s*=\s*["']([^"']*)["']/gi)) {
    if (/\b(?:corner|coin)\b/i.test(classes) && ++marques === 4) return true
  }
  for (const [,valeur] of source.matchAll(/\bbackground(?:-position)?\s*:\s*([^;{}]+)/gi)) {
    if (quatreAngles(valeur)) return true
  }
  return false
}

export async function verifierCoins(cwd, exclude = []) {
  const fichiers = glob('**/*.{css,html,js,jsx,ts,tsx}', {
    cwd, exclude:['**/node_modules/**','**/vendor/**','**/*.test.*','**/*.spec.*',...exclude]
  })
  for await (const fichier of fichiers) {
    const chemin = join(cwd,fichier)
    if (coinsDecoratifs(await readFile(chemin,'utf8'))) {
      throw Error(chemin + ' · Retirer les quatre coins décoratifs de l’interface TVRS.')
    }
  }
}

if (import.meta.main) {
  if (process.argv[2] === 'tvrs-home') await verifierCoins('dist')
  else await verifierCoins('.', ['dist/**','tests/**','scripts/**','rapport/**'])
}
