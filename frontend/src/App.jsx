// ------------------------------------------------------------
// ANA UYGULAMA
// Hangi ekranın gösterileceğine burası karar verir.
// Öğrenci akışı: Giriş → Ana sayfa → Başlangıç sınavı → Sonuç → Harita → Çalış → Tekrar sınavı → Harita
// Öğrencinin diğer ekranları: Ders Notları, Sonuçlarım, Profil
// ------------------------------------------------------------
import { useEffect, useState } from 'react'
import './App.css'
import { logout, getCourses } from './api/api.js'
import { clearChats } from './chatStore.js'
import { setMistakeOwner } from './mistakesStore.js'
import Header from './components/Header.jsx'
import LoginPage from './pages/LoginPage.jsx'
import CoursesPage from './pages/CoursesPage.jsx'
import ExamPage from './pages/ExamPage.jsx'
import MapPage from './pages/MapPage.jsx'
import StudyPage from './pages/StudyPage.jsx'
import RetestPage from './pages/RetestPage.jsx'
import InstructorPage from './pages/InstructorPage.jsx'
import AdminPage from './pages/AdminPage.jsx'
import HomePage from './pages/HomePage.jsx'
import NotesPage from './pages/NotesPage.jsx'
import ResultsPage from './pages/ResultsPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import MistakesPage from './pages/MistakesPage.jsx'
import Tour from './components/Tour.jsx'
import { applyTheme, initialTheme } from './theme.js'

const DEFAULT_COURSE = { id: 1, code: 'BİM201', name: 'Algoritma Analizi' }

// Girişten sonra açılan ilk sayfa (role göre)
const firstPageOf = (u) => ({ instructor: 'instructor', admin: 'admin' })[u.role] || 'home'

// Adres çubuğunda görünen Türkçe sayfa adları
const pageSlugs = {
  login: 'giris',
  home: 'ana-sayfa',
  map: 'harita',
  study: 'calis',
  notes: 'notlar',
  results: 'sonuclarim',
  mistakes: 'yanlislarim',
  courses: 'dersler',
  exam: 'baslangic-sinavi',
  retest: 'tekrar-sinavi',
  profile: 'profil',
  instructor: 'akademisyen',
  admin: 'yonetim',
}

export default function App() {
  const [user, setUser] = useState(null) // giriş yapan kullanıcı
  const [page, setPage] = useState('login') // gösterilen ekran
  const [course, setCourse] = useState(DEFAULT_COURSE) // seçili ders
  const [outcome, setOutcome] = useState(null) // çalışılan konu
  const [notice, setNotice] = useState('') // giriş ekranında gösterilecek mesaj
  const [prompt, setPrompt] = useState('') // asistana hazır yazılmış soru (Ders Notları'ndan)
  const [notesTopic, setNotesTopic] = useState('') // Ders Notları açılınca seçili gelecek konu
  const [retestCount, setRetestCount] = useState(null) // mini test için hazır soru sayısı
  const [theme, setTheme] = useState(initialTheme) // açık / karanlık tema
  const [showTour, setShowTour] = useState(false) // ilk giriş rehberi

  useEffect(() => applyTheme(theme), [theme])

  function tourKey(u) {
    return `studygraph-rehber:${String(u?.email || u?.id || u?.name || '').toLowerCase()}`
  }

  // Rehber her öğrenciye bir kez kendiliğinden gösterilir (Profil'den tekrar açılabilir)
  function maybeShowTour(u) {
    if (u.role !== 'student') return
    let seen = false
    try {
      seen = window.localStorage.getItem(tourKey(u)) === '1'
    } catch {
      seen = false
    }
    if (!seen) setShowTour(true)
  }

  function closeTour() {
    setShowTour(false)
    try {
      window.localStorage.setItem(tourKey(user), '1')
    } catch {
      // depolama kapalı: rehber bir sonraki girişte yine görünür
    }
  }

  // Canlı modda token süresi dolarsa (401) girişe dön
  useEffect(() => {
    const onExpired = () => {
      clearChats()
      setUser(null)
      setOutcome(null)
      setPage('login')
      window.history.replaceState({ page: 'login' }, '', '#giris')
      setNotice('Oturumun sona erdi, lütfen tekrar giriş yap.')
    }
    window.addEventListener('studygraph:unauthorized', onExpired)
    return () => window.removeEventListener('studygraph:unauthorized', onExpired)
  }, [])

  function go(next, { replace = false } = {}) {
    if (next === 'notes') setNotesTopic('')
    showPage(next, { replace })
  }

  // TARAYICININ GERİ / İLERİ TUŞLARI
  // Her sayfa değişimi tarayıcı geçmişine yazılır; böylece geri tuşu uygulamadan çıkmak yerine
  // bir önceki ekrana döner. (Adres çubuğunda #harita gibi bir ek görünür.)
  function showPage(next, { replace = false, notesTopic = '' } = {}) {
    setPage(next)
    const state = { page: next, notesTopic }
    const url = '#' + (pageSlugs[next] || next)
    if (replace) window.history.replaceState(state, '', url)
    else if (window.history.state?.page !== next || window.history.state?.notesTopic !== notesTopic) {
      window.history.pushState(state, '', url)
    }
    focusMain()
  }

  // Açılışta: giriş ekranı geçmişin ilk kaydı olsun
  useEffect(() => {
    window.history.replaceState({ page: 'login' }, '', '#giris')
  }, [])

  useEffect(() => {
    const onPop = (e) => {
      const target = e.state?.page
      if (!user) {
        // Çıkış yapılmışsa geri tuşu eski sayfalara götürmez, giriş ekranında kalınır
        window.history.replaceState({ page: 'login' }, '', '#giris')
        setPage('login')
        return
      }
      if (!target || target === 'login') {
        // Girişten önceki kayda dönülmesin: oturum açıkken giriş ekranı gösterilmez
        const first = firstPageOf(user)
        window.history.pushState({ page: first, notesTopic: '' }, '', '#' + (pageSlugs[first] || first))
        setPage(first)
        return
      }
      setShowTour(false)
      if (target === 'notes') setNotesTopic(e.state.notesTopic || '')
      setPage(target)
      focusMain()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [user])

  // Ekran okuyucu ve klavye kullanıcıları için: sayfa değişince odak yeni içeriğe geçer
  function focusMain() {
    window.scrollTo(0, 0)
    requestAnimationFrame(() => {
      // Açık bir pencere (ör. ilk giriş rehberi) varsa odak onda kalır
      if (document.querySelector('[aria-modal="true"]')) return
      document.getElementById('main')?.focus({ preventScroll: true })
    })
  }

  // Bir konuyu çalışmaya git (isteğe bağlı hazır soruyla)
  function study(o, question = '') {
    if (o) setOutcome(o)
    setPrompt(question)
    go('study')
  }

  // Bir konunun çalışma seçenekleri (harita ve ana sayfadaki çalışma planı)
  const topicActions = {
    notes: (o) => {
      setNotesTopic(o.id)
      showPage('notes', { notesTopic: o.id }) // go('notes') konu seçimini sıfırlar, burada sıfırlanmamalı
    },
    ask: (o) => study(o),
    miniTest: (o) => {
      setOutcome(o)
      setRetestCount(5)
      go('retest')
    },
  }

  if (!user) {
    return (
      <LoginPage
        notice={notice}
        onLogin={(u) => {
          setNotice('')
          setMistakeOwner(u.email || u.id || u.name)
          setUser(u)
          maybeShowTour(u)
          if (u.role !== 'student') return go(firstPageOf(u))
          // Öğrenci: kayıtlı olduğu bir dersle başlar; hiç kaydı yoksa ders listesine gider
          getCourses()
            .then((cs) => {
              const mine = cs.filter((c) => c.enrolled !== false && c.active)
              if (!mine.length) return go('courses')
              setCourse((cur) => mine.find((c) => c.id === cur.id) || mine[0])
              go('home')
            })
            .catch(() => go('home'))
        }}
      />
    )
  }

  let content
  switch (page) {
    case 'courses':
      content = (
        <CoursesPage
          onSelectCourse={(c) => {
            setCourse(c)
            go('home')
          }}
        />
      )
      break
    case 'exam':
      content = <ExamPage course={course} onFinished={() => go('map')} go={go} />
      break
    case 'home':
      content = <HomePage user={user} course={course} go={go} onStudy={(o) => study(o)} actions={topicActions} />
      break
    case 'map':
      content = <MapPage course={course} go={go} onStudy={(o) => study(o)} actions={topicActions} />
      break
    case 'study':
      content = (
        <StudyPage
          course={course}
          outcome={outcome}
          setOutcome={setOutcome}
          go={go}
          initialPrompt={prompt}
          onPromptUsed={() => setPrompt('')}
        />
      )
      break
    case 'notes':
      content = <NotesPage course={course} onAsk={(o, q) => study(o, q)} initialTopic={notesTopic} key={`notes-${notesTopic}`} />
      break
    case 'results':
      content = <ResultsPage course={course} go={go} />
      break
    case 'mistakes':
      content = <MistakesPage course={course} go={go} actions={topicActions} onAsk={(o, q) => study(o, q)} />
      break
    case 'profile':
      content = (
        <ProfilePage onUpdated={(p) => setUser((u) => ({ ...u, ...p }))} onShowTour={() => setShowTour(true)} course={course} />
      )
      break
    case 'retest':
      content = <RetestPage course={course} outcome={outcome} go={go} initialCount={retestCount} onCountUsed={() => setRetestCount(null)} />
      break
    case 'instructor':
      content = <InstructorPage />
      break
    case 'admin':
      content = <AdminPage currentUser={user} />
      break
    default:
      content = <p>Sayfa bulunamadı.</p>
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        İçeriğe geç
      </a>
      <Header
        user={user}
        page={page}
        go={go}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onLogout={() => {
          logout()
          clearChats()
          setShowTour(false)
          setUser(null)
          setOutcome(null)
          go('login', { replace: true })
        }}
      />
      <main className="container" id="main" tabIndex={-1}>
        {content}
      </main>
      {showTour && <Tour onClose={closeTour} go={go} />}
    </div>
  )
}
