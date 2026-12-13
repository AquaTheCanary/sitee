import { initializeApp } from "firebase/app";
import { getAuth, setPersistence, browserLocalPersistence, GoogleAuthProvider, GithubAuthProvider, OAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Sitee's dedicated Firebase web app. These values are public client configuration;
// Firebase Security Rules and Authentication providers protect user data.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyD0tib92Is4iLfYCFHim6EnPKCOcS9f3_Y",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "convexllc-sitee.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "convexllc-sitee",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "convexllc-sitee.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "747098033028",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:747098033028:web:d9e6cb0a552c0023af6bd1",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-DYN0CVHEZ0"
};

const app = initializeApp(config);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const firebaseConfigured = true;
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();
export const microsoftProvider = new OAuthProvider("microsoft.com");

export const authReadyPromise = setPersistence(auth, browserLocalPersistence);