'use client';

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  connectAuthEmulator,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import {
  FIREBASE_AUTH_EMULATOR_PORT,
  FIREBASE_EMULATOR_HOST,
  FIREBASE_FIRESTORE_EMULATOR_PORT,
  getFirebaseConfig,
  isFirebaseEmulatorEnabled,
} from './config';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let cachedServices: FirebaseServices | null = null;
let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;

function initBrowserAuth(app: FirebaseApp): Auth {
  try {
    return initializeAuth(app, {
      persistence: indexedDBLocalPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

function initBrowserFirestore(app: FirebaseApp): Firestore {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      ignoreUndefinedProperties: true,
    });
  } catch {
    return getFirestore(app);
  }
}

/**
 * Lazily initializes modular Firebase App, Auth, and Firestore singletons on the browser.
 * Returns null during SSR so server renders never attempt browser persistence initialization.
 */
export function getFirebaseServices(): FirebaseServices | null {
  if (typeof window === 'undefined') {
    return null;
  }

  if (cachedServices) {
    return cachedServices;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(getFirebaseConfig());
  const auth = initBrowserAuth(app);
  const db = initBrowserFirestore(app);

  if (isFirebaseEmulatorEnabled()) {
    if (!authEmulatorConnected) {
      try {
        connectAuthEmulator(
          auth,
          `http://${FIREBASE_EMULATOR_HOST}:${FIREBASE_AUTH_EMULATOR_PORT}`,
          { disableWarnings: true }
        );
      } catch {
        // Ignore duplicate emulator attachment across HMR reloads.
      }
      authEmulatorConnected = true;
    }

    if (!firestoreEmulatorConnected) {
      try {
        connectFirestoreEmulator(
          db,
          FIREBASE_EMULATOR_HOST,
          FIREBASE_FIRESTORE_EMULATOR_PORT
        );
      } catch {
        // Ignore duplicate emulator attachment across HMR reloads.
      }
      firestoreEmulatorConnected = true;
    }
  }

  cachedServices = { app, auth, db };
  return cachedServices;
}
