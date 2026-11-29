// ÖĞRENCİ: SONUÇLARIM
// Tamamlanan sınavların listesi; birine tıklayınca kazanım bazında doğru/yanlış/boş özeti.
import { useEffect, useState } from 'react'
import { getExamHistory, getOutcomes } from '../api/api.js'
import { difficultyLabels } from '../api/learningLogic.js'
import ExamSummary from '../components/ExamSummary.jsx'

const dateText = (d) => new Date(d).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
const THRESHOLDS = { sufficient: 70, developing: 40 }

export default function ResultsPage({ course, go }) {
  const [history, setHistory] = useState(null)
  const [outcomes, setOutcomes] = useState([])
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setError('')
    getOutcomes(course.id).then(setOutcomes).catch(() => setOutcomes([]))
    getExamHistory(course.id)
      .then((h) => {
        setHistory(h)
        setSelected(h[0]?.id ?? null)
      })
      .catch((err) => {
        setHistory([])
        setError(err.message)
      })
  }, [course.id])

  if (!history) return <p className="muted">Sonuçlar yükleniyor…</p>

  const byId = Object.fromEntries(outcomes.map((o) => [o.id, o]))
  const current = history.find((h) => h.id === selected)

  return (
    <div>
      <h1>Sonuçlarım</h1>
      <p className="muted">{course.name} dersinde tamamladığın sınavlar.</p>

      {error && <p className="error">{error}</p>}

      {history.length === 0 && !error ? (
        <div className="card empty">
          <p className="muted">Henüz tamamlanmış bir sınavın yok.</p>
          <button type="button" className="btn primary" onClick={() => go('exam')}>
            Başlangıç sınavına başla
          </button>
        </div>
      ) : (
        <div className="results-layout">
          <div className="card results-list">
            {history.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`result-item ${h.id === selected ? 'active' : ''}`}
                onClick={() => setSelected(h.id)}
              >
                <span className="ri-title">
                  {h.type}
                  {h.outcomeId && byId[h.outcomeId] ? ` · ${byId[h.outcomeId].name}` : ''}
                </span>
                <span className="muted small">
                  {dateText(h.date)}
                  {h.difficulty ? ` · ${difficultyLabels[h.difficulty]}` : ''}
                </span>
                <span className="ri-score">{h.summary ? `%${h.summary.score}` : '—'}</span>
              </button>
            ))}
          </div>

          <div className="card">
            {current?.summary ? (
              <>
                <h3>
                  {current.type} · {dateText(current.date)}
                </h3>
                <ExamSummary summary={current.summary} outcomes={outcomes} thresholds={THRESHOLDS} />
                <p className="muted small">
                  “Bu sınavda” sütunu sadece bu sınavdaki sorulara göre hesaplanır. Güncel seviyen için haritana bak.
                </p>
                <button type="button" className="btn" onClick={() => go('map')}>
                  Haritamı aç
                </button>
              </>
            ) : (
              <p className="muted">Bu sınavın ayrıntısı yok (eski bir kayıt).</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
