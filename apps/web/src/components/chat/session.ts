// Visitors are anonymous. The browser makes up a random id on the first visit
// and keeps it in localStorage; the backend files the conversation under it.
// That id is what brings the conversation back after a reload.

const STORAGE_KEY = 'amidzic.chat.session';
const VALID = /^[A-Za-z0-9_-]{32,64}$/;

export interface Session {
  id: string;
  /** True if this browser has an id from an earlier visit, so there may be a conversation to load. */
  returning: boolean;
}

function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function loadSession(): Session {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && VALID.test(stored)) return { id: stored, returning: true };
    const id = newId();
    localStorage.setItem(STORAGE_KEY, id);
    return { id, returning: false };
  } catch {
    // Storage is blocked (some private modes). The chat still works; it just
    // will not survive a reload.
    return { id: newId(), returning: false };
  }
}
