// GENEL BAKIŞ: sınıf raporu ve başarı eşikleri
import { useEffect, useState } from 'react'
import { features, getClassReport, getLearningMap, getOutcomes, resetDemo, updateThresholds } from '../../api/api.js'
import { levelOf } from '../../api/learningLogic.js'

export default function ClassOverview({ course, go }) {
  const [map, setMap] = useState(null)
  const [report, setReport] = useState(null)
  const [thresholds, setThresholds] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    // Canlı modda öğrenme haritası öğrenciye özel; akademisyen sadece kazanımları okur
    // Demo: örnek ders haritası. Canlı: akademisyen sadece kazanımları okur (harita öğrenciye özel)
    const load = features.mode === 'demo'
      ? getLearningMap(course.id)
      : getOutcomes(course.id).then((outcomes) => ({ outcomes, thresholds: { sufficient: 70, developing: 40 } }))
    load
      .then((m) => {
        setMap(m)
        setThresholds(m.thresholds)
      })
      .catch(() => {
        setMap({ outcomes: [] })
        setThresholds({ sufficient: 70, developing: 40 })
      })
    getClassReport(course.id)
      .then(setReport)
      .catch((err) => setReport({ error: err.message, studentCount: 0, strugglingByOutcome: {}, students: [] }))
  }, [course.id])

  if (!map || !report || !thresholds) return <p className="muted">Yükleniyor…</p>

  const byId = Object.fromEntries(map.outcomes.map((o) => [o.id, o]))
  const ranking = Object.entries(report.strugglingByOutcome)
    .filter(([id]) => byId[id])
    .sort((a, b) => b[1] - a[1])
  const top = ranking[0]

  async function saveThresholds() {
    await updateThresholds(course.id, thresholds)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  if (report.error) {
    return (
      <div className="card empty">
        <p className="error">{report.error}</p>
      </div>
    )
  }

  // Canlı mod: backend'de rapor servisi yok
  if (report.unavailable) {
    return (
      <div>
        <div className="card highlight">
          <h3>Sınıf raporu henüz yok</h3>
          <p className="muted">
            Backend'de sınıf ve bireysel ilerleme raporu servisi henüz yazılmadı. Servis eklenince bu ekran gerçek
            öğrenci sonuçlarını gösterecek. Şimdilik Soru Bankası ve Ders Notları sekmelerini kullanabilirsin.
          </p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => go('questions')}>
              Soru bankası
            </button>
            <button type="button" className="btn" onClick={() => go('materials')}>
              Ders notları
            </button>
          </div>
        </div>
        <div className="card">
          <h3>Başarı eşiği</h3>
          <p>
            Bir kazanım <b>%{thresholds.sufficient}</b> ve üzeri puanda tamamlanmış sayılır.
          </p>
          <p className="muted small">Bu değer backend ayarıdır (EXAM_DEFAULT_MASTERY_THRESHOLD); arayüzden değiştirilemez.</p>
        </div>
        <div className="card">
          <h3>Kazanımlar ({map.outcomes.length})</h3>
          <ul className="list">
            {map.outcomes.map((o) => (
              <li key={o.id}>
                <div>
                  {o.code && <span className="tag">{o.code}</span>} <b>{o.name}</b>
                  <div className="muted small">
                    Ön koşul: {o.prerequisites.length ? o.prerequisites.map((p) => byId[p]?.name || p).join(', ') : 'yok'}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    )
  }

  return (
    <div>
      {!course.active && course.outcomeCount !== null && (
        <div className="card highlight">
          <h3>Bu ders henüz öğrencilere açık değil</h3>
          <p className="muted">
            Açılması için en az bir kazanım ve bir başlangıç sınavı sorusu gerekiyor. Şu an: {course.outcomeCount} kazanım,{' '}
            {course.questionCount} soru.
          </p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => go('outcomes')}>
              Kazanım ekle
            </button>
            <button type="button" className="btn" onClick={() => go('questions')}>
              Soru ekle
            </button>
          </div>
        </div>
      )}

      <div className="card highlight">
        <h3>Sınıf özeti</h3>
        <div className="summary-stats">
          <div className="sstat">
            <span className="sval">{report.studentCount}</span>
            <span className="slabel">kayıtlı öğrenci</span>
          </div>
          {report.classAverage !== undefined && (
            <div className="sstat ok">
              <span className="sval">%{report.classAverage}</span>
              <span className="slabel">sınıf ortalaması</span>
            </div>
          )}
          <div className="sstat">
            <span className="sval">{report.students.length}</span>
            <span className="slabel">sınava giren öğrenci</span>
          </div>
        </div>
        {top ? (
          <p>
            {report.studentCount} öğrenciden <b>{top[1]}</b> tanesi <b>{byId[top[0]].name}</b> konusunda zorlanıyor. Bu konu
            için ek öğretim etkinliği planlanabilir.
          </p>
        ) : (
          report.students.length === 0 && <p className="muted">Bu derste henüz sınava giren öğrenci yok.</p>
        )}
      </div>

      <div className="two-col">
        <div className="card">
          <h3>En çok zorlanılan konular</h3>
          {ranking.length === 0 && <p className="muted">Bu ders için henüz öğrenci sonucu yok.</p>}
          {ranking.map(([id, count]) => {
            const pct = Math.round((count / report.studentCount) * 100)
            return (
              <div key={id} className="bar-row">
                <span className="bar-label">{byId[id].name}</span>
                <div className="bar">
                  <div className="bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="bar-value">
                  {count}/{report.studentCount}
                </span>
              </div>
            )
          })}
        </div>

        {!features.editThresholds ? (
          <div className="card">
            <h3>Başarı eşiği</h3>
            <p>
              Bir kazanım <b>%{thresholds.sufficient}</b> ve üzeri puanda tamamlanmış sayılır.
            </p>
            <p className="muted small">Bu değer backend ayarıdır; arayüzden değiştirilemez.</p>
          </div>
        ) : (
        <div className="card">
          <h3>Başarı eşikleri</h3>
          <label>
            Yeterli sayılma eşiği: %{thresholds.sufficient}
            <input
              type="range"
              min="50"
              max="100"
              value={thresholds.sufficient}
              onChange={(e) => setThresholds({ ...thresholds, sufficient: Number(e.target.value) })}
            />
          </label>
          <label>
            Geliştirilmeli eşiği: %{thresholds.developing}
            <input
              type="range"
              min="10"
              max={thresholds.sufficient - 5}
              value={thresholds.developing}
              onChange={(e) => setThresholds({ ...thresholds, developing: Number(e.target.value) })}
            />
          </label>
          <button type="button" className="btn primary" onClick={saveThresholds}>
            {saved ? 'Kaydedildi ✓' : 'Eşikleri kaydet'}
          </button>
        </div>
        )}
      </div>

      <div className="card">
        <h3>Bireysel öğrenci ilerlemesi</h3>
        {report.students.length === 0 ? (
          <p className="muted">Bu ders için henüz öğrenci sonucu yok.</p>
        ) : (
          <>
            <p className="muted small">
              {report.students.some((st) => st.first) ? 'Her hücrede: ilk sınav → son durum.' : 'Her hücrede: öğrencinin kazanımdaki güncel başarısı.'}
            </p>
            <table className="table">
              <thead>
                <tr>
                  <th>Öğrenci</th>
                  {map.outcomes.map((o) => (
                    <th key={o.id}>{o.name}</th>
                  ))}
                  {report.students.some((st) => st.exams?.length) && <th>Sınavlar</th>}
                </tr>
              </thead>
              <tbody>
                {report.students.map((st, i) => (
                  <tr key={st.email || st.name + i}>
                    <td>
                      {st.name}
                      {st.average !== undefined && <div className="muted small">ortalama %{st.average}</div>}
                    </td>
                    {map.outcomes.map((o) => {
                      const a = st.first?.[o.id]
                      const b = st.last?.[o.id]
                      return (
                        <td key={o.id} className={`cell level-${levelOf(b, thresholds)}`}>
                          {b === undefined ? '-' : a === undefined ? `%${b}` : `%${a} → %${b}`}
                        </td>
                      )
                    })}
                    {report.students.some((x) => x.exams?.length) && (
                      <td className="small">
                        {(st.exams || []).map((e, j) => (
                          <div key={j}>
                            {e.type}
                            {e.score !== undefined ? `: %${e.score}` : ''}
                          </div>
                        ))}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      {features.mode === 'demo' && (
      <div className="card">
        <h3>Demo verisi</h3>
        <p className="muted small">Sunumdan önce eklenen dersleri, soruları ve tüm sonuçları ilk hâline döndürür.</p>
        <button
          type="button"
          className="btn ghost danger"
          onClick={() => {
            if (window.confirm('Tüm demo verisi ilk hâline dönsün mü?')) {
              resetDemo()
              window.location.reload()
            }
          }}
        >
          Demo verisini sıfırla
        </button>
      </div>
      )}
    </div>
  )
}
