// Asistan sohbetlerini oturum boyunca saklar (sadece bellekte).
// Öğrenci başka sayfaya geçip dönünce sohbet kaybolmaz; her konunun kendi sohbeti vardır.
// Cevap beklenirken sayfa değişse bile gelen cevap kaydedilir.
// Çıkış yapınca hepsi silinir (clearChats). Tarayıcı yenilenince de silinir:
// sohbet içeriği cihazda kalıcı olarak tutulmaz.

const chats = new Map() // anahtar → mesaj listesi
const pending = new Set() // cevap beklenen sohbetler
const listeners = new Set()

export const chatKey = (courseId, outcomeId) => `${courseId}:${outcomeId || '-'}`

export function getChat(key) {
  return chats.get(key) || []
}

export function isPending(key) {
  return pending.has(key)
}

function notify(key) {
  for (const f of listeners) f(key)
}

export function appendChat(key, message) {
  chats.set(key, [...getChat(key), message])
  notify(key)
}

export function setPending(key, value) {
  if (value) pending.add(key)
  else pending.delete(key)
  notify(key)
}

export function clearChat(key) {
  chats.delete(key)
  notify(key)
}

export function clearChats() {
  chats.clear()
  pending.clear()
}

export function subscribe(f) {
  listeners.add(f)
  return () => listeners.delete(f)
}
