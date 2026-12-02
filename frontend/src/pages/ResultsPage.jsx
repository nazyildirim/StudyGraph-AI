// ÖĞRENCİ: SONUÇLARIM
// Tamamlanan sınavların listesi; birine tıklayınca kazanım bazında doğru/yanlış/boş özeti.
import { useEffect, useState } from 'react'
import { getExamHistory, getLearningMap, getOutcomes } from '../api/api.js'
import { difficultyLabels, levelOf, progressChanges } from '../api/learningLogic.js'
import ExamSummary from '../components/ExamSummary.jsx'

const dateText = (d) => new Date(d).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
const THRESHOLDS = { sufficient: 70, developing: 40 }

export default function ResultsPage({ course, go }) {
  const [history, setHistory] = useState(null)
  const [outcomes, setOutcomes] = useState([])
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [map, setMap] = useState(null) // gelişim takibi için: ilk sınav ve şimdiki puanlar

  useEffect(() => {
    setError('')
    getOutcomes(course.id).then(setOutcomes).catch(() => setOutcomes([]))
    getLearningMap(course.id).then(setMap).catch(() => setMap(null))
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

      {map && map.history.length > 0 && (() => {
        const rows = progressChanges(map.outcomes, map.history[0].scores, map.scores)
        const improved = rows.filter((r) => r.diff > 0).length
        return (
          <div className="card growth">
            <h3>Gelişimim</h3>
            <p className="muted small">
              İlk sınavdaki puanın → şimdiki puanın.
              {map.history.length > 1
                ? ` ${improved} konuda ilerleme var.`
                : ' Tekrar sınavı çözdükçe değişim burada görünecek.'}
            </p>
            <ul className="growth-list">
              {rows.map((r) => (
                <li key={r.outcome.id}>
                  <span className="g-name">{r.outcome.name}</span>
                  <span className="g-change">
                    <span className={`cell level-${levelOf(r.first, map.thresholds)}`}>%{r.first}</span>
                    <span className="muted"> → </span>
                    <span className={`cell level-${levelOf(r.now, map.thresholds)}`}>%{r.now}</span>
                  </span>
                  <span className={`g-diff ${r.diff > 0 ? 'up' : r.diff < 0 ? 'down' : ''}`}>
                    {r.diff > 0 ? `+${r.diff}` : r.diff < 0 ? r.diff : '='}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )
      })()}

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
