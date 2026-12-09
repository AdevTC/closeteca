/** Public usernames: what friends search for and what appears as @handle. */

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 24;
const HANDLE = /^[a-z0-9._]{3,24}$/;

export function isValidHandle(handle: string): boolean {
  return HANDLE.test(handle) && !/^[._]|[._]$/.test(handle) && !/[._]{2}/.test(handle);
}

/** The server gives new accounts a placeholder ("u" + 11 hex chars) until the user picks one. */
export function isPlaceholderHandle(handle: string): boolean {
  return /^u[0-9a-f]{11}$/.test(handle);
}

/** Lowercase, accents stripped, spaces to dots, only allowed characters. */
export function normalizeHandle(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._]/g, '')
    .replace(/[._]{2,}/g, '.')
    .replace(/^[._]+|[._]+$/g, '')
    .slice(0, HANDLE_MAX);
}

/** A first suggestion from the person's name, or the part of their email before the @. */
export function suggestHandle(name: string, email?: string): string {
  const fromName = normalizeHandle(name);
  if (fromName.length >= HANDLE_MIN) return fromName;
  const fromEmail = normalizeHandle((email ?? '').split('@')[0] ?? '');
  return fromEmail.length >= HANDLE_MIN ? fromEmail : '';
}
