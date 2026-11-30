// GİRİŞ EKRANI
// 1) Giriş türü seçilir: Öğrenci, Akademisyen ya da Yönetici girişi.
// 2) Seçilen girişin formu açılır.
// Demo modunda: herhangi bir e-posta/şifre kabul edilir, rol seçilen girişten gelir.
// Canlı modda: rol hesapta kayıtlıdır; hesap seçilen girişe ait değilse giriş yapılmaz
// ve doğru giriş türü önerilir. Kayıt sadece öğrenci girişinde vardır.
import { useState } from 'react'
import { features, login, logout, register } from '../api/api.js'

// Basit çizgi simgeler (kendi çizimimiz)
const icons = {
  student: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </svg>
  ),
  instructor: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="13" height="9" rx="1.5" />
      <path d="M6 8h7M6 10.5h4" />
      <circle cx="18.5" cy="12" r="2.2" />
      <path d="M14.5 20c.4-2.4 2-3.8 4-3.8s3.2 1 3.5 3.8" />
    </svg>
  ),
  admin: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l7 3v5c0 4.4-2.9 8.3-7 9.5C7.9 19.3 5 15.4 5 11V6l7-3z" />
      <path d="M9 11.5l2 2 4-4" />
    </svg>
  ),
}

const entries = [
  { id: 'student', label: 'Öğrenci Girişi', text: 'Sınavlar, öğrenme haritası, ders notları ve asistan' },
  { id: 'instructor', label: 'Akademisyen Girişi', text: 'Dersler, kazanımlar, soru bankası ve ders notları' },
  { id: 'admin', label: 'Yönetici Girişi', text: 'Kullanıcılar ve rol yönetimi' },
]
const labelOf = Object.fromEntries(entries.map((e) => [e.id, e.label]))
const roleNames = { student: 'öğrenci', instructor: 'akademisyen', admin: 'yönetici' }

export default function LoginPage({ onLogin, notice }) {
  const [entry, setEntry] = useState(null) // seçilen giriş türü; null → seçim listesi
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [error, setError] = useState('')
  const [wrongEntry, setWrongEntry] = useState(null) // hesabın asıl giriş türü (yanlış girişte)
  const [loading, setLoading] = useState(false)
  const [forgot, setForgot] = useState(false) // "Şifremi unuttum" bilgisi açık mı

  function choose(id) {
    setEntry(id)
    setMode('login')
    setError('')
    setWrongEntry(null)
    setForgot(false)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setWrongEntry(null)
    setLoading(true)
    try {
      const user =
        mode === 'register'
          ? await register({ email, password, firstName, lastName })
          : await login(email, password, entry)
      // Canlı modda rol hesapta kayıtlı: yanlış girişten girilmesine izin verilmez
      if (user.role !== entry) {
        await logout()
        setWrongEntry(user.role)
        throw new Error(
          `Bu bir ${roleNames[user.role] || user.role} hesabı. Lütfen "${labelOf[user.role] || 'doğru giriş'}" bölümünden giriş yap.`,
        )
      }
      onLogin(user)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const current = entries.find((x) => x.id === entry)

  return (
    <div className="login-page">
      <div className="login-card card">
        <div className="brand big">
          <span className="logo" aria-hidden="true" /> StudyGraph AI
        </div>
        <p className="muted">Eksik kazanımlarını bul, ön koşullarıyla birlikte doğru sırayla çalış.</p>

        {notice && <p className="note">{notice}</p>}

        {!current ? (
          // ---------- 1) Giriş türü seçimi ----------
          <nav className="entry-list" aria-label="Giriş türü">
            <div className="entry-title">
              <span>Giriş türünü seç</span>
            </div>
            {entries.map((x) => (
              <button key={x.id} type="button" className="entry" onClick={() => choose(x.id)}>
                <span className="entry-icon">{icons[x.id]}</span>
                <span className="entry-body">
                  <b>{x.label}</b>
                  <span className="muted small">{x.text}</span>
                </span>
                <span className="entry-arrow" aria-hidden="true">
                  ›
                </span>
              </button>
            ))}
            {features.mode === 'demo' && (
              <p className="hint">Demo modu: her girişte herhangi bir e-posta ve şifre kabul edilir.</p>
            )}
          </nav>
        ) : (
          // ---------- 2) Seçilen girişin formu ----------
          <form onSubmit={handleSubmit}>
            <div className="entry-head">
              <button type="button" className="linklike small" onClick={() => setEntry(null)}>
                ← Giriş türleri
              </button>
              <h2>
                <span className="entry-icon small">{icons[current.id]}</span>
                {mode === 'register' ? 'Öğrenci Kaydı' : current.label}
              </h2>
            </div>

            {mode === 'register' && (
              <div className="row tight">
                <label className="grow">
                  Ad
                  <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
                </label>
                <label className="grow">
                  Soyad
                  <input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" />
                </label>
              </div>
            )}

            <label>
              E-posta
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@universite.edu.tr"
                autoComplete="email"
                autoFocus
              />
            </label>
            <label>
              Şifre
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
            </label>

            {mode === 'login' && (
              <div className="forgot">
                <button type="button" className="linklike small" onClick={() => setForgot(!forgot)}>
                  Şifremi unuttum
                </button>
                {forgot && (
                  <p className="note small">
                    {features.mode === 'demo'
                      ? 'Demo modunda şifre kontrol edilmez; herhangi bir şifreyle giriş yapabilirsin.'
                      : 'Şifreni sıfırlamak için sistem yöneticisine başvur. Yönetici hesabını kontrol edip sana yardımcı olacak.'}
                  </p>
                )}
              </div>
            )}

            {error && (
              <div className="error" role="alert">
                {error}
                {wrongEntry && labelOf[wrongEntry] && (
                  <div>
                    <button type="button" className="btn small" onClick={() => choose(wrongEntry)}>
                      {labelOf[wrongEntry]}'ne geç
                    </button>
                  </div>
                )}
              </div>
            )}

            <button type="submit" className="btn primary full" disabled={loading}>
              {loading ? 'Bekleniyor…' : mode === 'register' ? 'Kayıt ol' : 'Giriş yap'}
            </button>

            {entry === 'student' && features.register && (
              <p className="hint">
                {mode === 'login' ? 'Hesabın yok mu? ' : 'Zaten hesabın var mı? '}
                <button
                  type="button"
                  className="linklike"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login')
                    setError('')
                  }}
                >
                  {mode === 'login' ? 'Öğrenci olarak kayıt ol' : 'Giriş yap'}
                </button>
              </p>
            )}
            {entry === 'instructor' && features.mode !== 'demo' && (
              <p className="hint">Akademisyen hesabın yoksa sistem yöneticisine başvur; hesabını o açar.</p>
            )}
            {entry === 'admin' && features.mode !== 'demo' && (
              <p className="hint">Yönetici hesapları sistem kurulurken oluşturulur.</p>
            )}
            {features.mode === 'demo' && (
              <p className="hint">Demo modu: herhangi bir e-posta ve şifre ile giriş yapabilirsin.</p>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
