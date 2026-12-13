import { initializeApp } from "firebase/app";
import { getAuth, setPersistence, browserLocalPersistence, GoogleAuthProvider, GithubAuthProvider, OAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "convexllc-invisible.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "convexllc-invisible",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "convexllc-invisible.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "346324382745",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:346324382745:web:db14d8a8f91609093ca688"
};

const configured = Boolean(config.apiKey);
const app = configured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const firebaseConfigured = configured;
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();
export const microsoftProvider = new OAuthProvider("microsoft.com");
if (auth) setPersistence(auth, browserLocalPersistence).catch(console.error);