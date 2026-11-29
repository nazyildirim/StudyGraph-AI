// ------------------------------------------------------------
// ANA UYGULAMA
// Hangi ekranın gösterileceğine burası karar verir.
// Öğrenci akışı: Giriş → Ana sayfa → Başlangıç sınavı → Sonuç → Harita → Çalış → Tekrar sınavı → Harita
// Öğrencinin diğer ekranları: Ders Notları, Sonuçlarım, Profil
// ------------------------------------------------------------
import { useEffect, useState } from 'react'
import './App.css'
import { logout, getCourses } from './api/api.js'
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

const DEFAULT_COURSE = { id: 1, code: 'BİM201', name: 'Algoritma Analizi' }

export default function App() {
  const [user, setUser] = useState(null) // giriş yapan kullanıcı
  const [page, setPage] = useState('login') // gösterilen ekran
  const [course, setCourse] = useState(DEFAULT_COURSE) // seçili ders
  const [outcome, setOutcome] = useState(null) // çalışılan konu
  const [notice, setNotice] = useState('') // giriş ekranında gösterilecek mesaj
  const [prompt, setPrompt] = useState('') // asistana hazır yazılmış soru (Ders Notları'ndan)
  const [notesTopic, setNotesTopic] = useState('') // Ders Notları açılınca seçili gelecek konu
  const [retestCount, setRetestCount] = useState(null) // mini test için hazır soru sayısı

  // Canlı modda ilk dersi varsayılan yap
  useEffect(() => {
    getCourses().then((cs) => cs[0] && setCourse((c) => (cs.some((x) => x.id === c.id) ? c : cs[0])))
  }, [])

  // Canlı modda token süresi dolarsa (401) girişe dön
  useEffect(() => {
    const onExpired = () => {
      setUser(null)
      setOutcome(null)
      setPage('login')
      setNotice('Oturumun sona erdi, lütfen tekrar giriş yap.')
    }
    window.addEventListener('studygraph:unauthorized', onExpired)
    return () => window.removeEventListener('studygraph:unauthorized', onExpired)
  }, [])

  function go(next) {
    if (next === 'notes') setNotesTopic('')
    setPage(next)
    window.scrollTo(0, 0)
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
      setPage('notes') // go('notes') konu seçimini sıfırlar, burada sıfırlanmamalı
      window.scrollTo(0, 0)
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
          setUser(u)
          go({ instructor: 'instructor', admin: 'admin' }[u.role] || 'home')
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
    case 'profile':
      content = <ProfilePage onUpdated={(p) => setUser((u) => ({ ...u, ...p }))} />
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
      <Header
        user={user}
        page={page}
        go={go}
        onLogout={() => {
          logout()
          setUser(null)
          setOutcome(null)
          go('login')
        }}
      />
      <main className="container">{content}</main>
    </div>
  )
}
