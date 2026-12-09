# MetroChat 2 Beta

Мессенджер на React + Vite + Firebase: личные чаты, группы, каналы, боты, Metro AI, подарки и верификация.

## Возможности

- **Личные сообщения**: круглая кнопка с карандашом открывает меню: поиск по `@username`, новая группа, новый канал, контакты на устройстве.
- **Главный экран**: аватар, имя, `@username`, статус справа от имени (50 вариантов), поиск по людям и ботам, список чатов.
- **Нижняя панель**: «Чаты», «Группы», «Ещё», «Настройки» — скруглённая, с анимированной пилюлей.
- **Ещё**: Metro AI, Подарки, Боты, Каналы, Верификация.
- **Metro AI**: бесплатная нейросеть Pollinations (без ключа), история чата хранится в Firestore.
- **Подарки**: баланс «умов», ежедневные 5 заданий по 25 умов, проверка возраста по фото нейросетью (face-api, локально в браузере), продажа с комиссией 0/10/30%, крафт 2 → 1 с доплатой или возвратом, магазин из 50 подарков, «Подарить подарок».
- **Боты**: GUI-конструктор блоков «когда пишут → отвечай», свой `@username`, кнопка «Старт» публикует бота в поиск.
- **Каналы**: создание, посты только для админов, подписчики, статистика, владелец и админы.
- **Верификация**: заявка с категорией и обоснованием.

## Запуск

```bash
npm install
npm run dev
```

Сборка: `npm run build`.

## Firebase

Проект: `metrochat-2` (конфиг в `src/firebase.ts`).

1. Включите **Authentication → Sign-in method → Email/Password**.
2. Создайте **Firestore Database** (production mode).
3. Включите **Storage** (нужен для фото профиля).
4. Задеплойте правила:

```bash
npm i -g firebase-tools
firebase login
firebase use metrochat-2
firebase deploy --only firestore:rules,storage
```

Правила лежат в `firestore.rules` и `storage.rules`. Ниже — их полный текст.

### firestore.rules

```
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }

    match /users/{uid} {
      allow read: if signedIn();
      allow create: if signedIn() && request.auth.uid == uid
        && request.resource.data.username is string
        && request.resource.data.name is string;
      allow update: if signedIn() && request.auth.uid == uid;
      allow delete: if false;
    }

    match /usernames/{username} {
      allow read: if signedIn();
      allow create: if signedIn() && request.resource.data.uid == request.auth.uid;
      allow delete: if signedIn() && resource.data.uid == request.auth.uid;
      allow update: if false;
    }

    match /chats/{chatId} {
      allow read: if signedIn();
      allow create: if signedIn()
        && request.auth.uid in request.resource.data.members
        && request.resource.data.type in ['dm', 'group', 'channel', 'bot', 'ai'];
      allow update: if signedIn() && (
        request.auth.uid in resource.data.members
        || (
          resource.data.type == 'channel'
          && resource.data.get('isPublic', false) == true
          && request.auth.uid in request.resource.data.members
        )
      );
      allow delete: if signedIn() && resource.data.owner == request.auth.uid;

      match /messages/{messageId} {
        function member() {
          return signedIn()
            && request.auth.uid in get(/databases/$(database)/documents/chats/$(chatId)).data.members;
        }
        function isChannel() {
          return signedIn()
            && get(/databases/$(database)/documents/chats/$(chatId)).data.type == 'channel';
        }
        allow read: if member() || isChannel();
        allow create: if member()
          && (request.resource.data.sender == request.auth.uid
              || request.resource.data.sender in ['ai', 'bot']);
        allow update, delete: if signedIn() && resource.data.sender == request.auth.uid;
      }
    }

    match /bots/{botId} {
      allow read: if signedIn();
      allow create: if signedIn() && request.resource.data.owner == request.auth.uid;
      allow update, delete: if signedIn() && resource.data.owner == request.auth.uid;
    }

    match /gifts/{giftId} {
      allow read: if signedIn();
      allow create: if signedIn() && request.resource.data.createdBy == request.auth.uid;
      allow update, delete: if signedIn() && resource.data.owner == request.auth.uid;
    }

    match /verifications/{uid} {
      allow read: if signedIn() && (request.auth.uid == uid || request.auth.token.admin == true);
      allow create, update: if signedIn() && request.auth.uid == uid
        && request.resource.data.uid == request.auth.uid;
      allow delete: if false;
    }
  }
}
```

### storage.rules

```
rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {
    match /avatars/{fileName} {
      allow read: if request.auth != null;
      allow write: if request.auth != null
        && request.resource.size < 5 * 1024 * 1024
        && request.resource.contentType.matches('image/.*')
        && fileName.matches(request.auth.uid + '_.*');
    }
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

## Metro AI

Используется бесплатный API Pollinations (`text.pollinations.ai`), ключ не нужен. Проверка возраста работает локально через `@vladmandic/face-api`.

Ограничение бесплатного тарифа Pollinations: примерно 1 запрос в 45 секунд и 100 ответов в день на IP. Если нужен свой лимит, получите ключ на enter.pollinations.ai и задайте `VITE_POLLINATIONS_MODEL` (или подставьте свой прокси) в `src/lib.ts`.

## Структура

```
src/
  firebase.ts        конфиг Firebase
  api.ts             операции Firestore
  lib.ts             утилиты, Pollinations AI, проверка возраста
  data.ts            50 статусов, 50 подарков, ежедневные задания
  screens/           Auth, Home, Chat, Composer, More, Gifts, Bots, Channels, Profile, Verify
  styles.css         оформление
firestore.rules      правила Firestore
storage.rules        правила Storage
firebase.json        конфиг Firebase CLI
```
