// Opening an existing profile link does not need the QR encoder.
export function profileLink(uid: string) {
  const url = new URL('https://playprint.app/');
  url.searchParams.set('profile', uid);
  return url.href;
}

export function profileUidFromSearch(search: string) {
  const uid = new URLSearchParams(search).get('profile') || '';
  return /^[A-Za-z0-9_-]{1,128}$/.test(uid) ? uid : '';
}
