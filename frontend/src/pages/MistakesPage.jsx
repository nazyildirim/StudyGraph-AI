// YANLIŞLARIM: sınavlarda yanlış yapılan ya da boş bırakılan sorular, konuya göre.
// Her konu için: asistana sor, video izle, mini test çöz.
// Bir soru sonraki sınavda doğru çözülünce listeden kendiliğinden düşer.
import { useEffect, useState } from 'react'
import { getLearningMap, getOutcomes } from '../api/api.js'
import { retestBlockReason } from '../api/learningLogic.js'
import { videoSearchUrl } from '../components/TopicActions.jsx'
import { getMistakes, removeMistake } from '../mistakesStore.js'

const letters = 'ABCDEF'

export default function MistakesPage({ course, actions, onAsk, go }) {
  const [outcomes, setOutcomes] = useState(null) // konular yüklenene kadar liste gösterilmez
  const [list, setList] = useState(() => getMistakes(course.id))
  const [reveal, setReveal] = useState({}) // demo: doğru cevabı gösterilen sorular
  const [map, setMap] = useState(null) // mini test hangi konularda açılabilir

  useEffect(() => {
    getOutcomes(course.id).then(setOutcomes).catch(() => setOutcomes([]))
    getLearningMap(course.id).then(setMap).catch(() => setMap(null))
    setList(getMistakes(course.id))
  }, [course.id])

  const byId = Object.fromEntries((outcomes || []).map((o) => [o.id, o]))
  // Konuları öğrenme sırasıyla göster (getOutcomes sırası), bilinmeyen konu en sonda
  const groups = [...(outcomes || []).map((o) => o.id), ...new Set(list.map((m) => m.outcomeId))]
    .filter((id, i, all) => all.indexOf(id) === i)
    .map((id) => ({ outcome: byId[id] || { id, name: 'Diğer', prerequisites: [] }, items: list.filter((m) => m.outcomeId === id) }))
    .filter((g) => g.items.length)

  function remove(id) {
    removeMistake(course.id, id)
    setList(getMistakes(course.id))
  }

  function ask(outcome, m) {
    const mine = m.chosen === null ? 'Bu soruyu boş bıraktım.' : `Benim cevabım: ${letters[m.chosen]}) ${m.options[m.chosen]}.`
    const opts = m.options.map((o, i) => `${letters[i]}) ${o}`).join('  ')
    onAsk(outcome, `Bu soruyu anlamadım, adım adım açıklar mısın? Soru: ${m.text}  Şıklar: ${opts}  ${mine}`)
  }

  if (outcomes === null) return <p className="muted">Yükleniyor…</p>

  return (
    <div>
      <h1>Yanlışlarım</h1>
      <p className="muted">
        Sınavlarda yanlış yaptığın ya da boş bıraktığın sorular. Bir soruyu sonraki bir sınavda doğru çözersen buradan
        kendiliğinden çıkar.
      </p>

      {list.length === 0 && (
        <div className="card empty">
          <p>Şu an listende soru yok. 🎉</p>
          <p className="muted small">Sınavda yanlış yaptığın sorular burada toplanır.</p>
          <button type="button" className="btn" onClick={() => go('map')}>
            Öğrenme haritama git
          </button>
        </div>
      )}

      {groups.map(({ outcome, items }) => (
        <section key={outcome.id} className="card mistake-group" aria-labelledby={`mg-${outcome.id}`}>
          <div className="mg-head">
            <h2 id={`mg-${outcome.id}`}>
              {outcome.name} <span className="muted small">· {items.length} soru</span>
            </h2>
            <div className="topic-actions">
              <a className="btn small" href={videoSearchUrl(outcome, course)} target="_blank" rel="noopener noreferrer">
                Video izle ↗
              </a>
              {(() => {
                const hint = map ? retestBlockReason(outcome, map.scores, map.thresholds, map.statuses) : ''
                return (
                  <button
                    type="button"
                    className="btn small primary"
                    disabled={!map || Boolean(hint) || !outcome.prerequisites}
                    title={hint || '5 soruluk kısa bir tekrar sınavı'}
                    onClick={() => actions.miniTest(outcome)}
                  >
                    {hint === 'Bu konu zaten tamam.' ? 'Konu tamamlandı ✓' : 'Bu konudan mini test çöz'}
                  </button>
                )
              })()}
            </div>
          </div>

          {items.map((m) => (
            <article key={m.id} className="mistake">
              <p className="m-text">{m.text}</p>
              <ul className="m-options">
                {m.options.map((o, i) => {
                  const chosen = m.chosen === i
                  const correct = reveal[m.id] && m.correct === i
                  return (
                    <li key={i} className={`${chosen ? 'chosen-wrong' : ''} ${correct ? 'is-correct' : ''}`}>
                      <span className="option-letter">{letters[i]}</span> {o}
                      {chosen && <span className="m-tag">✗ Senin cevabın</span>}
                      {correct && <span className="m-tag ok">✓ Doğru cevap</span>}
                    </li>
                  )
                })}
              </ul>
              {m.chosen === null && <p className="muted small">Bu soruyu boş bırakmıştın.</p>}
              <div className="m-actions">
                <span className="muted small">
                  {m.exam} · {new Date(m.date).toLocaleDateString('tr-TR')}
                </span>
                <span className="grow" />
                {m.correct !== null && !reveal[m.id] && (
                  <button type="button" className="btn small" onClick={() => setReveal({ ...reveal, [m.id]: true })}>
                    Doğru cevabı göster
                  </button>
                )}
                <button type="button" className="btn small" onClick={() => ask(outcome, m)}>
                  Asistana sor
                </button>
                <button type="button" className="btn small" onClick={() => remove(m.id)}>
                  Anladım, listeden çıkar
                </button>
              </div>
            </article>
          ))}
          {items.every((m) => m.correct === null) && (
            <p className="muted small">
              Doğru cevaplar sınav güvenliği için gösterilmiyor; anlamadığın soruyu asistana sorabilir ya da mini test
              çözebilirsin.
            </p>
          )}
        </section>
      ))}
    </div>
  )
}
