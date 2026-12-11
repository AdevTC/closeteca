/**
 * The order text the import sheet hands to the review screen: an email is too long for a route
 * parameter. Kept in memory only, until the next order replaces it; it's never stored.
 */
let held = '';

export function holdOrder(text: string): void {
  held = text;
}

export function heldOrder(): string {
  return held;
}
