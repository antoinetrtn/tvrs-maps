// Exécuté avant le premier affichage pour éviter un éclair blanc.
(() => {
  const root = document.documentElement
  const key = 'tvrs-appearance'
  const shared = /(^|\.)tvrs\.fr$/.test(location.hostname)

  function readMode() {
    try {
      const mode = shared
        ? document.cookie.split('; ').find(item => item.startsWith(key + '='))?.split('=')[1]
        : localStorage.getItem(key)
      return mode === 'light' ? 'light' : 'dark'
    } catch { return 'dark' }
  }

  function apply(mode) {
    root.dataset.tvrsTheme = mode
    document.querySelectorAll('tvrs-mode button').forEach(button => {
      button.setAttribute('aria-pressed', String(mode === 'dark'))
    })
  }
  apply(readMode())

  customElements.define('tvrs-mode', class extends HTMLElement {
    connectedCallback() {
      const button = document.createElement('button')
      button.type = 'button'
      button.title = this.lang === 'en' ? 'Dark mode' : 'Mode sombre'
      button.setAttribute('aria-label', button.title)
      button.setAttribute('aria-pressed', String(root.dataset.tvrsTheme === 'dark'))
      button.onclick = () => {
        const mode = root.dataset.tvrsTheme === 'dark' ? 'light' : 'dark'
        apply(mode)
        try {
          if (shared) document.cookie = key + '=' + mode + '; Domain=tvrs.fr; Path=/; Max-Age=31536000; SameSite=Lax; Secure'
          else localStorage.setItem(key, mode)
        } catch { /* Le bouton reste actif sans stockage. */ }
      }
      this.replaceChildren(button)
    }
  })
  window.addEventListener('pageshow', event => {
    if (event.persisted) apply(readMode())
  })
})()
