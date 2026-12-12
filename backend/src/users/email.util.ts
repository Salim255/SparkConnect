/** Canonical form used for storage and lookups: trimmed and lower-cased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Trims and collapses internal whitespace in a person's name. */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}
