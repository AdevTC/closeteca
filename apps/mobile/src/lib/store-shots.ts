import { create } from 'zustand';

/**
 * Store screenshots (scripts/store-screenshots.mjs) open the app with `?shots=1`. Until the app
 * closes, the sample closet then hides its "demo" chip, which is there to tell a real guest what
 * they're looking at. Nothing else changes.
 */
export const useStoreShots = create<{ on: boolean }>(() => ({ on: false }));

export function noteStoreShots(path: string): void {
  if (/[?&]shots=1(?:&|$)/.test(path) && !useStoreShots.getState().on) useStoreShots.setState({ on: true });
}
