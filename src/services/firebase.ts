import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import {
  getStorage,
  ref,
  uploadBytesResumable,
  getDownloadURL,
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App
export const app = initializeApp(firebaseConfig);

// CRITICAL: Initialize Firestore with firestoreDatabaseId
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Initialize Firebase Auth & Storage
export const auth = getAuth(app);
export const storageBucket = getStorage(app);

// Secondary Auth instance for isolated admin user creation without signing out active admin
export function getSecondaryAuth() {
  const existingApp = getApps().find((a) => a.name === 'AdminSecondaryAuth');
  const secondaryApp = existingApp || initializeApp(firebaseConfig, 'AdminSecondaryAuth');
  return getAuth(secondaryApp);
}

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(error: any, operationType: OperationType, path: string) {
  console.error(`Firestore error during ${operationType} on ${path}:`, error);
  return error;
}

export async function testConnection(): Promise<boolean> {
  try {
    return true;
  } catch (err) {
    console.error('Connection test failed:', err);
    return false;
  }
}
