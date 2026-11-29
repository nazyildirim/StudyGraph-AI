// Bir konu için çalışma seçenekleri: notu oku, video izle, asistana sor, mini test çöz.
// Haritada bir konuya tıklanınca ve ana sayfadaki çalışma planında kullanılır.
import { levelOf } from '../api/learningLogic.js'

// Video önerisi için hazır bir video listesi backend'de yok; konu adıyla
// YouTube araması açılır. Böylece öğrenciye uydurma bir video gösterilmez.
export function videoSearchUrl(outcome, course) {
  const q = `${outcome.name} ${course?.name || ''} konu anlatımı`.replace(/\s+/g, ' ').trim()
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
}

export default function TopicActions({ outcome, course, scores, thresholds, prerequisitesOk = true, actions }) {
  const done = levelOf(scores?.[outcome.id], thresholds) === 'sufficient'
  const testHint = done
    ? 'Bu konu zaten tamam.'
    : !prerequisitesOk
      ? 'Önce ön koşul konularını tamamla.'
      : ''

  return (
    <div className="topic-actions">
      <button type="button" className="btn" onClick={() => actions.notes(outcome)}>
        Ders notunu oku
      </button>
      <a className="btn" href={videoSearchUrl(outcome, course)} target="_blank" rel="noopener noreferrer">
        Video izle ↗
      </a>
      <button type="button" className="btn" onClick={() => actions.ask(outcome)}>
        Asistana sor
      </button>
      <button
        type="button"
        className="btn primary"
        disabled={Boolean(testHint)}
        title={testHint || '5 soruluk kısa bir tekrar sınavı'}
        onClick={() => actions.miniTest(outcome)}
      >
        Mini test çöz
      </button>
      {testHint && <span className="muted small">{testHint}</span>}
    </div>
  )
}
