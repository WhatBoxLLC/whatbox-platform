import type { MemberApi, MemberEvent, MyProfile, PublicSite } from '@whatbox/core';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { registerForPush } from './push';
import { AppState, Platform } from 'react-native';
import { PLAYED } from './holiday-keys';
import { brandFileUrl, DEFAULT_SITE, IS_PREVIEW, memberApi, ON_ADMIN_HOST } from './backend';
import { storage, tabStorage } from './storage';

/** resync: the live stream just (re)connected or the app came back to the front, so anything missed needs loading. */
export type LiveEvent = MemberEvent | { type: 'resync' };

interface SessionState {
  api: MemberApi;
  site: PublicSite;
  siteKey: string;
  me: MyProfile | null;
  ready: boolean;
  signedIn: boolean;
  /** remember false: web only, the token lives in this tab until it closes. */
  signIn(token: string, remember?: boolean): Promise<MyProfile | null>;
  signOut(opts?: { everywhere?: boolean }): Promise<void>;
  refreshMe(): Promise<MyProfile | null>;
  setMe(me: MyProfile): void;
  switchSite(key: string): Promise<void>;
  unread: number;
  refreshUnread(): void;
  onEvent(fn: (ev: LiveEvent) => void): () => void; // live updates for screens
}

const Ctx = createContext<SessionState | null>(null);
const tokenKey = (site: string) => `whatbox.token.${site}`;
const SITE_KEY = 'whatbox.preview.site';

function initialSite(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search).get('site');
    if (q) return q;
    // Production: app.afterh.com serves AfterH. The API matches the bare domain.
    const host = window.location.hostname;
    if (!IS_PREVIEW && !ON_ADMIN_HOST && host && host !== 'localhost' && !/^[\d.]+$/.test(host) && !host.endsWith('.azurecontainerapps.io')) return host.replace(/^(app|www)\./, '');
  }
  return DEFAULT_SITE;
}

export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [api, setApi] = useState<MemberApi | null>(null);
  const [site, setSite] = useState<PublicSite | null>(null);
  const [me, setMe] = useState<MyProfile | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const listeners = useRef(new Set<(ev: LiveEvent) => void>());

  // One live stream per signed-in session; screens listen through onEvent.
  const live = signedIn && !!me?.member.profileComplete;
  useEffect(() => {
    if (!api || !live) return;
    const tell = (ev: LiveEvent) => {
      if (ev.type === 'message' || ev.type === 'resync') api.unreadCount().then(setUnread).catch(() => {});
      for (const fn of listeners.current) fn(ev);
    };
    const connect = () => api.subscribe(tell, () => tell({ type: 'resync' }));
    let off = connect();
    // A phone (or a sleeping laptop) drops the stream in the background, sometimes without telling us. On return,
    // start a new one; it resyncs when it opens.
    let awaySince = 0;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') awaySince = Date.now();
      else if (s === 'active' && awaySince) {
        const away = Date.now() - awaySince;
        awaySince = 0;
        if (Platform.OS !== 'web' || away > 10_000) { off(); off = connect(); }
      }
    });
    registerForPush(api).catch(() => {});
    return () => { sub.remove(); off(); };
  }, [api, live]);

  const load = useCallback(async (key: string) => {
    try {
      const a = await memberApi(key);
      const s = await a.site();
      const token = (await storage.get(tokenKey(key))) ?? tabStorage.get(tokenKey(key));
      a.setToken(token);
      let profile: MyProfile | null = null;
      if (token) {
        try { profile = await a.me(); } catch { a.setToken(null); await storage.set(tokenKey(key), null); tabStorage.set(tokenKey(key), null); }
      }
      setApi(a); setSite(s); setMe(profile);
      showSiteIcons(s); setSignedIn(!!profile); setSiteKey(key);
      if (profile?.member.profileComplete) a.unreadCount().then(setUnread).catch(() => {});
    } catch (e: any) {
      setError(e?.message ?? 'Could not load the site.');
    }
  }, []);

  useEffect(() => {
    (async () => {
      const saved = Platform.OS === 'web' ? null : await storage.get(SITE_KEY);
      load(saved || initialSite());
    })();
  }, [load]);

  const value = useMemo<SessionState | null>(() => {
    if (!api || !site || !siteKey) return null;
    return {
      api, site, siteKey, me, ready: true, signedIn, unread,
      async signIn(token, remember = true) {
        api.setToken(token);
        await storage.set(tokenKey(siteKey), remember ? token : null);
        tabStorage.set(tokenKey(siteKey), remember ? null : token);
        const p = await api.me();
        setMe(p); setSignedIn(true);
        return p;
      },
      async signOut(opts) {
        try { await (opts?.everywhere ? api.signOutEverywhere() : api.signOut()); } catch {}
        await storage.set(tokenKey(siteKey), null);
        tabStorage.set(tokenKey(siteKey), null);
        await storage.set(PLAYED, null); // the next sign-in gets the holiday snow again
        setMe(null); setSignedIn(false); setUnread(0);
      },
      async refreshMe() {
        try { const p = await api.me(); setMe(p); return p; } catch { return null; }
      },
      setMe,
      async switchSite(key) {
        await storage.set(SITE_KEY, key);
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          const u = new URL(window.location.href);
          u.searchParams.set('site', key);
          window.history.replaceState(null, '', u.toString());
        }
        setApi(null);
        await load(key);
      },
      refreshUnread() { api.unreadCount().then(setUnread).catch(() => {}); },
      onEvent(fn) { listeners.current.add(fn); return () => { listeners.current.delete(fn); }; },
    };
  }, [api, site, siteKey, me, signedIn, unread, load]);

  if (error) return <>{fallback}</>;
  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}

/** On the web, swap the build's generic favicon for this site's own icons. The WhatBox admin address
 * shows WhatBox's icons instead (set by the admin screen), never the default site's. */
function showSiteIcons(s: PublicSite) {
  if (typeof document === 'undefined' || ON_ADMIN_HOST) return;
  const v = s.brand?.v ?? 0;
  const set = (rel: string, file: string, sizes?: string) => {
    const href = brandFileUrl(s.slug, file, v);
    if (!href) return;
    let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]${sizes ? `[sizes="${sizes}"]` : ''}`);
    if (!el) { el = document.createElement('link'); el.rel = rel; if (sizes) el.setAttribute('sizes', sizes); document.head.appendChild(el); }
    el.href = href;
  };
  set('icon', 'icon-32.png');
  set('apple-touch-icon', 'apple-touch-icon.png');
}
