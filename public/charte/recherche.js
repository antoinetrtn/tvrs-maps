// Même traitement que normalizeString dans Maps, étendu aux ligatures et aux références.
export function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
    .replaceAll('œ','oe').replace(/[^a-z0-9]+/g,' ').trim()
}

// Une faute de frappe, y compris deux lettres inversées, sur les mots longs.
function near(a,b) {
  if (a.length<4 || Math.abs(a.length-b.length)>1) return false
  let i=0
  while (i<a.length && a[i]===b[i]) i++
  if (a.length!==b.length) return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length))
  return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2))
}

export function search(entries,query) {
  const value = normalize(query)
  if (!value) return entries
  const terms = value.split(' ')
  const hits = []
  for (const entry of entries) {
    let score = entry.name===value ? 100 : 0
    for (const term of terms) {
      if (entry.name.startsWith(term)) score+=8
      else if (entry.name.includes(term)) score+=6
      else if (entry.keys.includes(term)) score+=4
      else if (entry.words.some(word=>near(term,word))) score++
      else { score=0; break }
    }
    if (score) hits.push({entry,score})
  }
  return hits.sort((a,b)=>b.score-a.score).map(hit=>hit.entry)
}
