// ÖĞRENCİ ANA SAYFASI: girişten sonra ilk ekran
// Sıradaki konu, genel ilerleme, son sınav ve hızlı geçişler.
import { useEffect, useState } from 'react'
import { getExamHistory, getLearningMap, getRecommendation } from '../api/api.js'
import { levelIcons, levelOf, levelLabels, studyPlan } from '../api/learningLogic.js'
import Badges from '../components/Badges.jsx'
import TopicActions from '../components/TopicActions.jsx'

const dateText = (d) => new Date(d).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })

export default function HomePage({ user, course, go, onStudy, actions }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setError('')
    setData(null)
    Promise.all([getLearningMap(course.id), getRecommendation(course.id), getExamHistory(course.id)])
      .then(([map, rec, history]) => setData({ map, rec, history }))
      .catch((err) => setError(err.message))
  }, [course.id])

  const firstName = user.firstName || user.name.split(' ')[0]

  if (error) {
    return (
      <div>
        <h1>Merhaba {firstName}</h1>
        <div className="card empty">
          <p>{error}</p>
          <button type="button" className="btn" onClick={() => go('courses')}>
            Derslerime git
          </button>
        </div>
      </div>
    )
  }
  if (!data) return <p className="muted">Yükleniyor…</p>

  const { map, rec, history } = data
  const total = map.outcomes.length
  const measured = Object.keys(map.scores).length
  const sufficient = map.outcomes.filter((o) => levelOf(map.scores[o.id], map.thresholds) === 'sufficient').length
  const last = history[0]
  const plan = studyPlan(map.outcomes, map.scores, map.thresholds, 3)

  // Henüz sınav yok: tek, net bir başlangıç adımı
  if (measured === 0) {
    return (
      <div>
        <p className="muted">{course.code} · {course.name}</p>
        <h1>Merhaba {firstName}</h1>
        <div className="card hero">
          <h2>Önce nerede olduğunu görelim</h2>
          <p className="muted">
            {total} kazanımı ölçen kısa bir başlangıç sınavı çözeceksin. Sonra eksiklerin renkli bir haritada
            görünecek ve hangi konudan başlaman gerektiği önerilecek.
          </p>
          <button type="button" className="btn primary" onClick={() => go('exam')}>
            Başlangıç sınavına başla
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <p className="muted">
        {course.code} · {course.name}
      </p>
      <h1>Merhaba {firstName}</h1>

      {rec ? (
        <div className="card recommendation">
          <div>
            <span className="tag accent">Sıradaki önerilen konu</span>
            <h2>{rec.outcome.name}</h2>
            <p className="muted">
              {rec.blockedTopics.length > 0
                ? `Bunu öğrenince ${rec.blockedTopics.join(', ')} ${rec.blockedTopics.length > 1 ? 'konularının' : 'konusunun'} önü açılacak.`
                : 'Ön koşulları tamam; şimdi çalışmak için en uygun konu bu.'}
            </p>
          </div>
          <button type="button" className="btn primary" onClick={() => onStudy(rec.outcome)}>
            Çalışmaya başla →
          </button>
        </div>
      ) : (
        <div className="card recommendation done">
          <h2>Tebrikler!</h2>
          <p className="muted">Bu dersteki tüm kazanımlarda yeterli seviyedesin.</p>
        </div>
      )}

      {plan.length > 0 && (
        <div className="card plan">
          <h3>Bugün çalışman önerilen konular</h3>
          <p className="muted small">
            Eksik olduğun ve ön koşulları tamam olan konular, öğrenme sırasına göre. Her konu için önerilen yol:
            notu oku → asistanla kısa tekrar → 5 soruluk mini test.
          </p>
          <ol className="plan-list">
            {plan.map((p, i) => (
              <li key={p.outcome.id} className={i === 0 ? 'first' : ''}>
                <div className="plan-head">
                  <b>{p.outcome.name}</b>
                  <span className={`tag level-${levelOf(p.score ?? undefined, map.thresholds)}`}>
                    {p.score === null
                      ? '? Henüz ölçülmedi'
                      : `${levelIcons[levelOf(p.score, map.thresholds)]} %${p.score} · ${levelLabels[levelOf(p.score, map.thresholds)]}`}
                  </span>
                </div>
                <TopicActions
                  outcome={p.outcome}
                  course={course}
                  scores={map.scores}
                  thresholds={map.thresholds}
                  statuses={map.statuses}
                  actions={actions}
                />
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="home-grid">
        <div className="card">
          <h3>Genel ilerleme</h3>
          <p className="big-number">
            {sufficient}
            <span className="muted"> / {total}</span>
          </p>
          <p className="muted">kazanım yeterli seviyede</p>
          <div className="bar wide" aria-hidden="true">
            <div className="bar-fill ok" style={{ width: `${total ? (sufficient / total) * 100 : 0}%` }} />
          </div>
          <button type="button" className="btn small" onClick={() => go('map')}>
            Haritamı aç
          </button>
        </div>

        <div className="card">
          <h3>Son sınavın</h3>
          {last ? (
            <>
              <p className="big-number">
                {last.summary ? `%${last.summary.score}` : '—'}
              </p>
              <p className="muted">
                {last.type} · {dateText(last.date)}
              </p>
              {last.summary && (
                <p className="muted small">
                  {last.summary.correct} doğru · {last.summary.wrong} yanlış · {last.summary.blank} boş
                </p>
              )}
              <button type="button" className="btn small" onClick={() => go('results')}>
                Sonuçlarımı gör
              </button>
            </>
          ) : (
            <p className="muted">Henüz tamamlanmış sınav yok.</p>
          )}
        </div>

        <div className="card">
          <h3>Hızlı geçiş</h3>
          <div className="quick">
            <button type="button" className="btn" onClick={() => go('notes')}>
              Ders notları
            </button>
            <button type="button" className="btn" onClick={() => go('study')}>
              Asistana sor
            </button>
            <button type="button" className="btn" onClick={() => go('retest')}>
              Tekrar sınavı
            </button>
            <button type="button" className="btn" onClick={() => go('mistakes')}>
              Yanlışlarım
            </button>
          </div>
        </div>
      </div>

      {history.length > 0 && <Badges map={map} history={history} compact onMore={() => go('profile')} />}
    </div>
  )
}
