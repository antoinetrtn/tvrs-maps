// Sans dépendance pour que le même contrôle s’exécute dans les dépôts satellites.
import {glob, readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const localState = /\b(?:data-(?:clavier|tvrs-(?:keyboard|short|submit))|dataset\.(?:clavier|tvrs(?:Keyboard|Short|Submit)))\b/
const component = /\btvrs-(?:panel|dialog|form|fields|confirm|form-error|form-box)\b|\b(?:showModal|Dialog)\b|<dialog\b/
const geometry = /(?:^|;)\s*(?:inset|top|bottom|position|transform|translate|padding|max-height)(?:-[a-z-]+)?\s*:/

const mapBadge = /\.(?:learn-pin|globe-target|maps-demo|upgrade-pill)\b/
const skin = /(?:^|;)\s*(?:background(?:-color|-image)?|border-radius|backdrop-filter|font(?:-size|-family)?|padding)\s*:/

export function divergence(source,css=false,path='') {
  if (localState.test(source)) return 'état du clavier réservé à charte/saisie.js'
  if (!css && /\bvisualViewport\b/.test(source) && component.test(source)) return 'géométrie du dialogue réservée à charte/saisie.js'
  if (!css) return
  const blocks = source.replace(/\/\*[\s\S]*?\*\//g,'').split(/[{}]/)
  for (let i=1;i<blocks.length;i++) {
    const selector = blocks[i-1]
    const body = blocks[i]
    if (path.startsWith('src/') && path !== 'src/maps/play/glass.css' &&
      mapBadge.test(selector) && !selector.includes('::') && skin.test(body)) {
      return 'apparence des étiquettes de Maps réservée à la pastille commune dans glass.css'
    }
    const redefines = selector.split(',').some(part=>/\.tvrs-(?:form|form-box|fields|confirm|form-error)\b/.test(part)
      || /^\s*(?:dialog)?\.tvrs-(?:dialog|panel-head)\s*$/.test(part))
    if (redefines && geometry.test(body)) return 'géométrie commune à modifier dans charte/tvrs.css'
  }
}

async function check(project) {
  const pattern = {'tvrs.fr':'**','tvrs-home':'dist/**','tvrs-maps':'src/**'}[project]
  if (!pattern) throw new Error('Projet TVRS inconnu')
  const exclude=['**/node_modules/**','**/charte/**','**/outils/**','**/tests/**','**/*.test.*','applications/*/dist/**']
  if (project==='tvrs.fr') exclude.push('dist/**')
  for await (const path of glob(pattern+'/*.{js,jsx,html,css}',{exclude})) {
    const message = divergence(await readFile(path,'utf8'),path.endsWith('.css'),path)
    if (message) {
      console.error(path+' · '+message)
      process.exitCode = 1
    }
  }
}

if (import.meta.url===pathToFileURL(process.argv[1]).href) await check(process.argv[2])
