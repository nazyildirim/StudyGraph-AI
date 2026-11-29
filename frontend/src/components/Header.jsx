// Üst menü: kullanıcı rolüne göre farklı bağlantılar gösterir
import { features } from '../api/api.js'

export default function Header({ user, page, go, onLogout, theme, onToggleTheme }) {
  const studentLinks = [
    { id: 'home', label: 'Ana Sayfa' },
    { id: 'map', label: 'Öğrenme Haritam' },
    { id: 'study', label: 'Çalış & Asistan' },
    { id: 'notes', label: 'Ders Notları' },
    { id: 'results', label: 'Sonuçlarım' },
    { id: 'mistakes', label: 'Yanlışlarım' },
    { id: 'courses', label: 'Dersler' },
  ]
  const linksByRole = {
    student: studentLinks,
    instructor: [{ id: 'instructor', label: 'Akademisyen Paneli' }],
    admin: [{ id: 'admin', label: 'Kullanıcı Yönetimi' }],
  }
  const links = linksByRole[user.role] || studentLinks

  return (
    <header className="topbar">
      <button type="button" className="brand" onClick={() => go(links[0].id)} aria-label="StudyGraph AI, ana sayfa">
        <span className="logo" aria-hidden="true" /> StudyGraph AI
      </button>
      <nav aria-label="Ana menü">
        {links.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`navlink ${page === l.id ? 'active' : ''}`}
            aria-current={page === l.id ? 'page' : undefined}
            onClick={() => go(l.id)}
          >
            {l.label}
          </button>
        ))}
      </nav>
      <div className="user">
        {features.mode === 'demo' && (
          <span className="tag mode-demo" title="Örnek veriyle çalışıyor. Canlı backend için: npm run dev:canli">
            Demo
          </span>
        )}
        <button
          type="button"
          className="btn ghost small theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Karanlık temaya geç'}
          title={theme === 'dark' ? 'Açık tema' : 'Karanlık tema'}
        >
          <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
        </button>
        <button
          type="button"
          className={`navlink user-link ${page === 'profile' ? 'active' : ''}`}
          onClick={() => go('profile')}
          title="Profilim"
        >
          {user.name}
        </button>
        <button type="button" className="btn ghost small" onClick={onLogout}>
          Çıkış
        </button>
      </div>
    </header>
  )
}
