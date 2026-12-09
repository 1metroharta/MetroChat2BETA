import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { getAnalytics, isSupported } from 'firebase/analytics'

export const firebaseConfig = {
  apiKey: 'AIzaSyDnihuqlARIrjqPG5LbKa8SD6lfS7g3FfE',
  authDomain: 'metrochat-2.firebaseapp.com',
  projectId: 'metrochat-2',
  storageBucket: 'metrochat-2.firebasestorage.app',
  messagingSenderId: '523503902353',
  appId: '1:523503902353:web:9641339f0a01091651a930',
  measurementId: 'G-ZFYWF0PFPJ',
}

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)

isSupported()
  .then((ok) => {
    if (ok) getAnalytics(app)
  })
  .catch(() => {})
