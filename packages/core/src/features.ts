/**
 * What this build switches on. A feature waits here, hidden, until it works end to end: the App
 * Store turns down apps with placeholder or "coming soon" features (guideline 2.1).
 */
export const FEATURES = {
  /** Buying and selling between friends: needs payments, shipping and the EU's seller rules (DAC7). */
  marketplace: false,
  /** Pro subscriptions through the stores (RevenueCat). Until then the Pro card only describes the plan. */
  subscriptions: false,
} as const;
