// "A new version is available": lets an open web page notice that a newer build has been deployed.
// Each web build is stamped with an id (the git commit). The page knows its own id from the bundle and
// asks the server for the deployed id at /version.json: on load, when the tab comes back into view or
// the browser comes back online, and every few minutes while it is visible. A different id means a
// newer build is live, and the app shows its banner. Nothing ever reloads on its own.

export interface UpdateWatchOptions {
  current: string; // this page's build id; empty means unstamped (local dev, preview) and nothing is checked
  url?: string; // defaults to /version.json on the same origin
  everyMs?: number; // poll interval while the tab is visible
  minGapMs?: number; // never check more often than this, however many focus events arrive
  onUpdate: (deployed: string) => void;
  // For tests. Defaults to the browser's fetch, document, window and clock.
  fetchJson?: (url: string) => Promise<unknown>;
  env?: { document?: Document; window?: Window; now?: () => number };
}

export const UPDATE_CHECK_EVERY_MS = 5 * 60_000;
export const UPDATE_CHECK_MIN_GAP_MS = 60_000;

// The deployed build differs from ours. Empty or missing ids never count, so an unstamped build or an
// error page from the server can't raise the banner.
export function isNewBuild(current: string, deployed: unknown): deployed is string {
  return !!current && typeof deployed === 'string' && deployed.length > 0 && deployed !== current;
}

export function readBuildId(body: unknown): string | undefined {
  if (body && typeof body === 'object' && typeof (body as { build?: unknown }).build === 'string') return (body as { build: string }).build;
  return undefined;
}

async function defaultFetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!res.ok) return undefined;
  return res.json();
}

// Starts watching. Returns a function that stops it. Reports each new build id once.
export function watchForUpdates(o: UpdateWatchOptions): () => void {
  const doc = o.env?.document ?? (typeof document !== 'undefined' ? document : undefined);
  const win = o.env?.window ?? (typeof window !== 'undefined' ? window : undefined);
  if (!o.current || !doc || !win) return () => {};
  const now = o.env?.now ?? (() => Date.now());
  const fetchJson = o.fetchJson ?? defaultFetchJson;
  const url = o.url ?? '/version.json';
  const minGap = o.minGapMs ?? UPDATE_CHECK_MIN_GAP_MS;
  let last = -Infinity;
  let reported = '';
  let busy = false;
  let stopped = false;

  const check = async (force = false) => {
    if (stopped || busy || doc.visibilityState === 'hidden') return;
    if (!force && now() - last < minGap) return;
    busy = true;
    last = now();
    try {
      const sep = url.includes('?') ? '&' : '?';
      const deployed = readBuildId(await fetchJson(`${url}${sep}t=${last}`));
      if (!stopped && isNewBuild(o.current, deployed) && deployed !== reported) {
        reported = deployed;
        o.onUpdate(deployed);
      }
    } catch {
      // Offline or mid-deploy: try again on the next tick.
    } finally {
      busy = false;
    }
  };
  const onVisible = () => { if (doc.visibilityState === 'visible') void check(); };
  const onFocus = () => void check();
  const onOnline = () => void check(true);
  doc.addEventListener('visibilitychange', onVisible);
  win.addEventListener('focus', onFocus);
  win.addEventListener('online', onOnline);
  const timer = setInterval(() => void check(), o.everyMs ?? UPDATE_CHECK_EVERY_MS);
  void check(true);
  return () => {
    stopped = true;
    clearInterval(timer);
    doc.removeEventListener('visibilitychange', onVisible);
    win.removeEventListener('focus', onFocus);
    win.removeEventListener('online', onOnline);
  };
}

// Notices text the person typed into the page (a message being written, a profile edit) so the banner
// can ask before a reload would lose it. A box counts only after someone types in it and only while it
// still holds text, so a sent message (box cleared) or a prefilled form nobody touched doesn't count.
// It listens to input events rather than comparing with saved values, because React keeps a box's
// default value in step with what's typed.
export interface TypingTracker { hasUnsavedTyping: () => boolean; stop: () => void }

const TEXT_TYPES = new Set(['', 'text', 'email', 'search', 'url', 'tel', 'number']);

export function trackTyping(doc: Document | undefined = typeof document !== 'undefined' ? document : undefined): TypingTracker {
  if (!doc) return { hasUnsavedTyping: () => false, stop: () => {} };
  const touched = new Set<HTMLInputElement | HTMLTextAreaElement>();
  const onInput = (e: Event) => {
    const el = e.target as HTMLInputElement | HTMLTextAreaElement | null;
    if (!el || typeof el.value !== 'string') return;
    const tag = (el.tagName || '').toLowerCase();
    if (tag === 'textarea' || (tag === 'input' && TEXT_TYPES.has(((el as HTMLInputElement).getAttribute('type') || '').toLowerCase()))) touched.add(el);
  };
  doc.addEventListener('input', onInput, true);
  return {
    hasUnsavedTyping: () => {
      for (const el of touched) {
        if (!el.isConnected) { touched.delete(el); continue; } // left that screen
        if (el.value.trim()) return true;
      }
      return false;
    },
    stop: () => doc.removeEventListener('input', onInput, true),
  };
}
