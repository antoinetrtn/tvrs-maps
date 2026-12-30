// Ce contrôle est aussi exécuté par les hooks et la CI de Maison et de Maps.
// Le fichier de référence est produit par tvrs.fr, jamais à partir de la copie.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const empreinte = data => createHash('sha256').update(data).digest('hex')

export async function verifier({fichiers,entrees},lire) {
  const erreurs = []
  for (const [path,hash] of Object.entries(fichiers)) {
    const data = await lire(path)
    if (!data || empreinte(data)!==hash) erreurs.push(path)
  }
  for (const [path,marques] of Object.entries(entrees)) {
    const texte = (await lire(path))?.toString()
    for (const marque of marques) if (!texte?.includes(marque)) erreurs.push(path+' → '+marque)
  }
  return erreurs
}

export function lireDepuis(dir) {
  return path=>readFile(join(dir,path)).catch(error=>{
    if (error.code!=='ENOENT') throw error
  })
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const inventaire = JSON.parse(await readFile(new URL('film.json',import.meta.url),'utf8'))
  const erreurs = await verifier(inventaire,lireDepuis(process.cwd()))
  if (erreurs.length) throw Error('Film TVRS différent. Synchroniser depuis tvrs.fr avec outils/maison.mjs --sync.\n'+erreurs.join('\n'))
}
