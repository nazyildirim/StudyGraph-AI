// BAŞLANGIÇ SINAVI EKRANI (15 soru)
import { useEffect, useState } from 'react'
import { getInitialExam, getOutcomes, submitInitialExam } from '../api/api.js'
import Quiz from '../components/Quiz.jsx'
import ExamSummary from '../components/ExamSummary.jsx'
import { recordExam } from '../mistakesStore.js'

export default function ExamPage({ course, onFinished, go }) {
  const [questions, setQuestions] = useState(null)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null) // teslimden sonra özet
  const [outcomes, setOutcomes] = useState([])

  useEffect(() => {
    setError(null)
    getInitialExam(course.id)
      .then(setQuestions)
      .catch((err) => setError(err))
    getOutcomes(course.id).then(setOutcomes).catch(() => setOutcomes([]))
  }, [course.id])

  async function handleSubmit(answers) {
    setSubmitting(true)
    try {
      const res = await submitInitialExam(course.id, answers, questions.attemptId)
      recordExam(course.id, questions, answers, res, 'Başlangıç sınavı')
      if (res?.summary) setResult(res.summary)
      else onFinished()
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  if (error) {
    return (
      <div className="card empty">
        <p>{error.message}</p>
        <button type="button" className="btn primary" onClick={() => go('map')}>
          Öğrenme haritama git
        </button>
      </div>
    )
  }

  if (result) {
    return (
      <div className="narrow">
        <div className="card">
          <span className="tag accent">Başlangıç sınavı tamamlandı</span>
          <h1>
            {result.correct} / {result.total} doğru
          </h1>
          <ExamSummary summary={result} outcomes={outcomes} thresholds={{ sufficient: 70, developing: 40 }} />
          <p className="muted">Bu sonuçlara göre kişisel öğrenme haritan hazırlandı.</p>
          <button type="button" className="btn primary" onClick={onFinished}>
            Öğrenme haritamı gör →
          </button>
        </div>
      </div>
    )
  }

  if (!questions) return <p className="muted">Sınav hazırlanıyor…</p>

  return (
    <div className="narrow">
      <h1>{course.name} · Başlangıç Sınavı</h1>
      <p className="muted">
        {questions.length} soru. Her soru bir kazanımı ölçer. Sonuçlara göre kişisel öğrenme haritan oluşacak.
      </p>
      {questions.resumed && <p className="note">Yarım kalan sınavına kaldığın yerden devam ediyorsun.</p>}
      <Quiz questions={questions} onSubmit={handleSubmit} submitting={submitting} />
    </div>
  )
}
