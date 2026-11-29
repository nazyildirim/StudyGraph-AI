// ÖĞRENCİ: DERS NOTLARI
// Akademisyenin yüklediği notların listesi. Not içeriğini indirme servisi
// backend'de olmadığı için öğrenci notu asistana sorarak çalışır.
import { useEffect, useState } from 'react'
import { features, getMaterials, getOutcomes } from '../api/api.js'

export default function NotesPage({ course, onAsk, initialTopic = '' }) {
  const [materials, setMaterials] = useState(null)
  const [outcomes, setOutcomes] = useState([])
  const [filter, setFilter] = useState(initialTopic) // haritadan gelindiyse o konu seçili gelir
  const [error, setError] = useState('')

  useEffect(() => {
    setError('')
    getOutcomes(course.id).then(setOutcomes).catch(() => setOutcomes([]))
    getMaterials(course.id)
      .then((list) => setMaterials(list.filter((m) => !m.status || m.status === 'processed')))
      .catch((err) => {
        setMaterials([])
        setError(err.message)
      })
  }, [course.id])

  if (!materials) return <p className="muted">Notlar yükleniyor…</p>

  const byId = Object.fromEntries(outcomes.map((o) => [o.id, o]))
  const shown = materials.filter((m) => !filter || m.outcomeId === filter)

  return (
    <div>
      <div className="panel-head">
        <div>
          <h1>Ders Notları</h1>
          <p className="muted">
            {course.name} için akademisyeninin yüklediği notlar. Bir notu çalışmak için asistana sorabilirsin.
          </p>
        </div>
        {outcomes.length > 0 && (
          <label className="inline">
            Konu:
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">Tüm konular</option>
              {outcomes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      {shown.length === 0 && !error ? (
        <div className="card empty">
          <p className="muted">{filter ? 'Bu konu için yüklenmiş not yok.' : 'Bu derse henüz not yüklenmemiş.'}</p>
          {filter && (
            <button type="button" className="btn small" onClick={() => setFilter('')}>
              Tüm notları göster
            </button>
          )}
        </div>
      ) : (
        <div className="notes-grid">
          {shown.map((m) => (
            <div key={m.id} className="card note-card">
              <div className="note-top">
                <span className="tag">{m.fileType === 'application/pdf' ? 'PDF' : 'Not'}</span>
                {m.outcomeId && byId[m.outcomeId] && <span className="tag accent">{byId[m.outcomeId].name}</span>}
              </div>
              <h3>{m.title}</h3>
              <p className="muted small">{m.pageCount > 1 ? `${m.pageCount} sayfa` : m.page ? `Sayfa ${m.page}` : ''}</p>
              {m.text && <p className="muted small clamp">{m.text}</p>}
              <button
                type="button"
                className="btn small"
                onClick={() => onAsk(byId[m.outcomeId] || null, `"${m.title}" notunu bana kısaca özetler misin?`)}
              >
                Bu notu asistana sor
              </button>
            </div>
          ))}
        </div>
      )}

      {features.mode === 'live' && (
        <p className="muted small">Notların tam metnini açma özelliği henüz yok; asistan notların içeriğini kullanarak cevap verir.</p>
      )}
    </div>
  )
}
