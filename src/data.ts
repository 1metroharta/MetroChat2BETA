export type Status = { label: string; color: string }

export const STATUSES: Status[] = [
  { label: 'В сети', color: '#2ecc71' },
  { label: 'Не в сети', color: '#95a5a6' },
  { label: 'Занят', color: '#e74c3c' },
  { label: 'Не беспокоить', color: '#e74c3c' },
  { label: 'На встрече', color: '#e67e22' },
  { label: 'В отпуске', color: '#3498db' },
  { label: 'Сплю', color: '#7f5af0' },
  { label: 'Работаю', color: '#e67e22' },
  { label: 'Учусь', color: '#3498db' },
  { label: 'За рулём', color: '#e67e22' },
  { label: 'На тренировке', color: '#e74c3c' },
  { label: 'Отдыхаю', color: '#2ecc71' },
  { label: 'Слушаю музыку', color: '#9b59b6' },
  { label: 'Смотрю фильм', color: '#9b59b6' },
  { label: 'Читаю книгу', color: '#3498db' },
  { label: 'Готовлю', color: '#e67e22' },
  { label: 'Путешествую', color: '#3498db' },
  { label: 'На прогулке', color: '#2ecc71' },
  { label: 'В кафе', color: '#e67e22' },
  { label: 'Ем', color: '#e67e22' },
  { label: 'Пью кофе', color: '#e67e22' },
  { label: 'Болею', color: '#95a5a6' },
  { label: 'На учёбе', color: '#3498db' },
  { label: 'На работе', color: '#e67e22' },
  { label: 'Творю', color: '#9b59b6' },
  { label: 'Думаю', color: '#9b59b6' },
  { label: 'Играю', color: '#7f5af0' },
  { label: 'Пишу код', color: '#2ecc71' },
  { label: 'Только по делу', color: '#e67e22' },
  { label: 'Срочно — звоните', color: '#e74c3c' },
  { label: 'На обеде', color: '#e67e22' },
  { label: 'На переговорах', color: '#e67e22' },
  { label: 'Уже сплю', color: '#7f5af0' },
  { label: 'Доброе утро', color: '#2ecc71' },
  { label: 'Хорошего дня', color: '#2ecc71' },
  { label: 'Настроение топ', color: '#2ecc71' },
  { label: 'Грущу', color: '#3498db' },
  { label: 'Медитирую', color: '#7f5af0' },
  { label: 'На море', color: '#3498db' },
  { label: 'В дороге', color: '#e67e22' },
  { label: 'Дома', color: '#2ecc71' },
  { label: 'У друзей', color: '#9b59b6' },
  { label: 'На концерте', color: '#9b59b6' },
  { label: 'В кино', color: '#9b59b6' },
  { label: 'На спорте', color: '#e74c3c' },
  { label: 'На связи', color: '#2ecc71' },
  { label: 'Без звука', color: '#95a5a6' },
  { label: 'В игре', color: '#7f5af0' },
  { label: 'Настроен серьёзно', color: '#e74c3c' },
  { label: 'Хочу общаться', color: '#2ecc71' },
]

export type Gift = { id: string; emoji: string; name: string; price: number; rarity: 'common' | 'rare' | 'epic' | 'legendary' }

const giftRows: [string, string, number][] = [
  ['🧸', 'Мишка', 50],
  ['🌹', 'Роза', 60],
  ['💌', 'Письмо', 70],
  ['🎈', 'Шарик', 80],
  ['🍬', 'Конфета', 90],
  ['☕', 'Кофе', 100],
  ['🧁', 'Капкейк', 110],
  ['🍕', 'Пицца', 130],
  ['🍔', 'Бургер', 140],
  ['🍦', 'Мороженое', 150],
  ['🍰', 'Торт', 170],
  ['🎂', 'Торт со свечами', 190],
  ['🌻', 'Подсолнух', 210],
  ['💐', 'Букет', 240],
  ['🍫', 'Шоколад', 260],
  ['🥤', 'Напиток', 280],
  ['🍿', 'Попкорн', 300],
  ['🎁', 'Подарочная коробка', 320],
  ['🎀', 'Бант', 340],
  ['🕯️', 'Свеча', 360],
  ['🌸', 'Сакура', 380],
  ['🦋', 'Бабочка', 400],
  ['🐱', 'Котёнок', 430],
  ['🐶', 'Щенок', 450],
  ['🐰', 'Кролик', 470],
  ['🦊', 'Лисёнок', 500],
  ['🐼', 'Панда', 530],
  ['🦄', 'Единорог', 560],
  ['🐉', 'Дракончик', 600],
  ['👻', 'Призрак', 630],
  ['🤖', 'Робот', 660],
  ['👽', 'Пришелец', 700],
  ['🎮', 'Геймпад', 730],
  ['🎧', 'Наушники', 760],
  ['📱', 'Смартфон', 800],
  ['💻', 'Ноутбук', 850],
  ['📷', 'Камера', 900],
  ['🎸', 'Гитара', 950],
  ['🎹', 'Пианино', 1000],
  ['📚', 'Книги', 1050],
  ['⭐', 'Звезда', 1100],
  ['🌙', 'Луна', 1150],
  ['☀️', 'Солнце', 1200],
  ['🌈', 'Радуга', 1250],
  ['❄️', 'Снежинка', 1300],
  ['🔥', 'Огонь', 1400],
  ['⚡', 'Молния', 1500],
  ['💎', 'Алмаз', 1700],
  ['👑', 'Корона', 1900],
  ['🏆', 'Кубок', 2100],
]

export const GIFTS: Gift[] = giftRows.map(([emoji, name, price], i) => ({
  id: 'gift_' + (i + 1),
  emoji,
  name,
  price,
  rarity: price >= 1100 ? 'legendary' : price >= 660 ? 'epic' : price >= 300 ? 'rare' : 'common',
}))

export const giftById = (id: string) => GIFTS.find((g) => g.id === id)

export type Task = { id: string; title: string; subject: string; reward: number }

const TASK_POOL: [string, string][] = [
  ['Зарядка', 'Сделай 15 приседаний и 10 наклонов.'],
  ['Вода', 'Выпей стакан воды и запиши, сколько выпил за день.'],
  ['Мозг', 'Реши 5 примеров на сложение двузначных чисел.'],
  ['Творчество', 'Нарисуй 3 простые фигуры и подпиши их.'],
  ['Память', 'Выучи 5 новых слов на английском.'],
  ['Чтение', 'Прочитай 2 страницы любой книги.'],
  ['Порядок', 'Убери 5 предметов на свои места.'],
  ['Движение', 'Пройди 1000 шагов.'],
  ['Общение', 'Напиши доброе сообщение другу.'],
  ['Дыхание', 'Сделай 10 медленных вдохов и выдохов.'],
  ['Логика', 'Найди закономерность: 2, 4, 8, 16, ?'],
  ['Кухня', 'Помоги с готовкой или убери со стола.'],
  ['Благодарность', 'Запиши 3 вещи, за которые ты благодарен.'],
  ['Фокус', 'Поработай 10 минут без телефона.'],
]

// Deterministic 5 tasks per day per user, so the "daily" set is stable.
export function dailyTasks(seed: string, date = new Date()): Task[] {
  const key = `${seed}-${date.toISOString().slice(0, 10)}`
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  const pool = [...TASK_POOL]
  const out: Task[] = []
  for (let i = 0; i < 5; i++) {
    h = (h * 1103515245 + 12345) >>> 0
    const idx = h % pool.length
    const [subject, title] = pool.splice(idx, 1)[0]
    out.push({ id: `${key}-${i}`, subject, title, reward: 25 })
  }
  return out
}

export const todayKey = (d = new Date()) => d.toISOString().slice(0, 10)

export const MORE_SERVICES = [
  { key: 'ai', title: 'Metro AI', sub: 'Бесплатный чат с нейросетью', emoji: '🤖', color: '#6c5ce7' },
  { key: 'gifts', title: 'Подарки', sub: 'Умы, крафт и подарки', emoji: '🎁', color: '#e84393' },
  { key: 'bots', title: 'Боты', sub: 'Конструктор ботов', emoji: '🧩', color: '#00b894' },
  { key: 'channels', title: 'Каналы', sub: 'Статистика и админы', emoji: '📣', color: '#0984e3' },
  { key: 'verify', title: 'Верификация', sub: 'Галочка для профиля', emoji: '✅', color: '#fdcb6e' },
]
