import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  User
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  query,
  where,
  getDocs
} from 'firebase/firestore';

// TODO: Replace placeholder values below with your actual Firebase project config
// from Firebase console -> Project settings -> Your apps -> Firebase SDK snippet

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || '<FIREBASE_API_KEY>',
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || '<FIREBASE_PROJECT>.firebaseapp.com',
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || '<FIREBASE_PROJECT>',
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || '<FIREBASE_PROJECT>.appspot.com',
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '<SENDER_ID>',
  appId: process.env.VITE_FIREBASE_APP_ID || '<APP_ID>'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);

export const setupPhoneRecaptcha = (containerId = 'recaptcha-container') => {
  if (!auth.currentUser) {
    const verifier = new RecaptchaVerifier(containerId, { size: 'invisible' }, auth);
    verifier.render();
    return verifier;
  }
  return null;
};

export const signInWithPhone = async (phone: string, appVerifier: RecaptchaVerifier) => {
  return signInWithPhoneNumber(auth, phone, appVerifier);
};

export const createOrUpdateProfile = async (user: User, extra?: { fullName?: string }) => {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    await setDoc(
      userRef,
      {
        name: extra?.fullName || user.displayName || 'Anonymous',
        email: user.email,
        updatedAt: new Date(),
        role: userSnap.data().role || 'student'
      },
      { merge: true }
    );
  } else {
    await setDoc(userRef, {
      uid: user.uid,
      name: extra?.fullName || user.displayName || 'Anonymous',
      email: user.email,
      progress: 0,
      quizScores: [],
      recentActivity: [],
      role: 'student',
      createdAt: new Date()
    });
  }
};

export const getUserProfile = async (uid: string) => {
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);
  return userSnap.exists() ? userSnap.data() : null;
};

export const storeQuizResult = async (uid: string, result: any) => {
  await addDoc(collection(db, 'quizResults'), {
    uid,
    ...result,
    createdAt: new Date()
  });
  const userRef = doc(db, 'users', uid);
  await setDoc(
    userRef,
    { quizScores: [{ score: result.score, quizId: result.quizId, date: new Date() }], recentActivity: [`Completed quiz ${result.title}`] },
    { merge: true }
  );
};

export const isAdmin = async (uid: string) => {
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);
  if (!userSnap.exists()) return false;
  return userSnap.data().role === 'admin';
};

export const getApprovedFriends = async (uid: string) => {
  const q = query(collection(db, 'friendLinks'), where('approved', '==', true), where('users', 'array-contains', uid));
  const snaps = await getDocs(q);
  return snaps.docs.map((doc) => doc.data());
};
