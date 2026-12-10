import { productUrl, staysInShop } from '@closeteca/core';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

/**
 * Reading a shop's product page on the phone, for shops that turn our server away (readsOnDevice in
 * core). A hidden browser opens the page as if you had tapped the link, waits for the product data
 * the shop publishes for search engines and link previews, and copies only that: the title, the
 * meta tags and the JSON-LD. The import-garment function reads the copy as it reads any page.
 *
 * The browser can't leave the shop (staysInShop), open windows, reach files or keep cookies, and
 * it only ever opens links to the known shops in readsOnDevice: on Android it would save to
 * Downloads any file a page offered, so it never opens a page we don't know.
 */

export interface PageCopy {
  /** Where the page ended up after redirects. */
  url: string;
  /** The page's title, meta tags and JSON-LD, as HTML. */
  html: string;
}

const TIMEOUT_MS = 20_000;
const HTTP_ERROR_GRACE_MS = 5_000;
const MAX_HTML = 400_000;

/**
 * Runs in the shop's page when it has loaded: waits for its product data (JSON-LD, or Open Graph
 * a moment longer in case the JSON-LD comes later), then sends the copy. A page that never shows
 * any sends nothing found. A bot check that reloads the page starts it over.
 */
const READ_PAGE = `(function () {
  if (window.__closetecaRead) return;
  window.__closetecaRead = true;
  var start = Date.now(), ogSince = 0;
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function scripts() { return Array.prototype.slice.call(document.querySelectorAll('script[type="application/ld+json"]')); }
  function hasLd() { return scripts().some(function (s) { return /"@type"\\s*:\\s*\\[?\\s*"Product/i.test(s.textContent || ''); }); }
  function hasOg() { return !!(document.querySelector('meta[property="og:title"]') && document.querySelector('meta[property="og:image"]')); }
  function copy() {
    var parts = ['<title>' + esc(document.title) + '</title>'];
    Array.prototype.forEach.call(document.querySelectorAll('meta[content]'), function (m) { parts.push(m.outerHTML); });
    scripts().forEach(function (s) {
      var text = s.textContent || '';
      if (text.length < 200000) parts.push('<script type="application/ld+json">' + text.replace(/<\\/script/gi, '<\\\\/script') + '</' + 'script>');
    });
    return parts.join('\\n').slice(0, ${MAX_HTML});
  }
  function send(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
  function tick() {
    var now = Date.now();
    if (hasLd()) return send({ found: true, url: location.href, html: copy() });
    if (hasOg()) {
      ogSince = ogSince || now;
      if (now - ogSince > 2500) return send({ found: true, url: location.href, html: copy() });
    }
    if (now - start > 9000) return send({ found: false });
    setTimeout(tick, 400);
  }
  tick();
})();
true;`;

interface Request {
  id: number;
  url: string;
  resolve: (page: PageCopy | null) => void;
}

let current: Request | null = null;
let lastId = 0;
const listeners = new Set<() => void>();

function finish(id: number, page: PageCopy | null) {
  if (current?.id !== id) return;
  const { resolve } = current;
  current = null;
  listeners.forEach((listener) => listener());
  resolve(page);
}

/** What the page sent, if it's a copy we can use. */
function readMessage(data: string, start: string): PageCopy | null {
  try {
    const message: unknown = JSON.parse(data);
    if (typeof message !== 'object' || message === null) return null;
    const { found, url, html } = message as Record<string, unknown>;
    if (found !== true || typeof html !== 'string' || !html.trim()) return null;
    const landed = typeof url === 'string' && staysInShop(start, url) ? productUrl(url) : null;
    return { url: landed ?? start, html: html.slice(0, MAX_HTML) };
  } catch {
    return null;
  }
}

/**
 * Opens a shop's product page in the hidden browser and copies its product data. null on the web,
 * when the page doesn't load or show any, or after 20 seconds. One page at a time.
 */
export function readShopPage(link: string): Promise<PageCopy | null> {
  const url = productUrl(link);
  if (Platform.OS === 'web' || !url) return Promise.resolve(null);
  if (current) finish(current.id, null);
  return new Promise((resolve) => {
    const id = ++lastId;
    current = { id, url, resolve };
    listeners.forEach((listener) => listener());
    setTimeout(() => finish(id, null), TIMEOUT_MS);
  });
}

/** The hidden browser. Mounted once at the root; it exists only while a page is being read. */
export function ShopPageReader() {
  const [request, setRequest] = useState(current);
  useEffect(() => {
    const listener = () => setRequest(current);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  if (!request || Platform.OS === 'web') return null;
  const done = (page: PageCopy | null) => finish(request.id, page);
  return (
    <View pointerEvents="none" style={styles.hidden} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        key={request.id}
        source={{ uri: request.url }}
        style={styles.page}
        injectedJavaScript={READ_PAGE}
        onMessage={(event: WebViewMessageEvent) => done(readMessage(event.nativeEvent.data, request.url))}
        onShouldStartLoadWithRequest={(next) => staysInShop(request.url, next.url)}
        onError={() => done(null)}
        // The page itself answered 403, 429…: a shop that blocks this browser too (H&M on the
        // emulator) won't change its mind, but a bot check reloads within seconds. Wait that long.
        onHttpError={() => setTimeout(() => done(null), HTTP_ERROR_GRACE_MS)}
        onRenderProcessGone={() => done(null)}
        onContentProcessDidTerminate={() => done(null)}
        incognito
        cacheEnabled={false}
        thirdPartyCookiesEnabled={false}
        sharedCookiesEnabled={false}
        javaScriptCanOpenWindowsAutomatically={false}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        allowsLinkPreview={false}
        geolocationEnabled={false}
        mediaPlaybackRequiresUserAction
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Laid out like a phone screen so the page behaves as usual, but off screen and invisible.
  hidden: { position: 'absolute', left: -2000, top: 0, width: 390, height: 800, opacity: 0 },
  page: { flex: 1 },
});
