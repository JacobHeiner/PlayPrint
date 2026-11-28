import { session } from './runtime.js';
// Storage boundary: preserve all existing keys and serialized formats.
export function readPref(key, fallback) {
    try {
        const value = session.storage?.read(key);
        return value == null ? fallback : (JSON.parse(value) ?? fallback);
    }
    catch {
        return fallback;
    }
}
export function writePref(key, value) {
    try {
        if (!session.storage)
            return false;
        session.storage.write(key, JSON.stringify(value));
        return true;
    }
    catch {
        return false;
    }
}
