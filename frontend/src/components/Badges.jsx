// ROZETLER: sınav geçmişinden hesaplanır (backend'de ayrı bir kayıt gerekmez).
// compact: ana sayfada sadece kazanılanlar; tam hali Profil'de (kazanılmayanlar soluk).
import { earnedBadges } from '../api/learningLogic.js'

export default function Badges({ map, history, compact = false, onMore }) {
  // getExamHistory yeniden eskiye döner; rozetler için eskiden yeniye sıralanır
  const ordered = [...history].sort((a, b) => new Date(a.date) - new Date(b.date))
  const { badges, streak } = earnedBadges(map.outcomes, ordered, map.scores, map.thresholds)
  const earned = badges.filter((b) => b.earned)
  const shown = compact ? earned : badges

  return (
    <div className={`card badges ${compact ? 'compact' : ''}`}>
      <div className="badges-head">
        <h3>Rozetlerim</h3>
        <span className="muted small">
          {earned.length} / {badges.length} kazanıldı{streak > 1 ? ` · ${streak} günlük seri` : ''}
        </span>
      </div>
      {compact && earned.length === 0 && <p className="muted small">İlk rozetin başlangıç sınavından sonra gelecek.</p>}
      <ul className="badge-list">
        {shown.map((b) => (
          <li key={b.id} className={b.earned ? 'earned' : 'locked'}>
            <span className="b-icon" aria-hidden="true">
              {b.icon}
            </span>
            <span>
              <b>{b.title}</b>
              <span className="sr-only">{b.earned ? ' (kazanıldı)' : ' (henüz kazanılmadı)'}</span>
              <span className="muted small b-text">{b.text}</span>
            </span>
          </li>
        ))}
      </ul>
      {compact && onMore && (
        <button type="button" className="btn small" onClick={onMore}>
          Tüm rozetler
        </button>
      )}
    </div>
  )
}
