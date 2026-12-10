import { FirebaseRuntime } from './FirebaseRuntime.js';

const SDK_VERSION = '13.4.0';
const REQUIRED = ['apiKey', 'authDomain', 'projectId', 'appId'];

export function readFirebaseConfig(env = {}) {
  const config = {
    apiKey: env.VITE_FIREBASE_API_KEY?.trim() ?? '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
    projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
    appId: env.VITE_FIREBASE_APP_ID?.trim() ?? '',
  };
  return { config, configured: REQUIRED.every((key) => config[key]) };
}

export const firebaseSettings = readFirebaseConfig(import.meta.env);

export function getFirebaseServices() {
  if (!firebaseSettings.configured) return Promise.reject(new Error('Firebase 설정이 아직 없어요.'));
  return FirebaseRuntime.getInstance().connect(async () => {
    const base = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;
    const [appSDK, authSDK, storeSDK] = await Promise.all([
      import(/* @vite-ignore */ `${base}/firebase-app.js`),
      import(/* @vite-ignore */ `${base}/firebase-auth.js`),
      import(/* @vite-ignore */ `${base}/firebase-firestore.js`),
    ]);
    const app = appSDK.initializeApp(firebaseSettings.config);
    return { auth: authSDK.getAuth(app), db: storeSDK.getFirestore(app), authSDK, storeSDK };
  });
}
