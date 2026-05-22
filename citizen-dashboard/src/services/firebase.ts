import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, onSnapshot } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Initialize Firebase only if config is present
let app;
let auth: any;
let db: any;

const hasConfig = !!firebaseConfig.apiKey;

if (hasConfig) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  auth = getAuth(app);
  db = getFirestore(app);
} else {
  console.warn("Firebase configuration is missing. Real-time notifications will be disabled.");
}

export { auth, db };

export const initAuth = (): Promise<any> => {
  return new Promise((resolve) => {
    if (!hasConfig) {
      resolve({ uid: 'mock_user_' + Math.random().toString(36).substring(7) });
      return;
    }
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        resolve(user);
      } else {
        try {
          const userCredential = await signInAnonymously(auth);
          resolve(userCredential.user);
        } catch (e) {
          console.warn("Anonymous auth restricted or disabled. Falling back to mock user session.", e);
          resolve({ uid: 'mock_user_' + Math.random().toString(36).substring(7) });
        }
      }
    });
  });
};

export const listenForAuthorityResponse = (uid: string, callback: (note: string) => void) => {
  if (!hasConfig || !db) return () => {};
  const docRef = doc(db, 'notifications', uid);
  return onSnapshot(docRef, (snapshot: any) => {
    if (snapshot.exists()) {
      const data = snapshot.data();
      if (data && data.status === 'responded') {
        callback(data.authority_note || 'Help is on the way!');
      }
    }
  });
};
