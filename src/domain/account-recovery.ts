/** This is UI parity only. Backend enumeration protection is a provider setting. */
export const passwordResetNotice = 'If an account exists, a reset email will be sent.';

export function isPasswordResetMissingAccount(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error &&
    error.code === 'auth/user-not-found';
}
