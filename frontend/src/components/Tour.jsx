// İLK GİRİŞ REHBERİ: öğrenci ilk kez girdiğinde 3 adımda uygulamayı tanıtır.
// Esc ile ya da "Atla" ile kapanır; Profil sayfasından tekrar açılabilir.
import { useEffect, useRef, useState } from 'react'

const steps = [
  {
    title: 'Hoş geldin! 👋',
    body: (
      <>
        <p>StudyGraph, dersteki konuları ne kadar bildiğini ölçer ve sana hangi konudan devam etmen gerektiğini söyler.</p>
        <p>
          İlk adım <b>başlangıç sınavı</b>: 15 kısa soruyla her konudaki seviyeni ölçeriz. Notun yok, sadece nereden
          başlayacağını bulmak için.
        </p>
      </>
    ),
  },
  {
    title: 'Öğrenme haritan',
    body: (
      <>
        <p>Sınavdan sonra her konu haritada bir kutu olur. Renk ve simge seviyeni gösterir:</p>
        <ul className="tour-legend">
          <li>
            <i className="dot level-sufficient" aria-hidden="true" /> <b>✓ Yeşil:</b> yeterli, bu konu tamam
          </li>
          <li>
            <i className="dot level-developing" aria-hidden="true" /> <b>! Sarı:</b> geliştirilmeli
          </li>
          <li>
            <i className="dot level-missing" aria-hidden="true" /> <b>✗ Kırmızı:</b> eksik
          </li>
        </ul>
        <p>Oklar “önce bunu öğren” demek: bir konuya geçmeden önce okun geldiği konuyu tamamlaman gerekir.</p>
      </>
    ),
  },
  {
    title: 'Nereden başlamalısın?',
    body: (
      <>
        <p>
          <b>Mavi çerçeveli</b> kutu sana önerilen konudur. Ana sayfadaki <b>“Bugün çalışman önerilen konular”</b>{' '}
          listesi de aynı sırayı izler.
        </p>
        <p>
          Bir konuya tıklayınca dört seçenek çıkar: <b>notu oku</b>, <b>video izle</b>, <b>asistana sor</b>,{' '}
          <b>mini test çöz</b>. Yanlış yaptığın sorular da <b>Yanlışlarım</b> sayfasında toplanır.
        </p>
      </>
    ),
  },
]

export default function Tour({ onClose }) {
  const [i, setI] = useState(0)
  const nextRef = useRef(null)
  const last = i === steps.length - 1

  useEffect(() => {
    nextRef.current?.focus()
  }, [i])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="tour-backdrop">
      <div className="card tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body">
        <p className="muted small">
          Adım {i + 1} / {steps.length}
        </p>
        <h2 id="tour-title">{steps[i].title}</h2>
        <div id="tour-body">{steps[i].body}</div>
        <div className="tour-dots" aria-hidden="true">
          {steps.map((_, j) => (
            <span key={j} className={j === i ? 'on' : ''} />
          ))}
        </div>
        <div className="tour-nav">
          <button type="button" className="btn ghost small" onClick={onClose}>
            Atla
          </button>
          <span className="grow" />
          {i > 0 && (
            <button type="button" className="btn" onClick={() => setI(i - 1)}>
              ← Geri
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            className="btn primary"
            onClick={() => (last ? onClose() : setI(i + 1))}
          >
            {last ? 'Başlayalım' : 'İleri →'}
          </button>
        </div>
      </div>
    </div>
  )
}
