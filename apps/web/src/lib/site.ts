/** Public URL of this site; the QR code points at its /get route. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vaultrobe.app').replace(/\/$/, '');

/** Store listings. Empty until the apps are published; the page then says "coming soon". */
export const STORE_URLS = {
  ios: process.env.NEXT_PUBLIC_IOS_URL || undefined,
  android: process.env.NEXT_PUBLIC_ANDROID_URL || undefined,
};

export function storeFor(userAgent: string): string | undefined {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return STORE_URLS.ios;
  if (/Android/i.test(userAgent)) return STORE_URLS.android;
  return undefined;
}
