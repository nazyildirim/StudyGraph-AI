// ------------------------------------------------------------
// ÖĞRENME MANTIĞI BİRİM TESTLERİ
// Çalıştırma: npm.cmd test  (ek kütüphane gerekmez, Node'un kendi test aracı)
// ------------------------------------------------------------
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  levelOf,
  scoreByOutcome,
  hasCycle,
  topologicalOrder,
  recommendNext,
  parseQuestionCount,
  studyPlan,
  progressChanges,
  updateMistakes,
  earnedBadges,
  retestBlockReason,
  retestDecision,
  retestScore,
  pickQuestions,
  statusesFromScores,
  recommendationFromStatuses,
  examSummary,
} from './learningLogic.js'
import { outcomes, initialExam, retestQuestions } from './mockData.js'

test('puan seviyeye doğru çevrilir', () => {
  assert.equal(levelOf(70), 'sufficient')
  assert.equal(levelOf(69), 'developing')
  assert.equal(levelOf(40), 'developing')
  assert.equal(levelOf(39), 'missing')
  assert.equal(levelOf(undefined), 'unknown')
  assert.equal(levelOf(60, { sufficient: 60, developing: 30 }), 'sufficient')
})

test('aynı cevaplar her zaman aynı puanı verir (deterministik)', () => {
  const answers = { q1: 0, q2: 1, q3: 0, q4: 1 }
  const a = scoreByOutcome(initialExam, answers)
  const b = scoreByOutcome(initialExam, answers)
  assert.deepEqual(a, b)
  assert.equal(a.k1, 67) // 3 sorudan 2 doğru
  assert.equal(a.k3, 0)
})

test('örnek ön koşul grafiğinde döngü yok', () => {
  assert.equal(hasCycle(outcomes), false)
})

test('döngü oluşturan bağlantı tespit edilir', () => {
  const withCycle = outcomes.map((o) => (o.id === 'k1' ? { ...o, prerequisites: ['k5'] } : o))
  assert.equal(hasCycle(withCycle), true)
})

test('topolojik sırada her konu ön koşullarından sonra gelir', () => {
  const order = topologicalOrder(outcomes).map((o) => o.id)
  for (const o of outcomes) {
    for (const p of o.prerequisites) {
      assert.ok(order.indexOf(p) < order.indexOf(o.id), `${p} ${o.id}'den önce olmalı`)
    }
  }
})

test('dokümandaki senaryo: önce iç içe döngüler önerilir', () => {
  const scores = { k1: 90, k2: 80, k3: 30, k4: 20, k5: 25 }
  const rec = recommendNext(outcomes, scores)
  assert.equal(rec.outcome.id, 'k3')
})

test('ön koşulu eksik ileri konu önerilmez', () => {
  const scores = { k1: 90, k2: 80, k3: 30, k4: 20, k5: 25 }
  const rec = recommendNext(outcomes, scores)
  assert.notEqual(rec.outcome.id, 'k5') // Bubble Sort'un ön koşulları eksik
  assert.notEqual(rec.outcome.id, 'k4')
})

test('her şey yeterliyse öneri yok', () => {
  const scores = { k1: 100, k2: 100, k3: 100, k4: 100, k5: 100 }
  assert.equal(recommendNext(outcomes, scores), null)
})

test('tekrar sınavı karar kuralı', () => {
  assert.equal(retestDecision(0).type, 'alternative')
  assert.equal(retestDecision(2).type, 'alternative')
  assert.equal(retestDecision(3).type, 'practice')
  assert.equal(retestDecision(4).type, 'next')
  assert.equal(retestDecision(5).type, 'next')
})

test('kolay sınavda tam başarı konuyu "yeterli" yapmaz', () => {
  const r = retestScore(5, 5, 'easy')
  assert.equal(r.capped, true)
  assert.equal(r.score, 69)
  assert.equal(levelOf(r.score), 'developing')
})

test('orta ve zor sınavda puan sınırlanmaz', () => {
  assert.deepEqual(retestScore(4, 5, 'medium'), { score: 80, raw: 80, capped: false })
  assert.equal(retestScore(10, 10, 'hard').score, 100)
  assert.equal(retestScore(2, 5, 'easy').capped, false) // zaten yeterli değil
})

test('istenen zorlukta ve sayıda soru seçilir', () => {
  const pool = retestQuestions.k3
  const hard = pickQuestions(pool, 'hard', 3)
  assert.equal(hard.length, 3)
  assert.ok(hard.every((q) => q.difficulty === 'hard'))
  assert.equal(pickQuestions(pool, 'hard', 10).length, 3) // havuzda 3 zor soru var
  const mixed = pickQuestions(pool, 'mixed', 3)
  assert.deepEqual(mixed.map((q) => q.difficulty).sort(), ['easy', 'hard', 'medium'])
  assert.equal(new Set(pickQuestions(pool, 'mixed', 10).map((q) => q.id)).size, 10) // tekrar eden soru yok
})

test('backend durum kuralının kopyası: completed / review / study / blocked', () => {
  const order = ['k1', 'k2', 'k3', 'k4', 'k5']
  const st = statusesFromScores(outcomes, { k1: 100, k2: 100, k3: 33 }, 70, order)
  assert.equal(st.k1.status, 'completed')
  assert.equal(st.k3.status, 'review')
  assert.equal(st.k4.status, 'blocked')
  assert.deepEqual(st.k4.missing, ['k3'])
  const st2 = statusesFromScores(outcomes, { k1: 100, k2: 100, k3: 100 }, 70, order)
  assert.equal(st2.k4.status, 'study') // ön koşul tamam, henüz ölçülmedi
})

test('backend durumlarından öneri çıkarılır', () => {
  const order = ['k1', 'k2', 'k3', 'k4', 'k5']
  const st = statusesFromScores(outcomes, { k1: 100, k2: 100, k3: 33 }, 70, order)
  const rec = recommendationFromStatuses(outcomes, st, order)
  assert.equal(rec.outcome.id, 'k3')
  assert.deepEqual(rec.blockedTopics, ['Zaman Karmaşıklığı', 'Bubble Sort']) // ikisinin de doğrudan ön koşulu k3
})

test('sınav özeti: toplam ve kazanım bazında doğru/yanlış/boş', () => {
  const s = examSummary([
    { outcomeId: 'k1', result: 'correct' },
    { outcomeId: 'k1', result: 'wrong' },
    { outcomeId: 'k2', result: 'blank' },
    { outcomeId: 'k2', result: 'correct' },
  ])
  assert.equal(s.total, 4)
  assert.equal(s.correct, 2)
  assert.equal(s.wrong, 1)
  assert.equal(s.blank, 1)
  assert.equal(s.score, 50)
  assert.deepEqual(s.byOutcome.k1, { correct: 1, wrong: 1, blank: 0, total: 2, score: 50 })
  assert.equal(s.byOutcome.k2.blank, 1)
})

test('Diğer soru sayısı: 1 ile 50 arasında tam sayı olmalı', () => {
  assert.deepEqual(parseQuestionCount('12'), { count: 12, error: '' })
  assert.equal(parseQuestionCount('0').count, null)
  assert.equal(parseQuestionCount('51').count, null)
  assert.equal(parseQuestionCount('abc').count, null)
  assert.equal(parseQuestionCount('7.5').count, null)
})

test('çalışma planı: sadece ön koşulları tamam olan eksik konular, öneriyle aynı sırada', () => {
  const scores = { k1: 90, k2: 50, k3: 30, k4: 20, k5: 25 }
  const plan = studyPlan(outcomes, scores)
  assert.equal(plan[0].outcome.id, recommendNext(outcomes, scores).outcome.id)
  for (const p of plan) {
    assert.ok((scores[p.outcome.id] ?? 0) < 70)
    assert.ok(p.outcome.prerequisites.every((id) => (scores[id] ?? 0) >= 70))
  }
})

test('gelişim takibi: ilk sınav → şimdi farkı', () => {
  const o = [{ id: 'a', name: 'A', prerequisites: [] }, { id: 'b', name: 'B', prerequisites: [] }]
  const rows = progressChanges(o, { a: 0, b: 50 }, { a: 100 })
  assert.deepEqual(rows.map((r) => [r.first, r.now, r.diff]), [[0, 100, 100], [50, 50, 0]])
})

test('yanlışlarım: yanlış ve boşlar eklenir, sonra doğru çözülen düşer', () => {
  const qs = [
    { id: 'q1', outcomeId: 'k1', text: 'S1', options: ['a', 'b'] },
    { id: 'q2', outcomeId: 'k1', text: 'S2', options: ['a', 'b'] },
    { id: 'q3', outcomeId: 'k2', text: 'S3', options: ['a', 'b'] },
  ]
  let list = updateMistakes([], qs, { q1: 0, q2: 1 }, { q1: true, q2: false, q3: false })
  assert.deepEqual(list.map((m) => [m.id, m.chosen]), [['q2', 1], ['q3', null]])
  list = updateMistakes(list, [qs[1]], { q2: 0 }, { q2: true })
  assert.deepEqual(list.map((m) => m.id), ['q3'])
  assert.equal(updateMistakes(list, qs, {}, {}).length, 1) // değerlendirilmeyen soru listeyi değiştirmez
})

test('rozetler: ilk sınav, ilk konu, tam isabet ve 3 gün seri', () => {
  const o = [{ id: 'a' }, { id: 'b' }]
  const history = [
    { date: '2026-11-27T10:00:00', scores: { a: 0, b: 80 }, summary: { correct: 3, total: 6 } },
    { date: '2026-11-28T10:00:00', scores: { a: 50, b: 80 }, summary: { correct: 2, total: 5 } },
    { date: '2026-11-29T10:00:00', scores: { a: 100, b: 80 }, summary: { correct: 5, total: 5 } },
  ]
  const { badges, streak } = earnedBadges(o, history, { a: 100, b: 80 })
  const got = Object.fromEntries(badges.map((b) => [b.id, b.earned]))
  assert.equal(streak, 3)
  assert.deepEqual(got, { 'first-exam': true, 'first-topic': true, perfect: true, streak3: true, half: true, all: true })
  const none = earnedBadges(o, [], {})
  assert.ok(none.badges.every((b) => !b.earned))
})

test('mini test: backend durumu varsa ona uyulur, yoksa puanlardan aynı kural', () => {
  const o = { id: 'k3', prerequisites: ['k1'] }
  assert.equal(retestBlockReason(o, {}, undefined, { k3: { status: 'review' } }), '')
  assert.match(retestBlockReason(o, { k3: 20, k1: 90 }, undefined, { k3: { status: 'study' } }), /ölçülmedi/)
  assert.match(retestBlockReason(o, {}, undefined, { k3: { status: 'blocked' } }), /ön koşul/)
  assert.match(retestBlockReason(o, {}, undefined, { k3: { status: 'completed' } }), /tamam/)
  assert.equal(retestBlockReason(o, { k1: 90, k3: 30 }), '')
  assert.match(retestBlockReason(o, { k1: 90 }), /ölçülmedi/)
  assert.match(retestBlockReason(o, { k1: 50, k3: 30 }), /ön koşul/)
  assert.match(retestBlockReason(o, { k1: 90, k3: 80 }), /tamam/)
})
