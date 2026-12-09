export type DeviceInfo = { device: string; os: string; browser: string }

export function deviceInfo(): DeviceInfo {
  const ua = navigator.userAgent
  const os = /Windows/i.test(ua)
    ? 'Windows'
    : /Macintosh|Mac OS X/i.test(ua)
    ? 'macOS'
    : /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Неизвестно'
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /OPR\//i.test(ua)
    ? 'Opera'
    : /Firefox\//i.test(ua)
    ? 'Firefox'
    : /Chrome\//i.test(ua)
    ? 'Chrome'
    : /Safari\//i.test(ua)
    ? 'Safari'
    : 'Браузер'
  const mobile = /Mobi|Android|iPhone/i.test(ua)
  const device = mobile ? (os === 'iOS' ? 'iPhone' : 'Телефон') : 'Компьютер'
  return { device, os, browser }
}

export function mailProvider(email: string) {
  const domain = email.split('@')[1]?.toLowerCase() || ''
  if (domain.includes('gmail') || domain.includes('googlemail'))
    return { name: 'Gmail', url: 'https://mail.google.com/', emoji: '📧', color: '#ea4335' }
  if (domain.includes('yandex')) return { name: 'Яндекс Почта', url: 'https://mail.yandex.ru/', emoji: '🟡', color: '#fc3f1d' }
  if (domain.includes('mail.ru') || domain.includes('bk.ru') || domain.includes('inbox.ru'))
    return { name: 'Mail.ru', url: 'https://e.mail.ru/inbox/', emoji: '📨', color: '#005ff9' }
  if (domain.includes('outlook') || domain.includes('hotmail') || domain.includes('live') || domain.includes('msn'))
    return { name: 'Outlook', url: 'https://outlook.live.com/mail/', emoji: '📬', color: '#0078d4' }
  if (domain.includes('icloud') || domain.includes('me.com'))
    return { name: 'iCloud Mail', url: 'https://www.icloud.com/mail', emoji: '', color: '#0b84ff' }
  if (domain.includes('yahoo')) return { name: 'Yahoo', url: 'https://mail.yahoo.com/', emoji: '📮', color: '#6001d2' }
  if (domain.includes('rambler')) return { name: 'Rambler', url: 'https://mail.rambler.ru/', emoji: '📭', color: '#3b82f6' }
  return { name: 'Почта', url: 'https://' + domain, emoji: '✉️', color: '#64748b' }
}

/* “Знали ли вы?” — facts about the birthday */
export const ZODIAC: { name: string; emoji: string; from: [number, number]; to: [number, number] }[] = [
  { name: 'Козерог', emoji: '♑', from: [12, 22], to: [1, 19] },
  { name: 'Водолей', emoji: '♒', from: [1, 20], to: [2, 18] },
  { name: 'Рыбы', emoji: '♓', from: [2, 19], to: [3, 20] },
  { name: 'Овен', emoji: '♈', from: [3, 21], to: [4, 19] },
  { name: 'Телец', emoji: '♉', from: [4, 20], to: [5, 20] },
  { name: 'Близнецы', emoji: '♊', from: [5, 21], to: [6, 20] },
  { name: 'Рак', emoji: '♋', from: [6, 21], to: [7, 22] },
  { name: 'Лев', emoji: '♌', from: [7, 23], to: [8, 22] },
  { name: 'Дева', emoji: '♍', from: [8, 23], to: [9, 22] },
  { name: 'Весы', emoji: '♎', from: [9, 23], to: [10, 22] },
  { name: 'Скорпион', emoji: '♏', from: [10, 23], to: [11, 21] },
  { name: 'Стрелец', emoji: '♐', from: [11, 22], to: [12, 21] },
]

export function zodiacFor(month: number, day: number) {
  for (const z of ZODIAC) {
    const [fm, fd] = z.from
    const [tm, td] = z.to
    if (fm <= tm ? (month === fm && day >= fd) || (month === tm && day <= td) : (month === fm && day >= fd) || (month === tm && day <= td))
      return z
  }
  return ZODIAC[0]
}

export function daysToBirthday(birthday: string) {
  const d = new Date(birthday)
  if (isNaN(d.getTime())) return { days: 0, age: 0 }
  const today = new Date()
  let next = new Date(today.getFullYear(), d.getMonth(), d.getDate())
  const today0 = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (next < today0) next = new Date(today.getFullYear() + 1, d.getMonth(), d.getDate())
  const days = Math.round((next.getTime() - today0.getTime()) / 86400000)
  let age = today.getFullYear() - d.getFullYear()
  if (today.getMonth() < d.getMonth() || (today.getMonth() === d.getMonth() && today.getDate() < d.getDate())) age--
  return { days, age }
}

const ON_THIS_DAY: { md: string; text: string }[] = [
  { md: '1-1', text: '1 января 2002 года в 12 странах ЕС ввели в оборот монеты и банкноты евро.' },
  { md: '1-27', text: '27 января 1945 года был освобождён лагерь Освенцим — теперь это Международный день памяти жертв Холокоста.' },
  { md: '2-14', text: '14 февраля 1876 года Александр Белл подал заявку на патент телефона.' },
  { md: '3-8', text: '8 марта 1910 года на конференции в Копенгагене предложили отмечать Международный женский день.' },
  { md: '3-14', text: '14 марта 1879 года родился Альберт Эйнштейн.' },
  { md: '3-18', text: '18 марта 1965 года Алексей Леонов первым в мире вышел в открытый космос.' },
  { md: '4-12', text: '12 апреля 1961 года Юрий Гагарин совершил первый полёт человека в космос.' },
  { md: '4-23', text: '23 апреля 2005 года вышел первый видеоэпизод YouTube — «Me at the zoo».' },
  { md: '5-9', text: '9 мая 1945 года — День Победы в Великой Отечественной войне.' },
  { md: '5-29', text: '29 мая 1953 года Эдмунд Хиллари и Тенцинг Норгей впервые поднялись на Эверест.' },
  { md: '6-6', text: '6 июня 1944 года началась высадка союзников в Нормандии.' },
  { md: '6-16', text: '16 июня 1963 года Валентина Терешкова стала первой женщиной в космосе.' },
  { md: '7-20', text: '20 июля 1969 года человек впервые ступил на Луну.' },
  { md: '8-6', text: '6 августа 1991 года появился первый сайт в интернете.' },
  { md: '9-1', text: '1 сентября 1985 года нашли обломки «Титаника» на глубине 3,8 км.' },
  { md: '9-9', text: '9 сентября 1948 года родился создатель языка C++ Бьёрн Страуструп.' },
  { md: '10-4', text: '4 октября 1957 года запущен первый искусственный спутник Земли.' },
  { md: '10-29', text: '29 октября 1969 года отправили первое сообщение по ARPANET — начало интернета.' },
  { md: '11-9', text: '9 ноября 1989 года пала Берлинская стена.' },
  { md: '12-10', text: '10 декабря 1948 года ООН приняла Всеобщую декларацию прав человека.' },
  { md: '12-17', text: '17 декабря 1903 года братья Райт совершили первый полёт на самолёте.' },
]

const MONTH_FACTS = [
  'январе 1927 года вышел первый телефонный разговор между Лондоном и Нью-Йорком.',
  'феврале 1880 года запатентовали первый в мире лифт безопасности.',
  'марте 1876 года прозвучали первые слова по телефону: «Мистер Уотсон, идите сюда».',
  'апреле 1973 года был совершён первый звонок с мобильного телефона.',
  'мае 1997 года компьютер Deep Blue победил чемпиона мира по шахматам.',
  'июне 2007 года впервые показали первый iPhone.',
  'июле 1969 года мир смотрел первую посадку на Луну.',
  'августе 1991 года Всемирная паутина стала доступна всем.',
  'сентябре 2008 года вышла первая версия Android.',
  'октябре 1994 года появился первый браузер, который сделал интернет удобным для всех.',
  'ноябре 2001 года вышла Xbox, а в том же году появился iPod.',
  'декабре 1901 года Маркони принял первый радиосигнал через Атлантику.',
]

export function factForDate(birthday: string) {
  const d = new Date(birthday)
  if (isNaN(d.getTime())) return ''
  const md = `${d.getMonth() + 1}-${d.getDate()}`
  const hit = ON_THIS_DAY.find((f) => f.md === md)
  if (hit) return hit.text
  return `В ${MONTH_FACTS[d.getMonth()]} Ваш день рождения — отличный повод вспомнить историю.`
}
