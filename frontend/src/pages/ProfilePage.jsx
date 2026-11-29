// PROFİL: ad soyad görüntüleme ve güncelleme (tüm roller)
import { useEffect, useState } from 'react'
import { getProfile, updateProfile } from '../api/api.js'

const roleLabels = { student: 'Öğrenci', instructor: 'Akademisyen', admin: 'Yönetici' }

export default function ProfilePage({ onUpdated }) {
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState({ firstName: '', lastName: '' })
  const [msg, setMsg] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getProfile()
      .then((p) => {
        setProfile(p)
        setForm({ firstName: p.firstName || '', lastName: p.lastName || '' })
      })
      .catch((err) => setMsg({ ok: false, text: err.message }))
  }, [])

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
    </div>
  )
}
