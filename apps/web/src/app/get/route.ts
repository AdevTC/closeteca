import { NextResponse, type NextRequest } from 'next/server';

import { storeFor } from '@/lib/site';

/**
 * The QR code's target: one link for every phone. iPhones go to the App Store, Android phones to
 * Google Play, anything else (or no store yet) back to the landing page.
 */
export function GET(request: NextRequest) {
  const store = storeFor(request.headers.get('user-agent') ?? '');
  return NextResponse.redirect(store ?? new URL('/', request.url), 302);
}
