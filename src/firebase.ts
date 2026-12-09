import { initializeApp } from 'firebase/app'
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth'
import { getDatabase } from 'firebase/database'
import { getStorage } from 'firebase/storage'
import { getAnalytics, isSupported } from 'firebase/analytics'

export const firebaseConfig = {
  apiKey: 'AIzaSyDnihuqlARIrjqPG5LbKa8SD6lfS7g3FfE',
  authDomain: 'metrochat-2.firebaseapp.com',
  projectId: 'metrochat-2',
  databaseURL: 'https://metrochat-2-default-rtdb.firebaseio.com',
  storageBucket: 'metrochat-2.firebasestorage.app',
  messagingSenderId: '523503902353',
  appId: '1:523503902353:web:9641339f0a01091651a930',
  measurementId: 'G-ZFYWF0PFPJ',
}

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getDatabase(app)
export const storage = getStorage(app)

// Keep the device signed in between visits.
setPersistence(auth, browserLocalPersistence).catch(() => {})

isSupported()
  .then((ok) => {
    if (ok) getAnalytics(app)
  })
  .catch(() => {})
