// ------------------------------------------------------------
// ÖĞRENME MANTIĞI (sahte API'nin kullandığı hesaplar)
// Gerçek projede bu hesapları backend (1. kişi) yapar.
// Burada sadece demo çalışsın diye aynı kurallar uygulanıyor.
// ------------------------------------------------------------

// Varsayılan başarı eşikleri (akademisyen panelinden değiştirilebilir)
export const defaultThresholds = { sufficient: 70, developing: 40 }

// Puanı seviyeye çevirir: yeterli / geliştirilmeli / eksik
export function levelOf(score, thresholds = defaultThresholds) {
  if (score === undefined || score === null) return 'unknown'
  if (score >= thresholds.sufficient) return 'sufficient'
  if (score >= thresholds.developing) return 'developing'
  return 'missing'
}

export const levelLabels = {
  sufficient: 'Yeterli',
  developing: 'Geliştirilmeli',
  missing: 'Eksik',
  unknown: 'Ölçülmedi',
}

// Renk körlüğü için: seviye sadece renkle değil simgeyle de gösterilir
export const levelIcons = {
  sufficient: '✓',
  developing: '!',
  missing: '✗',
  unknown: '?',
}

// Kazanım bazlı puanlama: aynı cevaplar her zaman aynı sonucu verir (deterministik)
export function scoreByOutcome(questions, answers) {
  const totals = {}
  const corrects = {}
  for (const q of questions) {
    totals[q.outcomeId] = (totals[q.outcomeId] || 0) + 1
    if (answers[q.id] === q.answer) {
      corrects[q.outcomeId] = (corrects[q.outcomeId] || 0) + 1
    }
  }
  const scores = {}
  for (const id of Object.keys(totals)) {
    scores[id] = Math.round(((corrects[id] || 0) / totals[id]) * 100)
  }
  return scores
}

// Ön koşul grafiğinde döngü var mı? (A → B → A gibi)
export function hasCycle(outcomes) {
  const state = {} // 0: ziyaret edilmedi, 1: yolda, 2: bitti
  const byId = Object.fromEntries(outcomes.map((o) => [o.id, o]))
  function visit(id) {
    if (state[id] === 1) return true
    if (state[id] === 2) return false
    state[id] = 1
    for (const p of byId[id]?.prerequisites || []) {
      if (visit(p)) return true
    }
    state[id] = 2
    return false
  }
  return outcomes.some((o) => visit(o.id))
}

// Ön koşul sırasına göre dizilmiş kazanımlar (topolojik sıra)
export function topologicalOrder(outcomes) {
  const byId = Object.fromEntries(outcomes.map((o) => [o.id, o]))
  const done = new Set()
  const order = []
  function visit(id) {
    if (done.has(id)) return
    done.add(id)
    for (const p of byId[id].prerequisites) visit(p)
    order.push(byId[id])
  }
  outcomes.forEach((o) => visit(o.id))
  return order
}

// Kişisel öneri: yeterli olmayan ve TÜM ön koşulları yeterli olan ilk konu.
// Böylece ön koşulu eksik olan ileri bir konu asla önerilmez.
export function recommendNext(outcomes, scores, thresholds = defaultThresholds) {
  const ordered = topologicalOrder(outcomes)
  for (const o of ordered) {
    const ok = levelOf(scores[o.id], thresholds) === 'sufficient'
    if (ok) continue
    const prereqsOk = o.prerequisites.every(
      (p) => levelOf(scores[p], thresholds) === 'sufficient',
    )
    if (prereqsOk) {
      const blocked = outcomes
        .filter((x) => x.prerequisites.includes(o.id) && levelOf(scores[x.id], thresholds) !== 'sufficient')
        .map((x) => x.name)
      return { outcome: o, blockedTopics: blocked }
    }
  }
  return null // hepsi yeterli
}

// Tekrar sınavı karar kuralı (dokümandaki örnek kural)
export function retestDecision(correctCount) {
  if (correctCount <= 2) return { type: 'alternative', text: 'Konuyu farklı bir anlatımla tekrar çalışman önerilir.' }
  if (correctCount === 3) return { type: 'practice', text: 'İyi gidiyorsun, birkaç ek alıştırma yapman önerilir.' }
  return { type: 'next', text: 'Harika! Bir sonraki uygun konuya geçebilirsin.' }
}

// ------------------------------------------------------------
// TEKRAR SINAVI AYARLARI (zorluk ve soru sayısı öğrenci tarafından seçilir)
// ------------------------------------------------------------
export const difficultyLabels = { mixed: 'Karışık', easy: 'Kolay', medium: 'Orta', hard: 'Zor' }
export const questionCountOptions = [5, 10, 15] // "Diğer" ile öğrenci kendisi de yazabilir
export const MAX_RETEST_QUESTIONS = 50 // backend sınırı (question_count <= 50)

// "Diğer" kutusuna yazılan soru sayısını kontrol eder.
export function parseQuestionCount(text, max = MAX_RETEST_QUESTIONS) {
  const t = String(text ?? '').trim()
  if (!/^\d+$/.test(t)) return { count: null, error: 'Soru sayısı için bir tam sayı yaz.' }
  const n = Number(t)
  if (n < 1) return { count: null, error: 'En az 1 soru seçmelisin.' }
  if (n > max) return { count: null, error: `En fazla ${max} soru seçebilirsin.` }
  return { count: n, error: '' }
}

// Tekrar sınavı puanı: doğru oranı.
// Kural: Sadece kolay sorularla girilen sınav konuyu "yeterli" yapamaz;
// puan en fazla yeterli eşiğinin 1 altına kadar sayılır. Böylece öğrenci
// kolay soru seçerek haritayı yapay olarak yeşile boyayamaz.
export function retestScore(correct, total, difficulty, thresholds = defaultThresholds) {
  const raw = total > 0 ? Math.round((correct / total) * 100) : 0
  if (difficulty === 'easy' && raw >= thresholds.sufficient) {
    return { score: thresholds.sufficient - 1, raw, capped: true }
  }
  return { score: raw, raw, capped: false }
}

// Havuzdan istenen zorlukta ve sayıda soru seçer.
// "Karışık" seçilirse zorluklar dengeli dağıtılır (kolay, orta, zor sırayla).
export function pickQuestions(pool, difficulty, count, random = Math.random) {
  const shuffle = (arr) => {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  if (difficulty !== 'mixed') {
    return shuffle(pool.filter((q) => (q.difficulty || 'medium') === difficulty)).slice(0, count)
  }
  const groups = ['easy', 'medium', 'hard'].map((d) => shuffle(pool.filter((q) => (q.difficulty || 'medium') === d)))
  const picked = []
  let i = 0
  while (picked.length < count && groups.some((g) => g.length > 0)) {
    const g = groups[i % 3]
    if (g.length > 0) picked.push(g.shift())
    i++
  }
  return picked
}

// ------------------------------------------------------------
// BACKEND ANALİZİYLE UYUM
// Ranya'nın RecommendationEngine kuralının birebir aynısı:
//   completed: puan >= eşik
//   blocked:   doğrudan ön koşullardan biri tamamlanmamış
//   study:     henüz ölçülmemiş, ön koşulları tamam
//   review:    ölçülmüş ama eşik altında, ön koşulları tamam
// Sadece "kolay sınav sınırı" uygulandığında durumları yeniden
// hesaplamak için kullanılır (backend zorluk bilgisini henüz almıyor).
// ------------------------------------------------------------
export function statusesFromScores(outcomes, scores, threshold, learningOrder) {
  const byId = Object.fromEntries(outcomes.map((o) => [o.id, o]))
  const mastered = new Set(Object.keys(scores).filter((id) => scores[id] >= threshold))
  const result = {}
  for (const id of learningOrder) {
    if (mastered.has(id)) {
      result[id] = { status: 'completed', missing: [] }
      continue
    }
    const missing = (byId[id]?.prerequisites || []).filter((p) => !mastered.has(p))
    const status = missing.length ? 'blocked' : scores[id] === undefined ? 'study' : 'review'
    result[id] = { status, missing }
  }
  return result
}

// Backend durumlarından sıradaki önerilen konuyu çıkarır
export function recommendationFromStatuses(outcomes, statuses, learningOrder) {
  const byId = Object.fromEntries(outcomes.map((o) => [o.id, o]))
  const nextId = learningOrder.find((id) => ['review', 'study'].includes(statuses[id]?.status))
  if (!nextId) return null
  const blockedTopics = learningOrder
    .filter((id) => statuses[id]?.status === 'blocked' && statuses[id].missing.includes(nextId))
    .map((id) => byId[id].name)
  return { outcome: byId[nextId], blockedTopics }
}

// ------------------------------------------------------------
// SINAV SONUÇ ÖZETİ (Sonuçlarım ekranı ve sınav sonrası özet)
// items: [{ outcomeId, result: 'correct' | 'wrong' | 'blank' }]
// ------------------------------------------------------------
export function examSummary(items) {
  const empty = () => ({ correct: 0, wrong: 0, blank: 0, total: 0, score: 0 })
  const total = empty()
  const byOutcome = {}
  for (const it of items) {
    const o = (byOutcome[it.outcomeId] = byOutcome[it.outcomeId] || empty())
    for (const t of [o, total]) {
      t.total++
      t[it.result]++
    }
  }
  for (const t of [total, ...Object.values(byOutcome)]) t.score = t.total ? Math.round((t.correct / t.total) * 100) : 0
  return { ...total, byOutcome }
}

// ------------------------------------------------------------
// KİŞİSEL ÇALIŞMA PLANI (Ana Sayfa: "Bugün çalışman önerilen konular")
// Yeterli olmayan ve tüm ön koşulları yeterli olan konular, öğrenme sırasıyla.
// İlk sıradaki, haritadaki "sıradaki önerilen konu" ile aynıdır.
// ------------------------------------------------------------
export function studyPlan(outcomes, scores, thresholds = defaultThresholds, limit = 3) {
  const plan = []
  for (const o of topologicalOrder(outcomes)) {
    if (levelOf(scores[o.id], thresholds) === 'sufficient') continue
    const prereqsOk = o.prerequisites.every((p) => levelOf(scores[p], thresholds) === 'sufficient')
    if (!prereqsOk) continue
    plan.push({ outcome: o, score: scores[o.id] ?? null })
    if (plan.length === limit) break
  }
  return plan
}

// ------------------------------------------------------------
// GELİŞİM TAKİBİ: ilk sınav puanı → şimdiki puan (ör. "Döngüler: %0 → %100")
// ------------------------------------------------------------
export function progressChanges(outcomes, firstScores = {}, currentScores = {}) {
  return outcomes
    .filter((o) => firstScores[o.id] !== undefined || currentScores[o.id] !== undefined)
    .map((o) => {
      const first = firstScores[o.id] ?? 0
      const now = currentScores[o.id] ?? first
      return { outcome: o, first, now, diff: now - first }
    })
}

// ------------------------------------------------------------
// YANLIŞLARIM: sınavda yanlış yapılan ya da boş bırakılan sorular.
// Sonraki bir sınavda aynı soru doğru çözülürse listeden düşer.
// correctness: { soruId: true/false } (sınav sisteminden gelir)
// answerKey: { soruId: doğru şık } — sadece demo modda; canlı backend göndermez.
// ------------------------------------------------------------
export function updateMistakes(list, questions, answers, correctness, answerKey = {}, meta = {}) {
  const byId = new Map(list.map((m) => [m.id, m]))
  for (const q of questions) {
    if (!(q.id in correctness)) continue // değerlendirilmeyen soru
    if (correctness[q.id]) {
      byId.delete(q.id)
      continue
    }
    byId.set(q.id, {
      id: q.id,
      outcomeId: q.outcomeId,
      text: q.text,
      options: q.options,
      chosen: answers[q.id] ?? null, // null → boş bırakıldı
      correct: answerKey[q.id] ?? null,
      date: meta.date || new Date().toISOString(),
      exam: meta.exam || '',
    })
  }
  return [...byId.values()]
}

// ------------------------------------------------------------
// ROZETLER: sınav geçmişinden ve şimdiki puanlardan hesaplanır (backend gerekmez).
// history: [{ date, type, scores, summary? }] eskiden yeniye
// ------------------------------------------------------------
export function earnedBadges(outcomes, history, scores, thresholds = defaultThresholds) {
  const ok = (v) => levelOf(v, thresholds) === 'sufficient'
  const first = history[0]?.scores || {}
  const sufficient = outcomes.filter((o) => ok(scores[o.id])).length
  const raised = outcomes.some((o) => !ok(first[o.id]) && ok(scores[o.id]))
  const perfect = history.some((h) => h.summary && h.summary.total > 0 && h.summary.correct === h.summary.total)
  const days = [...new Set(history.map((h) => localDay(h.date)))].sort()
  let streak = days.length ? 1 : 0
  for (let i = 1, run = 1; i < days.length; i++) {
    run = dayDiff(days[i - 1], days[i]) === 1 ? run + 1 : 1
    streak = Math.max(streak, run)
  }
  const all = [
    { id: 'first-exam', icon: '🌱', title: 'İlk adım', text: 'Başlangıç sınavını tamamladın.', earned: history.length > 0 },
    { id: 'first-topic', icon: '⭐', title: 'İlk konu', text: 'Eksik bir konuyu çalışıp yeterli seviyeye çıkardın.', earned: raised },
    { id: 'perfect', icon: '🎯', title: 'Tam isabet', text: 'Bir sınavdaki bütün soruları doğru yaptın.', earned: perfect },
    { id: 'streak3', icon: '🔥', title: '3 gün üst üste', text: 'Üç gün art arda sınav çözdün.', earned: streak >= 3 },
    { id: 'half', icon: '🧭', title: 'Yarı yol', text: 'Konuların en az yarısı yeterli seviyede.', earned: outcomes.length > 0 && sufficient * 2 >= outcomes.length },
    { id: 'all', icon: '🏆', title: 'Ders tamam', text: 'Bütün konular yeterli seviyede.', earned: outcomes.length > 0 && sufficient === outcomes.length },
  ]
  return { badges: all, streak }
}

function localDay(date) {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dayDiff(a, b) {
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)
}

// ------------------------------------------------------------
// MİNİ TEST / TEKRAR SINAVI AÇILABİLİR Mİ?
// Backend kuralı: sadece "review" durumundaki konular (ölçülmüş, eşiğin altında,
// ön koşulları tamam) için tekrar sınavı açılır. Backend durumu varsa ona uyulur;
// yoksa (demo) aynı kural puanlardan hesaplanır. Boş metin = açılabilir.
// ------------------------------------------------------------
export function retestBlockReason(outcome, scores = {}, thresholds = defaultThresholds, statuses = null) {
  const status = statuses?.[outcome.id]?.status
  if (status) {
    if (status === 'review') return ''
    if (status === 'completed') return 'Bu konu zaten tamam.'
    if (status === 'blocked') return 'Önce ön koşul konularını tamamla.'
    return 'Bu konu henüz ölçülmedi; mini test, ölçülmüş ve eksik konularda açılır.'
  }
  if (levelOf(scores[outcome.id], thresholds) === 'sufficient') return 'Bu konu zaten tamam.'
  if (!outcome.prerequisites.every((p) => levelOf(scores[p], thresholds) === 'sufficient')) {
    return 'Önce ön koşul konularını tamamla.'
  }
  if (scores[outcome.id] === undefined) return 'Bu konu henüz ölçülmedi; mini test, ölçülmüş ve eksik konularda açılır.'
  return ''
}
