// Yanlışlarım listesi: öğrencinin kendi tarayıcısında, kullanıcıya ve derse göre saklanır.
// Backend'de böyle bir kayıt olmadığı için liste sadece bu cihazda tutulur.
// Tarayıcı depolaması kapalıysa liste oturum boyunca bellekte durur.
import { updateMistakes } from './api/learningLogic.js'

let owner = 'misafir'
const memory = new Map()

export function setMistakeOwner(userKey) {
  owner = String(userKey || 'misafir').toLowerCase()
}

const storageKey = (courseId) => `studygraph-yanlislar:${owner}:${courseId}`

export function getMistakes(courseId) {
  const key = storageKey(courseId)
  try {
    const raw = window.localStorage.getItem(key)
    if (raw) return JSON.parse(raw)
  } catch {
    // depolama kapalı ya da bozuk kayıt: bellektekini kullan
  }
  return memory.get(key) || []
}

function save(courseId, list) {
  const key = storageKey(courseId)
  memory.set(key, list)
  try {
    window.localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // depolama kapalı: sadece bellekte kalır
  }
}

// Sınav teslim edilince çağrılır (başlangıç ya da tekrar sınavı)
export function recordExam(courseId, questions, answers, result, exam) {
  if (!result?.correctness) return
  const list = updateMistakes(getMistakes(courseId), questions, answers, result.correctness, result.answerKey, {
    exam,
    date: new Date().toISOString(),
  })
  save(courseId, list)
}

export function removeMistake(courseId, id) {
  save(
    courseId,
    getMistakes(courseId).filter((m) => m.id !== id),
  )
}
