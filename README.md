# MetroChat Beta — metrochat-2

React 18 + Vite + TypeScript. Данные и авторизация — **Firebase Auth + Realtime Database**.
Firestore и Storage больше не используются.

## Что нужно сделать один раз (5 минут)

1. **Вход по e-mail и паролю.** Firebase Console → Authentication → Sign-in method → Email/Password → Enable.
   *Проверено 9 декабря: вход уже включён, регистрация через API проходит.*
2. **Realtime Database.** Firebase Console → Realtime Database → Create database → регион `us-central1` → режим «locked».
   База уже существует (`https://metrochat-2-default-rtdb.firebaseio.com`).
3. **Правила.** Откройте вкладку **Rules**, удалите всё и вставьте JSON ниже, затем **Publish**.

Пока правила не вставлены, база закрыта и приложение покажет «Нет доступа к базе».
Именно поэтому раньше появлялась ошибка `Missing or insufficient permissions`.

## Правила Realtime Database (скопируйте в консоль)

```json
{
  "rules": {
    ".read": false,
    ".write": false,

    "users": {
      "$uid": {
        ".read": "auth != null",
        ".write": "auth != null && auth.uid === $uid"
      }
    },

    "secrets": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    },

    "usernames": {
      ".read": "auth != null",
      "$name": {
        ".write": "auth != null && (!data.exists() || data.val() === auth.uid)"
      }
    },

    "userChats": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        "$chatId": {
          ".write": "auth != null && (auth.uid === $uid || root.child('chats').child($chatId).child('members').child(auth.uid).exists())"
        }
      }
    },

    "chats": {
      "$chatId": {
        ".read": "auth != null && (data.child('members').child(auth.uid).exists() || data.child('type').val() === 'channel' || data.child('type').val() === 'ai')",
        ".write": "auth != null && (!data.exists() || data.child('members').child(auth.uid).exists() || data.child('owner').val() === auth.uid || data.child('type').val() === 'channel')",

        "messages": {
          ".read": "auth != null && (root.child('chats').child($chatId).child('members').child(auth.uid).exists() || root.child('chats').child($chatId).child('type').val() === 'channel')",
          "$msgId": {
            ".write": "auth != null && (root.child('chats').child($chatId).child('members').child(auth.uid).exists() || root.child('chats').child($chatId).child('type').val() === 'channel')"
          }
        },

        "reactions": { ".read": "auth != null", ".write": "auth != null" },
        "typing": { ".read": "auth != null", ".write": "auth != null" }
      }
    },

    "publicChannels": { ".read": "auth != null", "$chatId": { ".write": "auth != null" } },
    "bots": {
      ".read": "auth != null",
      "$botId": { ".write": "auth != null && (!data.exists() || data.child('owner').val() === auth.uid)" }
    },
    "gifts": { ".read": "auth != null", ".write": "auth != null" },
    "transactions": { ".read": "auth != null", ".write": "auth != null" },
    "stories": { ".read": "auth != null", ".write": "auth != null" },

    "folders": {
      "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" }
    },
    "settings": {
      "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" }
    },
    "sessions": {
      "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" }
    },
    "verifications": {
      "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" }
    },
    "approvals": {
      "$code": { ".read": "auth != null", ".write": "auth != null" }
    }
  }
}
```

Тот же файл лежит в репозитории: `database.rules.json`.

## Запуск

```bash
npm install
npm run dev     # разработка
npm run build   # сборка в dist
```

## GitHub Pages

Сайт выкладывается автоматически: файл `.github/workflows/pages.yml` собирает проект и публикует `dist`
при каждом push в `main`. Один раз включите это в репозитории: **Settings → Pages → Build and deployment →
Source: GitHub Actions**. После этого сайт откроется по адресу `https://1metroharta.github.io/MetroChat2BETA/`.

Пути к файлам в сборке относительные (`base: './'` в `vite.config.ts`), поэтому сайт работает и в подпапке.

## Что есть в обновлении 1.1

- Вход: приветственный экран с живым градиентом, регистрация (почта, пароль, согласие), письмо-подтверждение,
  кнопка «Перейти в почту» (Gmail, Яндекс, Mail.ru, Outlook, iCloud, Yahoo, Rambler).
- Настройка аккаунта: 3 экрана + экран уведомлений/PWA/2FA и финал с салютом.
  Дата рождения открывает виджет «Знали ли вы?»: дни до дня рождения, знак зодиака, факт дня.
- Оформление: тёмная тема, 8 цветовых тем, иконка приложения, жидкое стекло, 6 фонов чатов.
- Уведомления и звук: разрешение, громкость общая и по типам чатов, тихие часы, вибрация.
- Папки чатов: до 20 папок, чаты раскладываются по папкам.
- Безопасность: 2FA по приложению-аутентификатору (QR + резервные коды), вход по лицу/отпечатку через WebAuthn,
  сеансы устройства, вход с компьютера через подтверждение на телефоне (код из двух цифр).
- Конфиденциальность: «печатает», прочтение, «был(а)», звонки, подарки, поиск по нику, пересылка, экспорт данных.
- Чаты: реакции, фото, опросы, погода (Open-Meteo), таблицы, отложенные и повторяющиеся сообщения, фоны.
- Каналы: комментарии, лайки, бусты, статистика, админы.
- Истории: фото, видео, музыка, фон, просмотры, комментарии, срок 24 часа.

## Что проверено

- `npm run build` проходит.
- Регистрация через REST API Firebase: 200 (вход по e-mail включён).
- База `metrochat-2-default-rtdb` отвечает; сейчас она закрыта правилами (401).
- Экраны проверены в браузере на тестовых данных: приветствие, главный экран, чат с реакциями и опросом,
  настройки, оформление, безопасность, подарки, «Ещё».

## Ограничения

- Правила нельзя загрузить из этого окружения (нужен вход в Google). Их нужно вставить в консоль вручную.
- Отложенные сообщения отправляются, пока приложение открыто. Для работы при закрытом приложении нужен сервер.
- Фото профиля и истории хранятся как сжатые картинки в базе (без Storage).
- Баланс «умов» считается на клиенте — для Beta это допустимо, для продакшена нужен сервер.
- Письмо подтверждения — это ссылка Firebase, а не код из 6 цифр. Код требует серверной отправки.

## Перенос из другого проекта

Да. Realtime Database переносится экспортом JSON: старый проект → Realtime Database → ⋮ → Export JSON,
новый проект → ⋮ → Import JSON. Аккаунты Auth переносятся через `firebase auth:export` / `auth:import`
(нужен вход в Firebase CLI) — либо пользователи просто регистрируются заново.
