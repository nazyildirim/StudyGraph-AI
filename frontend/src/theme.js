// Açık / karanlık tema. Seçim tarayıcıda saklanır; seçim yoksa bilgisayarın ayarına uyulur.
const KEY = 'studygraph-tema'

export function initialTheme() {
  try {
    const saved = window.localStorage.getItem(KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // depolama kapalı
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  try {
    window.localStorage.setItem(KEY, theme)
  } catch {
    // depolama kapalı: seçim sadece bu oturumda geçerli
  }
}
