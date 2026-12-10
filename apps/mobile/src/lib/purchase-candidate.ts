import type { Garment } from '@closeteca/core';

// The garment read from a shop link, handed to "Should I buy it?". The screen reads it only when
// opened with ?from=link, so an older one never shows up when it's opened by hand.
let pending: Garment | null = null;

export function offerCandidate(garment: Garment): void {
  pending = garment;
}

export function offeredCandidate(): Garment | null {
  return pending;
}
