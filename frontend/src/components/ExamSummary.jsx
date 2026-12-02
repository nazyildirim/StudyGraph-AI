// SINAV SONUÇ ÖZETİ: toplam doğru/yanlış/boş ve kazanım bazında tablo
// Başlangıç sınavından sonra ve "Sonuçlarım" ekranında kullanılır.
import { levelIcons, levelLabels, levelOf } from '../api/learningLogic.js'

export default function ExamSummary({ summary, outcomes, thresholds }) {
  const byId = Object.fromEntries(outcomes.map((o) => [o.id, o]))
  const rows = Object.entries(summary.byOutcome || {})
  const order = (id) => {
    const i = outcomes.findIndex((o) => o.id === id)
    return i === -1 ? 999 : i
  }
  rows.sort((a, b) => order(a[0]) - order(b[0]))

  return (
    <div className="exam-summary">
      <div className="summary-stats">
        <div className="sstat">
          <span className="sval">%{summary.score}</span>
          <span className="slabel">başarı</span>
        </div>
        <div className="sstat ok">
          <span className="sval">{summary.correct}</span>
          <span className="slabel">doğru</span>
        </div>
        <div className="sstat bad">
          <span className="sval">{summary.wrong}</span>
          <span className="slabel">yanlış</span>
        </div>
        <div className="sstat">
          <span className="sval">{summary.blank}</span>
          <span className="slabel">boş</span>
        </div>
      </div>

      <table className="table summary-table">
        <thead>
          <tr>
            <th>Kazanım</th>
            <th>Doğru</th>
            <th>Yanlış</th>
            <th>Boş</th>
            <th>Bu sınavda</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([id, r]) => {
            const level = levelOf(r.score, thresholds)
            return (
              <tr key={id}>
                <td>{byId[id]?.name || `Kazanım ${id}`}</td>
                <td>{r.correct}</td>
                <td>{r.wrong}</td>
                <td>{r.blank}</td>
                <td className={`cell level-${level}`}>
                  {levelIcons[level]} %{r.score} · {levelLabels[level]}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
