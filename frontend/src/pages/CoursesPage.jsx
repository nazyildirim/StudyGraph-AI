// DERSLER (öğrenci): kayıtlı dersler ve kaydolunabilecek dersler
// Canlı modda öğrenci derse kendisi kaydolur (POST /courses/{id}/enroll).
import { useEffect, useState } from 'react'
import { enrollCourse, features, getCourses } from '../api/api.js'

export default function CoursesPage({ onSelectCourse }) {
  const [courses, setCourses] = useState(null)
  const [busy, setBusy] = useState(null) // kaydolunan ders
  const [error, setError] = useState('')

  useEffect(() => {
    getCourses()
      .then(setCourses)
      .catch((err) => {
        setCourses([])
        setError(err.message)
      })
  }, [])

  async function enroll(c) {
    setBusy(c.id)
    setError('')
    try {
      await enrollCourse(c.id)
      onSelectCourse({ ...c, enrolled: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  if (!courses) return <p className="muted">Dersler yükleniyor…</p>

  const mine = courses.filter((c) => c.enrolled !== false)
  const others = courses.filter((c) => c.enrolled === false)

  const card = (c, enrolled) => (
    <div key={c.id} className={`card course ${c.active ? '' : 'disabled'}`}>
      <span className="tag">{c.code}</span>
      <h2>{c.name}</h2>
      {c.description && <p className="muted">{c.description}</p>}
      {enrolled ? (
        <button type="button" className="btn primary" disabled={!c.active} onClick={() => onSelectCourse(c)}>
          {c.active ? 'Derse git' : 'Hazırlanıyor'}
        </button>
      ) : (
        <button type="button" className="btn primary" disabled={!c.active || busy !== null} onClick={() => enroll(c)}>
          {busy === c.id ? 'Kaydediliyor…' : 'Derse kaydol'}
        </button>
      )}
    </div>
  )

  return (
    <div>
      <h1>Dersler</h1>
      {error && <p className="error">{error}</p>}

      <h2 className="section-title">Kayıtlı derslerim</h2>
      {mine.length ? (
        <div className="grid">{mine.map((c) => card(c, true))}</div>
      ) : (
        <div className="card empty">
          <p className="muted">Henüz bir derse kayıtlı değilsin. Aşağıdan dersini seçip kaydolabilirsin.</p>
        </div>
      )}

      {features.enroll && (
        <>
          <h2 className="section-title">Kaydolabileceğin dersler</h2>
          {others.length ? (
            <div className="grid">{others.map((c) => card(c, false))}</div>
          ) : (
            <p className="muted">Kaydolabileceğin başka ders yok.</p>
          )}
        </>
      )}
    </div>
  )
}
