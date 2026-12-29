export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

// Public web client config mirrored from v1 js/chiefs/profile-chief.js:3-11.
export const DEFAULT_FIREBASE_CONFIG: FirebaseClientConfig = {
  apiKey: 'AIzaSyBieTQ50PsVTLW1gTfsx52l42RJJ63xNqo',
  authDomain: 'fitness-4f427.firebaseapp.com',
  projectId: 'fitness-4f427',
  storageBucket: 'fitness-4f427.firebasestorage.app',
  messagingSenderId: '974918246558',
  appId: '1:974918246558:web:200df22163c9d6f6271b8f',
  measurementId: 'G-Y9B0DFQZT5',
};

export const FIREBASE_EMULATOR_HOST = '127.0.0.1';
export const FIREBASE_AUTH_EMULATOR_PORT = 9099;
export const FIREBASE_FIRESTORE_EMULATOR_PORT = 8080;

function pickEnvOrDefault(envValue: string | undefined, fallback: string): string {
  const trimmed = typeof envValue === 'string' ? envValue.trim() : '';
  return trimmed || fallback;
}

export function getFirebaseConfig(): FirebaseClientConfig {
  const measurementId = pickEnvOrDefault(
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    DEFAULT_FIREBASE_CONFIG.measurementId ?? ''
  );

  return {
    apiKey: pickEnvOrDefault(
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      DEFAULT_FIREBASE_CONFIG.apiKey
    ),
    authDomain: pickEnvOrDefault(
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      DEFAULT_FIREBASE_CONFIG.authDomain
    ),
    projectId: pickEnvOrDefault(
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      DEFAULT_FIREBASE_CONFIG.projectId
    ),
    storageBucket: pickEnvOrDefault(
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      DEFAULT_FIREBASE_CONFIG.storageBucket
    ),
    messagingSenderId: pickEnvOrDefault(
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      DEFAULT_FIREBASE_CONFIG.messagingSenderId
    ),
    appId: pickEnvOrDefault(
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      DEFAULT_FIREBASE_CONFIG.appId
    ),
    ...(measurementId ? { measurementId } : {}),
  };
}

export function isFirebaseEmulatorEnabled(): boolean {
  return process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';
}
