import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { CONFIG } from '../config';
import type { AdminSession, TeamMember } from '../types';
import {
  EMPTY_PERMISSIONS,
  FULL_SUPER_ADMIN_PERMISSIONS,
  sanitizeDelegatedPermissions,
  SUPER_ADMIN_EMAIL,
} from './permissions';

const app = initializeApp(firebaseConfig);

function createFirestoreDb() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreDb();
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isAdminEmail(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());
}

export async function resolveAdminSession(
  uid: string,
  email?: string | null,
  emailVerified?: boolean
): Promise<AdminSession> {
  if (!emailVerified || !email) {
    return { isAdmin: false, isSuperAdmin: false, role: null, permissions: EMPTY_PERMISSIONS };
  }
  const normalizedEmail = email.toLowerCase();
  if (normalizedEmail === SUPER_ADMIN_EMAIL.toLowerCase() || normalizedEmail === CONFIG.adminEmail.toLowerCase()) {
    return {
      isAdmin: true,
      isSuperAdmin: true,
      role: 'super_admin',
      permissions: FULL_SUPER_ADMIN_PERMISSIONS,
    };
  }
  try {
    const memberRef = doc(db, 'teamMembers', normalizedEmail);
    const snap = await getDoc(memberRef);
    if (!snap.exists()) {
      return { isAdmin: false, isSuperAdmin: false, role: null, permissions: EMPTY_PERMISSIONS };
    }
    const member = snap.data() as TeamMember;
    if (member.status !== 'active') {
      return { isAdmin: false, isSuperAdmin: false, role: null, permissions: EMPTY_PERMISSIONS };
    }
    // Sync uid and lastLoginAt silently for delegated admin
    updateDoc(memberRef, {
      uid,
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    return {
      isAdmin: true,
      isSuperAdmin: false,
      role: member.role,
      permissions: sanitizeDelegatedPermissions(member.permissions),
    };
  } catch {
    return { isAdmin: false, isSuperAdmin: false, role: null, permissions: EMPTY_PERMISSIONS };
  }
}

export async function checkAdminAccess(
  uid: string,
  email?: string | null,
  emailVerified?: boolean
): Promise<boolean> {
  const session = await resolveAdminSession(uid, email, emailVerified);
  return session.isAdmin;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  const checkOnce = async () => {
    await getDocFromServer(doc(db, 'test', 'connection'));
  };
  try {
    await checkOnce();
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await checkOnce();
      } catch (retryError) {
        if (retryError instanceof Error && retryError.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}
