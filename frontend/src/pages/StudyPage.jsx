// ÇALIŞMA EKRANI: yapay zekâ asistanı (kaynak gösterimli) + tekrar sınavına geçiş
import { useEffect, useRef, useState } from 'react'
import { askAssistant, features, getOutcomes, getRecommendation } from '../api/api.js'
import { appendChat, chatKey, clearChat, getChat, isPending, setPending, subscribe } from '../chatStore.js'

export default function StudyPage({ course, outcome, setOutcome, go, initialPrompt = '', onPromptUsed = () => {} }) {
  const [outcomes, setOutcomes] = useState([])
  const key = chatKey(course.id, outcome?.id)
  // Sohbet bu sayfada değil, oturum boyunca chatStore'da tutulur (sayfa değişince kaybolmaz)
  const [, refresh] = useState(0)
  const messages = getChat(key)
  const loading = isPending(key)
  const [input, setInput] = useState(initialPrompt) // Ders Notları'ndan gelen hazır soru
  const [mode, setMode] = useState('topic_explanation') // canlı modda cevap türü
  const endRef = useRef(null)

  // Konu seçilmediyse önerilen konuyu kullan
  useEffect(() => {
    getOutcomes(course.id).then(setOutcomes).catch(() => setOutcomes([]))
    if (!outcome) {
      getRecommendation(course.id)
        .then((r) => r && setOutcome(r.outcome))
        .catch(() => {})
    }
  }, [course.id, outcome, setOutcome])

  useEffect(() => subscribe((k) => k === key && refresh((n) => n + 1)), [key])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages.length, loading])

  // Hazır soru bir kez kullanılır
  useEffect(() => {
    if (initialPrompt) onPromptUsed()
  }, [initialPrompt, onPromptUsed])

  const suggestions = outcome
    ? [
        `${outcome.name} konusunu tabloyla açıkla`,
        `${outcome.name} için bir Python örneği ver`,
        `${outcome.name} hakkında bana iki soru sor`,
      ]
    : []

  async function send(text) {
    const question = (text ?? input).trim()
    if (!question) return
    const k = key // cevap gelene kadar konu değişse bile doğru sohbete yazılır
    setInput('')
    appendChat(k, { from: 'user', text: question })
    setPending(k, true)
    try {
      const res = await askAssistant(course.id, question, outcome?.id, mode)
      appendChat(k, { from: 'ai', text: res.answer, sources: res.sources, grounded: res.grounded, fallback: res.fallback })
    } catch (err) {
      appendChat(k, { from: 'ai', text: 'Bir hata oluştu: ' + err.message, sources: [] })
    } finally {
      setPending(k, false)
    }
  }

  return (
    <div className="study">
      <div className="study-head">
        <div>
          <h1>Çalış & Asistan</h1>
          <label className="inline">
            Konu:
            <select
              value={outcome?.id || ''}
              onChange={(e) => {
                setOutcome(outcomes.find((o) => o.id === e.target.value))
              }}
            >
              <option value="" disabled>
                Konu seç
              </option>
              {outcomes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button type="button" className="btn primary" disabled={!outcome} onClick={() => go('retest')}>
          Tekrar sınavına geç →
        </button>
      </div>

      {features.assistantModes && (
        <div className="segmented modes" role="group" aria-label="Cevap türü">
          {[
            ['topic_explanation', 'Konu anlatımı'],
            ['code_example', 'Kod örneği'],
            ['exercise', 'Alıştırma'],
          ].map(([key, label]) => (
            <button key={key} type="button" className={mode === key ? 'active' : ''} onClick={() => setMode(key)}>
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="card chat">
        {messages.length > 0 && (
          <div className="chat-tools">
            <span className="muted small">Bu konudaki sohbetin, çıkış yapana kadar saklanır.</span>
            <button type="button" className="btn small" disabled={loading} onClick={() => clearChat(key)}>
              Sohbeti temizle
            </button>
          </div>
        )}
        <div className="messages" aria-live="polite">
          {messages.length === 0 && (
            <div className="empty-chat">
              <p className="muted">Ders notlarına dayanarak sorularını cevaplarım. Kullandığım kaynakları da gösteririm.</p>
              <div className="chips">
                {suggestions.map((s) => (
                  <button key={s} type="button" className="chip" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.from}`}>
              <div className="bubble">
                {/* Tek uyarı: kaynak yoksa sadece "kaynak bulunamadı"; kaynak varsa ve model kapalıysa "doğrudan alındı" */}
                {m.grounded === false ? (
                  <div className="note small">Ders notlarında bu soruyla ilgili kaynak bulunamadı; bu cevap ders notlarına dayanmıyor.</div>
                ) : (
                  m.fallback && (
                    <div className="note small">
                      Yapay zekâ modeli şu an kapalı; cevap ders notlarından doğrudan alındı.
                    </div>
                  )
                )}
                {m.text}
                {m.sources && m.sources.length > 0 && (
                  <div className="sources">
                    <b>Kaynaklar:</b>
                    {m.sources.map((s, j) => (
                      <span key={j} className="source">
                        {s.id ? `[${s.id}] ` : ''}
                        {s.title}
                        {s.page ? ` · s. ${s.page}` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="msg ai">
              <div className="bubble muted">
                Ders notları taranıyor…
                {features.assistantModes && <div className="small">Yapay zekâ ilk soruda 30 saniye kadar sürebilir.</div>}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Sorunu yaz…"
            aria-label="Asistana sorunu yaz"
          />
          <button type="submit" className="btn primary" disabled={loading}>
            Gönder
          </button>
        </form>
      </div>
    </div>
  )
}
