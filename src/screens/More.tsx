import { MORE_SERVICES } from '../data'

export default function More({ push }: { push: (r: any) => void }) {
  return (
    <div className="more">
      <div className="more-hero">
        <h2>Сервисы MetroChat</h2>
        <p>ИИ, подарки, боты и каналы в одном приложении.</p>
      </div>
      <div className="more-grid">
        {MORE_SERVICES.map((s) => (
          <button className="more-card" key={s.key} onClick={() => push({ name: s.key })}>
            <span className="more-icon" style={{ background: s.color }}>
              {s.emoji}
            </span>
            <span className="more-title">{s.title}</span>
            <span className="more-sub">{s.sub}</span>
          </button>
        ))}
      </div>
      <div className="card-note">
        <b>Metro AI</b> — бесплатная нейросеть без ключа. <b>Подарки</b> — валюта «умы», задания и крафт.
        <b> Боты</b> — конструктор «ответ → действие». <b>Каналы</b> — статистика и админы.
      </div>
    </div>
  )
}
