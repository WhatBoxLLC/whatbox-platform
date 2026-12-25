// HTTP implementation of the client contract, talking to apps/api.
import { ApiError, type AdminApi, type MemberApi } from './api';
import type { ProfilePatch } from './services';
import type { ClientPlatform, MemberEvent } from './types';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

function makeRequest(baseUrl: string, headers: () => Record<string, string>) {
  return async function req<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const form = typeof FormData !== 'undefined' && body instanceof FormData;
    const res = await fetch(baseUrl.replace(/\/$/, '') + path, {
      method,
      headers: form ? headers() : { 'Content-Type': 'application/json', ...headers() },
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new ApiError(data?.code ?? 'http_' + res.status, data?.message ?? res.statusText, res.status);
    return data as T;
  };
}

// A logo upload. The web passes a data: or blob: URI and keeps the original file (and its transparency);
// native passes a file:// URI.
async function logoForm(uri: string, clean: boolean) {
  const fd = new FormData();
  fd.append('clean', clean ? 'true' : 'false');
  if (typeof document !== 'undefined') fd.append('file', await (await fetch(uri)).blob(), 'logo');
  else fd.append('file', { uri, name: 'logo.png', type: 'image/png' } as unknown as Blob);
  return fd;
}

// Server-sent events over XMLHttpRequest: works in browsers and React Native alike, and unlike
// EventSource it can send the Authorization header. Reconnects with backoff until unsubscribed.
function streamEvents(url: string, headers: () => Record<string, string>, onEvent: (ev: MemberEvent) => void, onOpen?: () => void): () => void {
  let xhr: XMLHttpRequest | null = null;
  let stopped = false;
  let retry = 1000;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const connect = () => {
    if (stopped) return;
    let seen = 0;
    let openedAt = 0;
    let buf = '';
    xhr = new XMLHttpRequest();
    xhr.open('GET', url);
    for (const [k, v] of Object.entries(headers())) xhr.setRequestHeader(k, v);
    xhr.setRequestHeader('Accept', 'text/event-stream');
    xhr.onprogress = () => {
      const text = xhr!.responseText;
      if (!openedAt && xhr!.status === 200) { openedAt = Date.now(); onOpen?.(); }
      buf += text.slice(seen);
      seen = text.length;
      let i: number;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const data = chunk.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
        if (data) { retry = 1000; try { onEvent(JSON.parse(data)); } catch { /* ignore malformed */ } }
      }
      // long-lived streams: start fresh before the buffer grows large
      if (seen > 1_000_000) xhr!.abort();
    };
    const again = () => {
      if (stopped) return;
      if (xhr && xhr.status === 401) { stopped = true; return; }
      // It worked for a while, so this is a fresh drop: reconnect quickly.
      if (openedAt && Date.now() - openedAt > 10_000) retry = 1000;
      timer = setTimeout(connect, retry);
      retry = Math.min(retry * 2, 30_000);
    };
    xhr.onerror = again;
    xhr.onload = again; // server closed the stream
    xhr.onabort = again;
    xhr.send();
  };
  connect();
  return () => { stopped = true; if (timer) clearTimeout(timer); xhr?.abort(); };
}

// JSON drops undefined, so an answer the member cleared (height, a number) would silently stay. null says "cleared".
const clearedAsNull = (fields: object) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v === undefined ? null : v]));
function withCleared(patch: ProfilePatch) {
  return {
    ...patch,
    ...(patch.fields ? { fields: clearedAsNull(patch.fields) } : {}),
    ...(patch.partner?.fields ? { partner: { ...patch.partner, fields: clearedAsNull(patch.partner.fields) } } : {}),
  };
}

const qs = (o: Record<string, unknown>) =>
  '?' + new URLSearchParams({ q: JSON.stringify(o) }).toString();

export function createHttpMemberApi(baseUrl: string, siteKey: string, platform: ClientPlatform): MemberApi {
  let token: string | null = null;
  const g = (id: string) => '/v1/groups/' + encodeURIComponent(id);
  const req = makeRequest(baseUrl, () => ({
    'X-Site': siteKey,
    'X-Client-Platform': platform,
    ...(token ? { Authorization: 'Bearer ' + token } : {}),
  }));
  return {
    siteKey,
    setToken: (t) => { token = t; },
    site: () => req('GET', '/v1/site'),
    pages: () => req('GET', '/v1/site/pages'),
    page: (slug) => req('GET', '/v1/site/pages/' + encodeURIComponent(slug)),
    startVerification: (channel, target) => req('POST', '/v1/auth/start', { channel, target }),
    codeStatus: (challengeId) => req('GET', '/v1/auth/code-status/' + encodeURIComponent(challengeId)),
    verify: (challengeId, code, o) => req('POST', '/v1/auth/verify', { challengeId, code, remember: o?.remember, ...(o?.source ? { source: o.source } : {}), ...(o?.password ? { password: o.password } : {}) }),
    signInWithPassword: (email, password, o) => req('POST', '/v1/auth/password', { email, password, remember: o?.remember }),
    passkeyOptions: () => req('POST', '/v1/auth/passkey/options', {}),
    signInWithPasskey: (ticket, response, o) => req('POST', '/v1/auth/passkey', { ticket, response, remember: o?.remember }),
    signOutEverywhere: async () => { await req('POST', '/v1/auth/sign-out-everywhere'); token = null; },
    security: () => req('GET', '/v1/me/security'),
    reauthStart: () => req('POST', '/v1/me/security/confirm/start', {}),
    reauth: (input) => req('POST', '/v1/me/security/confirm', input),
    setPassword: (password) => req('PUT', '/v1/me/security/password', { password }),
    removePassword: () => req('DELETE', '/v1/me/security/password'),
    passkeyRegisterOptions: () => req('POST', '/v1/me/security/passkeys/options', {}),
    addPasskey: (ticket, response, name) => req('POST', '/v1/me/security/passkeys', { ticket, response, name }),
    removePasskey: (id) => req('DELETE', '/v1/me/security/passkeys/' + encodeURIComponent(id)),
    signOutDevice: (id) => req('DELETE', '/v1/me/security/devices/' + encodeURIComponent(id)),
    signOutOthers: () => req('POST', '/v1/me/security/devices/sign-out-others', {}),
    requestEmailChange: (input) => req('POST', '/v1/auth/email-change', input),
    unsubscribe: (memberId, sig) => req('POST', '/v1/unsubscribe', { m: memberId, t: sig }),
    signOut: async () => { await req('POST', '/v1/auth/sign-out'); token = null; },
    me: () => req('GET', '/v1/me'),
    updateMe: (patch) => req('PATCH', '/v1/me', withCleared(patch)),
    geoCountries: () => req('GET', '/v1/geo/countries'),
    geoSearch: (country, q) => req('GET', `/v1/geo/search?${new URLSearchParams({ ...(country ? { country } : {}), q })}`),
    geoNear: (lat, lng) => req('GET', `/v1/geo/near?lat=${lat}&lng=${lng}`),
    addPhoto: async (input) => {
      if (!input.url) return req('POST', '/v1/me/photos', input);
      // Real files go up as multipart. The web passes a data: or blob: URI; native passes a file:// URI.
      const fd = new FormData();
      fd.append('kind', input.kind);
      if (input.rating) fd.append('rating', input.rating);
      if (input.consent) fd.append('consent', 'true');
      if (input.replaces) fd.append('replaces', input.replaces);
      if (typeof document !== 'undefined') fd.append('file', await (await fetch(input.url)).blob(), 'photo');
      else fd.append('file', { uri: input.url, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
      return req('POST', '/v1/me/photos/upload', fd);
    },
    updatePhoto: (id, patch) => req('PATCH', '/v1/me/photos/' + id, patch),
    deletePhoto: (id) => req('DELETE', '/v1/me/photos/' + id),
    setTier: (tier) => req('POST', '/v1/me/tier', { tier }),
    checkout: (tier, urls) => req('POST', '/v1/me/checkout', { tier, ...urls }),
    cancelSubscription: () => req('POST', '/v1/me/subscription/cancel', {}),
    startIdCheck: (returnUrl) => req('POST', '/v1/me/id-check', { returnUrl }),
    privateAccess: () => req('GET', '/v1/me/private-access'),
    requestAccess: (ownerId) => req<{ status: 'requested' | 'granted' }>('POST', `/v1/members/${ownerId}/private-access`).then((r) => r.status),
    decideAccess: (viewerId, action) => req('POST', `/v1/me/private-access/${viewerId}`, { action }),
    revealPhoto: (ownerId, photoId) => req('POST', `/v1/members/${ownerId}/photos/${photoId}/reveal`, {}),
    search: (filters) => req('GET', '/v1/members' + qs(filters as Record<string, unknown>)),
    profile: (id) => req('GET', '/v1/members/' + id),
    previewProfile: () => req('GET', '/v1/me/preview'),
    events: (which) => req('GET', '/v1/events' + (which === 'past' ? '?when=past' : '')),
    event: (id) => req('GET', '/v1/events/' + encodeURIComponent(id)),
    rsvp: (id, status) => req('PUT', '/v1/events/' + encodeURIComponent(id) + '/rsvp', { status }),
    home: () => req('GET', '/v1/home'),
    news: () => req('GET', '/v1/news'),
    groups: () => req('GET', '/v1/groups'),
    group: (id) => req('GET', g(id)),
    joinGroup: (id, answers) => req('POST', g(id) + '/join', { answers }),
    leaveGroup: (id) => req('POST', g(id) + '/leave'),
    groupChat: (id) => req('GET', g(id) + '/chat'),
    postGroupChat: (id, body) => req('POST', g(id) + '/chat', { body }),
    removeGroupPost: (id, postId) => req('DELETE', g(id) + '/posts/' + encodeURIComponent(postId)),
    postGroupAnnouncement: (id, body) => req('POST', g(id) + '/announcements', { body }),
    groupRequests: (id) => req('GET', g(id) + '/requests'),
    decideGroupRequest: (id, memberId, decision) => req('POST', g(id) + '/requests/' + encodeURIComponent(memberId), { decision }),
    groupRoster: (id) => req('GET', g(id) + '/roster'),
    groupHiddenPosts: (id) => req('GET', g(id) + '/hidden-posts'),
    removeGroupMember: (id, memberId) => req('DELETE', g(id) + '/roster/' + encodeURIComponent(memberId)),
    updateGroupPage: (id, patch) => req('PATCH', g(id), patch),
    setGroupLogo: async (id, uri, clean) => uri ? req('POST', g(id) + '/logo', await logoForm(uri, clean)) : req('DELETE', g(id) + '/logo'),
    setGroupModerator: (id, memberId, on) => req('POST', g(id) + '/roster/' + encodeURIComponent(memberId) + '/moderator', { on }),
    saveGroupEvent: (id, e) => req('PUT', g(id) + '/events', e),
    like: (id, on) => req(on ? 'POST' : 'DELETE', `/v1/members/${id}/like`),
    pass: (id) => req('POST', `/v1/members/${id}/pass`, {}),
    discover: () => req('GET', '/v1/discover'),
    block: (id, on) => req(on ? 'POST' : 'DELETE', `/v1/members/${id}/block`),
    report: (id, reason, about) => req('POST', `/v1/members/${id}/report`, { reason, ...about }),
    translate: (ref) => req('POST', '/v1/translate', ref),
    activity: (kind) => req('GET', '/v1/activity/' + kind),
    subscribe: (onEvent, onOpen) => {
      if (typeof XMLHttpRequest === 'undefined' || !token) return () => {};
      return streamEvents(baseUrl.replace(/\/$/, '') + '/v1/live', () => ({
        'X-Site': siteKey, 'X-Client-Platform': platform, ...(token ? { Authorization: 'Bearer ' + token } : {}),
      }), onEvent, onOpen);
    },
    registerPush: (t, p) => req('POST', '/v1/me/push', { token: t, platform: p }),
    favorite: (id, on) => req(on ? 'POST' : 'DELETE', `/v1/members/${id}/favorite`),
    deleteAccount: async (confirm) => { const r = await req<{ deleted: boolean; purgeAt?: string }>('POST', '/v1/me/delete', { confirm }); token = null; return r; },
    signInWithProvider: (provider, idToken, o) => req('POST', '/v1/auth/provider', { provider, idToken, ...(o?.source ? { source: o.source } : {}) }),
    conversations: () => req('GET', '/v1/conversations'),
    conversation: (id) => req('GET', '/v1/conversations/' + id),
    send: (id, body) => req('POST', '/v1/conversations/' + id, { body }),
    deleteConversation: (id) => req('DELETE', '/v1/conversations/' + id),
    shareContact: (id) => req('POST', `/v1/conversations/${id}/share-contact`),
    stopSharingContact: (id) => req('DELETE', `/v1/conversations/${id}/share-contact`),
    unreadCount: () => req<{ count: number }>('GET', '/v1/conversations/unread').then((r) => r.count),
    feedback: () => req('GET', '/v1/feedback'),
    sendFeedback: (i) => req('POST', '/v1/feedback', i),
  };
}

export function createHttpAdminApi(baseUrl: string): AdminApi {
  let token: string | null = null;
  const req = makeRequest(baseUrl, (): Record<string, string> => (token ? { Authorization: 'Bearer ' + token } : {}));
  const s = (id: string) => '/v1/admin/sites/' + id;
  return {
    setToken: (t) => { token = t; },
    start: (email) => req('POST', '/v1/admin/auth/start', { email }),
    verify: (challengeId, code) => req('POST', '/v1/admin/auth/verify', { challengeId, code }),
    signOut: async (everywhere) => { await req('POST', '/v1/admin/auth/sign-out', { everywhere: !!everywhere }).catch(() => {}); token = null; },
    me: () => req('GET', '/v1/admin/me'),
    site: (id) => req('GET', s(id)),
    updateSite: (id, patch) => req('PATCH', s(id), patch),
    redditServer: (id, test) => test ? req('POST', s(id) + '/reddit-server/test', {}) : req('GET', s(id) + '/reddit-server'),
    metaServer: (id, testCode) => testCode ? req('POST', s(id) + '/meta-server/test', { testCode }) : req('GET', s(id) + '/meta-server'),
    setBrand: async (id, kind, uri, clean) => uri
      ? req('POST', s(id) + '/brand/' + kind, await logoForm(uri, clean))
      : req('DELETE', s(id) + '/brand/' + kind),
    saveField: (id, def) => req('PUT', s(id) + '/fields/' + def.key, def),
    deleteField: (id, key) => req('DELETE', s(id) + '/fields/' + key),
    stats: (id) => req('GET', s(id) + '/stats'),
    dashboard: (id, days) => req('GET', s(id) + '/dashboard?days=' + days),
    dashboardAll: (days) => req('GET', '/v1/admin/dashboard?days=' + days),
    dashboardDetail: (id, metric, from, to) => req('GET', s(id) + '/dashboard/detail?metric=' + metric + '&from=' + from + (to ? '&to=' + to : '')),
    demographics: (id, who) => req('GET', s(id) + '/demographics?who=' + who),
    demographicList: (id, who, group, bar, page) => req('GET', s(id) + '/demographics/list?who=' + who + '&group=' + encodeURIComponent(group)
      + '&bar=' + encodeURIComponent(bar) + (page ? '&page=' + page : '')),
    memberPlaces: (id) => req('GET', s(id) + '/member-places'),
    memberPlaceList: (id, country, region, page) => req('GET', s(id) + '/member-places/list?country=' + encodeURIComponent(country)
      + (region !== undefined ? '&region=' + encodeURIComponent(region) : '') + (page ? '&page=' + page : '')),
    moderation: (id, status, o) => req('GET', s(id) + '/moderation?status=' + status + (o?.kind ? '&kind=' + encodeURIComponent(o.kind) : '') + (o?.confidence ? '&confidence=' + encodeURIComponent(o.confidence) : '') + (o?.level ? '&level=' + encodeURIComponent(o.level) : '') + (o?.type ? '&type=' + encodeURIComponent(o.type) : '')),
    moderationLevels: (id) => req('GET', s(id) + '/moderation-levels'),
    moderationCounts: (id) => req('GET', s(id) + '/moderation-counts'),
    riskBuckets: (id) => req('GET', s(id) + '/moderation-risk'),
    bulkRisk: (id, confidence, decision, expected) => req('POST', s(id) + '/moderation-risk', { confidence, decision, expected }),
    decide: (id, item, decision, text) => req('POST', s(id) + '/moderation/' + item, { decision, text }),
    recheckModeration: (id) => req('POST', s(id) + '/moderation-recheck', {}),
    runNicheChecks: (id) => req('POST', s(id) + '/niche-checks', {}),
    lessons: (id) => req('GET', s(id) + '/ai-lessons'),
    teach: (id, input) => req('POST', s(id) + '/ai-lessons', input),
    updateLesson: (id, lesson, patch) => req('PATCH', s(id) + '/ai-lessons/' + encodeURIComponent(lesson), patch),
    deleteLesson: (id, lesson) => req('DELETE', s(id) + '/ai-lessons/' + encodeURIComponent(lesson)),
    scanLesson: (id, input) => req('POST', s(id) + '/ai-lessons-scan', input),
    members: (id, o) => req('GET', s(id) + '/members?search=' + encodeURIComponent(o.search ?? '') + '&page=' + (o.page ?? 1) + (o.status ? '&status=' + o.status : '')),
    campaigns: (id) => req('GET', s(id) + '/campaigns'),
    saveCampaign: (id, c) => req('PUT', s(id) + '/campaigns', c),
    campaignPreview: (id, c) => req('GET', s(id) + '/campaigns/' + encodeURIComponent(c) + '/preview'),
    testCampaign: (id, c) => req('POST', s(id) + '/campaigns/' + encodeURIComponent(c) + '/test', {}),
    startCampaign: (id, c) => req('POST', s(id) + '/campaigns/' + encodeURIComponent(c) + '/start', {}),
    pauseCampaign: (id, c) => req('POST', s(id) + '/campaigns/' + encodeURIComponent(c) + '/pause', {}),
    memberProfile: (id, m) => req('GET', s(id) + '/members/' + encodeURIComponent(m)),
    setMemberStatus: (id, m, status, o) => req('PATCH', s(id) + '/members/' + m, { status, ...o }),
    codeSends: (id, address) => req('POST', s(id) + '/code-sends', { address }), // POST: keeps the address out of URLs and logs
    memberContact: (id, m) => req('GET', s(id) + '/members/' + encodeURIComponent(m) + '/contact'),
    memberConversations: (id, m) => req('GET', s(id) + '/members/' + encodeURIComponent(m) + '/conversations'),
    memberLikes: (id, m) => req('GET', s(id) + '/members/' + encodeURIComponent(m) + '/likes'),
    memberConversation: (id, m, o) => req('GET', s(id) + '/members/' + encodeURIComponent(m) + '/conversations/' + encodeURIComponent(o)),
    translate: (id, ref) => req('POST', s(id) + '/translate', ref),
    setMemberTier: (id, m, tier) => req('PATCH', s(id) + '/members/' + m + '/tier', { tier }),
    setMemberWatch: (id, m, w) => w ? req('PUT', s(id) + '/members/' + encodeURIComponent(m) + '/watch', w) : req('DELETE', s(id) + '/members/' + encodeURIComponent(m) + '/watch'),
    memberIdCheck: (id, m, action) => req('POST', s(id) + '/members/' + m + '/id-check', { action }),
    updateMemberBasics: (id, m, p) => req('PATCH', s(id) + '/members/' + encodeURIComponent(m) + '/basics', p),
    updateMemberAbout: (id, m, c) => req('PATCH', s(id) + '/members/' + encodeURIComponent(m) + '/about', c),
    removeMemberPhoto: (id, m, ph) => req('DELETE', s(id) + '/members/' + encodeURIComponent(m) + '/photos/' + encodeURIComponent(ph)),
    audit: (siteId) => req('GET', '/v1/admin/audit' + (siteId ? '?site=' + encodeURIComponent(siteId) : '')),
    platform: (month) => req('GET', '/v1/admin/platform' + (month ? '?month=' + encodeURIComponent(month) : '')),
    createSite: (input) => req('POST', '/v1/admin/platform/sites', input),
    platformUpdateSite: (id, patch) => req('PATCH', '/v1/admin/platform/sites/' + encodeURIComponent(id), patch),
    saveOwner: (input) => req('POST', '/v1/admin/platform/owners', input),
    deleteOwner: (id) => req('DELETE', '/v1/admin/platform/owners/' + encodeURIComponent(id)),
    saveAccount: (input) => req('POST', '/v1/admin/platform/accounts', input),
    deleteAccount: (id) => req('DELETE', '/v1/admin/platform/accounts/' + encodeURIComponent(id)),
    ai: (month) => req('GET', '/v1/admin/platform/ai' + (month ? '?month=' + encodeURIComponent(month) : '')),
    aiAddCaller: (input) => req('POST', '/v1/admin/platform/ai/callers', input),
    aiUpdateCaller: (id, patch) => req('PATCH', '/v1/admin/platform/ai/callers/' + encodeURIComponent(id), patch),
    aiReplaceKey: (id) => req('POST', '/v1/admin/platform/ai/callers/' + encodeURIComponent(id) + '/key'),
    pages: (id) => req('GET', s(id) + '/pages'),
    savePage: (id, page) => req('PUT', s(id) + '/pages/' + page.slug, page),
    deletePage: (id, slug) => req('DELETE', s(id) + '/pages/' + slug),
    events: (id) => req('GET', s(id) + '/events'),
    saveEvent: (id, e) => req('PUT', s(id) + '/events', e),
    deleteEvent: (id, ev) => req('DELETE', s(id) + '/events/' + encodeURIComponent(ev)),
    feedbackList: (id, st) => req('GET', s(id) + '/feedback' + (st ? '?status=' + encodeURIComponent(st) : '')),
    feedbackItem: (id, f) => req('GET', s(id) + '/feedback/' + encodeURIComponent(f)),
    replyFeedback: (id, f, i) => req('POST', s(id) + '/feedback/' + encodeURIComponent(f) + '/reply', i),
    setFeedbackStatus: (id, f, status) => req('PATCH', s(id) + '/feedback/' + encodeURIComponent(f), { status }),
    news: (id) => req('GET', s(id) + '/news'),
    saveNews: (id, p) => req('PUT', s(id) + '/news', p),
    deleteNews: (id, n) => req('DELETE', s(id) + '/news/' + encodeURIComponent(n)),
    groups: (id) => req('GET', s(id) + '/groups'),
    saveGroup: (id, grp) => req('PUT', s(id) + '/groups', grp),
    deleteGroup: (id, gid) => req('DELETE', s(id) + '/groups/' + encodeURIComponent(gid)),
    setGroupLogo: async (id, gid, uri, clean) => uri
      ? req('POST', s(id) + '/groups/' + encodeURIComponent(gid) + '/logo', await logoForm(uri, clean))
      : req('DELETE', s(id) + '/groups/' + encodeURIComponent(gid) + '/logo'),
    groupMembers: (id, gid) => req('GET', s(id) + '/groups/' + encodeURIComponent(gid) + '/members'),
    groupPosts: (id, gid) => req('GET', s(id) + '/groups/' + encodeURIComponent(gid) + '/posts'),
    removeGroupPost: (id, gid, pid) => req('DELETE', s(id) + '/groups/' + encodeURIComponent(gid) + '/posts/' + encodeURIComponent(pid)),
    setGroupRole: (id, gid, memberId, role) => req('PUT', s(id) + '/groups/' + encodeURIComponent(gid) + '/members/' + encodeURIComponent(memberId), { role }),
  };
}
