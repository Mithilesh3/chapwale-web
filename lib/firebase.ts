import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

function normalizeEnv(value: string | undefined): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

const apiKey = normalizeEnv(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
const authDomain = normalizeEnv(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN);
const projectId = normalizeEnv(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
const appId = normalizeEnv(process.env.NEXT_PUBLIC_FIREBASE_APP_ID);

const storageBucket = normalizeEnv(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET);
const messagingSenderId = normalizeEnv(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID);
const isBrowser = typeof window !== "undefined";

const requiredConfigPresent = Boolean(apiKey && authDomain && projectId && appId);

const firebaseConfig = {
  apiKey: apiKey ?? "",
  authDomain: authDomain ?? "",
  projectId: projectId ?? "",
  appId: appId ?? "",
  storageBucket: storageBucket ?? "",
  messagingSenderId: messagingSenderId ?? "",
};

const app: FirebaseApp | null = requiredConfigPresent
  ? getApps().length > 0
    ? getApp()
    : initializeApp({
        apiKey,
        authDomain,
        projectId,
        appId,
        ...(storageBucket ? { storageBucket } : {}),
        ...(messagingSenderId ? { messagingSenderId } : {}),
      })
  : null;

const db: Firestore | null = isBrowser && app ? getFirestore(app) : null;
const storage: FirebaseStorage | null = isBrowser && app && storageBucket ? getStorage(app) : null;

if (isBrowser) {
  const browserWindow = window as Window & {
    __CW_FIREBASE_DEBUG__?: {
      requiredConfigPresent: boolean;
      appName: string | null;
      hasDb: boolean;
    };
  };

  browserWindow.__CW_FIREBASE_DEBUG__ = {
    requiredConfigPresent,
    appName: app?.name ?? null,
    hasDb: Boolean(db),
  };
}

console.info("[firebase:init] firebaseConfig", {
  runtime: isBrowser ? "browser" : "server",
  apiKeyLoadState: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ? "loaded" : "missing",
  apiKey: firebaseConfig.apiKey ? "set" : "missing",
  authDomain: firebaseConfig.authDomain ? "set" : "missing",
  projectId: firebaseConfig.projectId ? "set" : "missing",
  appId: firebaseConfig.appId ? "set" : "missing",
  storageBucket: firebaseConfig.storageBucket ? "set" : "missing",
  messagingSenderId: firebaseConfig.messagingSenderId ? "set" : "missing",
  requiredConfigPresent,
});
console.info(
  "[firebase:init] NEXT_PUBLIC_FIREBASE_API_KEY",
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY ? "loaded" : "missing"
);
console.info("[firebase:init] app", app ? { name: app.name, optionsProjectId: app.options.projectId } : null);
console.info("[firebase:init] db", db ? { appName: db.app.name } : null);

export { app, db, storage };
