// PROFİL: ad soyad görüntüleme ve güncelleme (tüm roller)
import { useEffect, useState } from 'react'
import { getExamHistory, getLearningMap, getProfile, updateProfile } from '../api/api.js'
import Badges from '../components/Badges.jsx'

const roleLabels = { student: 'Öğrenci', instructor: 'Akademisyen', admin: 'Yönetici' }

export default function ProfilePage({ onUpdated, onShowTour, course }) {
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState({ firstName: '', lastName: '' })
  const [msg, setMsg] = useState(null)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState(null) // rozetler için (sadece öğrenci)

  useEffect(() => {
    getProfile()
      .then((p) => {
        setProfile(p)
        setForm({ firstName: p.firstName || '', lastName: p.lastName || '' })
      })
      .catch((err) => setMsg({ ok: false, text: err.message }))
  }, [])

  useEffect(() => {
    if (profile?.role !== 'student' || !course) return
    Promise.all([getLearningMap(course.id), getExamHistory(course.id)])
      .then(([map, history]) => setProgress({ map, history }))
      .catch(() => setProgress(null))
  }, [profile?.role, course])

  async function save(e) {
    e.preventDefault()
    setMsg(null)
    setSaving(true)
    try {
      const p = await updateProfile(form)
      setProfile(p)
      onUpdated(p)
      setMsg({ ok: true, text: 'Bilgilerin güncellendi.' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setSaving(false)
    }
  }

  if (!profile) return msg ? <p className="error">{msg.text}</p> : <p className="muted">Yükleniyor…</p>

  return (
    <div className="narrow">
      <h1>Profilim</h1>
      <form className="card" onSubmit={save}>
        <div className="row tight">
          <label className="grow">
            Ad
            <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </label>
          <label className="grow">
            Soyad
            <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </label>
        </div>
        <label>
          E-posta
          <input value={profile.email} disabled />
        </label>
        <label>
          Rol
          <input value={roleLabels[profile.role] || profile.role} disabled />
        </label>
        {msg && <p className={msg.ok ? 'success' : 'error'}>{msg.text}</p>}
        <button type="submit" className="btn primary" disabled={saving}>
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
        <p className="muted small">
          E-posta ve rol değiştirilemez. Rol değişikliği için sistem yöneticisine başvur.
        </p>
      </form>

      {profile.role === 'student' && progress && <Badges map={progress.map} history={progress.history} />}

      {profile.role === 'student' && onShowTour && (
        <div className="card">
          <h3>Uygulama rehberi</h3>
          <p className="muted small">İlk girişte gördüğün 3 adımlık tanıtımı tekrar açabilirsin.</p>
          <button type="button" className="btn" onClick={onShowTour}>
            Rehberi tekrar göster
          </button>
        </div>
      )}
    </div>
  )
}
