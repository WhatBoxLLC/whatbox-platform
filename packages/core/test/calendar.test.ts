// Add to calendar: links for Google and Outlook, and the .ics with the street address only for those who may see it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL, eventIcs, googleCalendarUrl, outlookCalendarUrl } from '../src/index';

const ev = { id: 'ev_1', title: 'Bowling, night', summary: 'Fun', startsAt: '2026-12-22T01:00:00.000Z', endsAt: undefined, online: false, venue: 'Main Event', address: '1 Main St', city: 'Dallas', region: 'TX', country: 'US', status: 'published' as const };

test('calendar links and file carry the time, place and street address', () => {
  const g = new URL(googleCalendarUrl(ev, 'https://app.afterh.com/events/ev_1'));
  assert.equal(g.searchParams.get('dates'), '20261222T010000Z/20261222T030000Z', 'two hours when no end');
  assert.equal(g.searchParams.get('location'), 'Main Event, 1 Main St, Dallas, TX, US');
  const o = new URL(outlookCalendarUrl(ev, 'https://x', true));
  assert.equal(o.host, 'outlook.live.com');
  assert.equal(o.searchParams.get('startdt'), '2026-12-22T01:00:00Z');
  assert.equal(new URL(outlookCalendarUrl(ev, 'https://x', false)).host, 'outlook.office.com');
  const ics = eventIcs(ev, 'https://x');
  assert.match(ics, /UID:ev_1@whatbox/);
  assert.match(ics, /LOCATION:Main Event\\, 1 Main St\\, Dallas\\, TX\\, US/);
  assert.ok(ics.split('\r\n').every((l) => l.length <= 75));
});

test("can't go, address for the poster, and the signed calendar file", async () => {
  const mp = await createMemoryPlatform({ publicApiUrl: 'https://api.test' });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  await admin.updateSite('site_afterh', { settings: { groups: { enabled: true, freeChat: false, paidShareContact: true } } });
  const site = await admin.site('site_afterh');
  const member = async (email: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    const v = await api.verify(s.challengeId, s.devCode!);
    api.setToken(v.token);
    if (v.isNew) await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: 'Xavi', birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  const org = await member(DEMO_MEMBER_EMAIL);
  const joe = await member('joe.cal@example.com');
  const g = (await admin.saveGroup('site_afterh', { name: 'Cal Friends', city: 'Dallas', country: 'US' })).find((x) => x.name === 'Cal Friends')!;
  await admin.setGroupRole('site_afterh', g.id, org.id, 'owner');
  await admin.setGroupRole('site_afterh', g.id, joe.id, 'member');
  const soon = new Date(Date.now() + 5 * 86400_000).toISOString();
  const gv = await org.api.saveGroupEvent(g.id, { title: 'Bowling night', startsAt: soon, endsAt: new Date(Date.parse(soon) + 3 * 3600_000).toISOString(), city: 'Dallas', address: '1 Main St' });
  const id = gv.events[0].id;
  assert.equal((await org.api.event(id)).address, '1 Main St', 'the organizer sees the address without saying going');
  let v = await joe.api.event(id);
  assert.equal(v.address, undefined);
  v = await joe.api.rsvp(id, 'cant');
  assert.equal(v.myRsvp, 'cant');
  assert.equal(v.goingCount, 0);
  v = await joe.api.rsvp(id, 'going');
  assert.equal(v.address, '1 Main St');
  const url = new URL(v.calendarFileUrl!);
  assert.equal(url.pathname, `/v1/calendar/afterh/${id}.ics`);
  const f = await mp.platform.eventCalendarFile(site, id, url.searchParams.get('m')!, url.searchParams.get('t')!);
  assert.match(f.ics, /1 Main St/);
  await assert.rejects(mp.platform.eventCalendarFile(site, id, org.id, url.searchParams.get('t')!), /not valid/);
  await joe.api.rsvp(id, 'interested');
  const later = await mp.platform.eventCalendarFile(site, id, url.searchParams.get('m')!, url.searchParams.get('t')!);
  assert.ok(!later.ics.includes('1 Main St'), 'not going any more: no address');
});
