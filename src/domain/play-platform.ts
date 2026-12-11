export const playPlatformLimit = 64;
const defaults = ['PC', 'Nintendo Switch', 'Nintendo Switch 2', 'Nintendo 3DS', 'PlayStation 4', 'PlayStation 5', 'Xbox One', 'Xbox Series X|S', 'macOS', 'Linux', 'Android', 'iOS'];
const special = ['Other', 'Multiple Platforms'];
const names: Readonly<Record<string, string>> = {
  'pc (microsoft windows)': 'PC', 'microsoft windows': 'PC', 'windows': 'PC', 'pc': 'PC',
  'mac': 'macOS', 'mac os': 'macOS', 'macos': 'macOS',
  'playstation 4': 'PlayStation 4', 'ps4': 'PlayStation 4',
  'playstation 5': 'PlayStation 5', 'ps5': 'PlayStation 5',
  'xbox series x / s': 'Xbox Series X|S', 'xbox series x|s': 'Xbox Series X|S',
  'xbox series x/s': 'Xbox Series X|S', 'xbox series': 'Xbox Series X|S',
  'switch': 'Nintendo Switch', 'switch 2': 'Nintendo Switch 2', '3ds': 'Nintendo 3DS',
  'other': 'Other', 'multiple platforms': 'Multiple Platforms',
};

export function normalizePlayPlatform(value: unknown): string | undefined {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return;
  const clean = value.trim().replace(/\s+/g, ' ');
  if (!clean || [...clean].length > playPlatformLimit) return;
  return Object.hasOwn(names, clean.toLowerCase()) ? names[clean.toLowerCase()] : clean;
}

export function validPlayPlatformOptions(supported: readonly unknown[] = [], selected?: string | null) {
  const unique = new Map<string, string>();
  const known = supported.map(normalizePlayPlatform).filter(Boolean);
  for (const item of [...(known.length ? known : defaults), selected]) {
    const name = normalizePlayPlatform(item);
    if (name && !special.includes(name) && !unique.has(name.toLowerCase())) unique.set(name.toLowerCase(), name);
  }
  return [...unique.values(), ...special];
}

export function platformContextLabel(platform?: string | null, status?: string) {
  const selection = normalizePlayPlatform(platform);
  if (!selection) return '';
  if (selection === 'Other') return 'Other platform';
  const word = status?.trim().toLowerCase() || '';
  const action = /^(?:started |resumed |currently )?playing|started replaying/.test(word) ? 'Playing' :
    /^(?:recently )?completed/.test(word) ? 'Completed' : /^(?:paused|dropped|stopped)/.test(word) ?
    word.startsWith('paused') ? 'Paused' : 'Stopped' : 'Played';
  return action + ' on ' + selection;
}

/** Preserve the recorded action wording instead of guessing it from the platform. */
export function journalPlatformHeading(action: string, platform?: string | null) {
  const name = normalizePlayPlatform(platform);
  return name ? action + ' on ' + (name === 'Other' ? 'another platform' : name) : action;
}
