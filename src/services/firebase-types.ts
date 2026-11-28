export type { Auth as FirebaseAuth, User as Account } from 'firebase/auth';
export type { Firestore, CollectionReference } from 'firebase/firestore';
export type FirebaseAuthApi = typeof import('firebase/auth');
export type FirestoreApi = typeof import('firebase/firestore');

export function errorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}
