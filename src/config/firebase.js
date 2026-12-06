import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from "firebase/auth";

// Firebase web config for project route-x-edb69 ("Routex Web"). These values
// ship in browser code by design and are not secrets — access is enforced by
// Firebase rules and the authorized-domains list. Env vars override them so
// another environment can point at a different project without a code change.
const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyAqU-oJxYFGMfrqnFrD-ZLH3FM4QwCfjAk",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "route-x-edb69.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "route-x-edb69",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "route-x-edb69.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1033509692006",
  appId: env.VITE_FIREBASE_APP_ID || "1:1033509692006:web:6601dc4f53e36a636443a7",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-1PVVBRS4JN",
};

// OAuth web client the backend verifies Google ID tokens against.
export const GOOGLE_WEB_CLIENT_ID =
  env.VITE_GOOGLE_WEB_CLIENT_ID || "1033509692006-07h4pq07baikpie8uik9vbrsmvocpmoq.apps.googleusercontent.com";

// Web Push certificate (Project settings → Cloud Messaging → Web Push certificates).
export const FCM_VAPID_KEY =
  env.VITE_FIREBASE_VAPID_KEY || "BH-8uzmX7T7phsSLa3wzN3kxHAqAsj8-gA_HQSblBwmBsRl6oWRSU8NoX6m69bcC3Z6bVRmFbWCSmM-XwjtzcTU";

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// Which token POST /auth/google receives. The backend docs call it a Google
// ID token issued for the web client above, which is what Firebase's Google
// credential carries. Set VITE_GOOGLE_TOKEN_TYPE=firebase if the backend is
// switched to verifying Firebase ID tokens instead.
const TOKEN_TYPE = env.VITE_GOOGLE_TOKEN_TYPE === "firebase" ? "firebase" : "google";

const POPUP_MESSAGES = {
  "auth/popup-closed-by-user": null, // user changed their mind — not an error
  "auth/cancelled-popup-request": null,
  "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.",
  "auth/unauthorized-domain": "Google sign-in isn't enabled for this domain yet. Ask the RouteX admin to add it to Firebase's authorized domains.",
  "auth/network-request-failed": "Couldn't reach Google. Check your connection and try again.",
};

/**
 * Opens the Google account picker and returns the ID token plus the basic
 * profile Google shared. RouteX sessions are the backend's JWTs, so the
 * Firebase session is signed out straight away rather than kept alongside.
 * Resolves to null when the user closes the picker.
 */
export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const idToken = TOKEN_TYPE === "firebase" ? await result.user.getIdToken() : credential?.idToken;
    const profile = {
      email: result.user.email,
      name: result.user.displayName,
      firstName: result.user.displayName?.split(" ")[0] || "",
      lastName: result.user.displayName?.split(" ").slice(1).join(" ") || "",
      photoURL: result.user.photoURL,
    };
    await signOut(firebaseAuth).catch(() => {});
    if (!idToken) throw new Error("Google didn't return an ID token. Please try again.");
    return { idToken, profile };
  } catch (error) {
    if (error?.code in POPUP_MESSAGES) {
      const message = POPUP_MESSAGES[error.code];
      if (!message) return null;
      throw new Error(message);
    }
    throw new Error(error?.message?.startsWith("Firebase:") ? "Google sign-in failed. Please try again." : error?.message || "Google sign-in failed.");
  }
}
