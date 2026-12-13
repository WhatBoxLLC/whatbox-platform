// "Add to calendar" for events: links that open Google Calendar, Outlook.com and Outlook (Microsoft 365) with
// the event filled in, and the .ics file Apple Calendar and desktop Outlook open. Times are UTC so every
// calendar shows them in the reader's own time zone.
import type { SiteEvent } from './types';

type CalEvent = Pick<SiteEvent, 'id' | 'title' | 'summary' | 'startsAt' | 'endsAt' | 'online' | 'venue' | 'address' | 'city' | 'region' | 'country' | 'status'>;

/** Events without an end are put in calendars as 2 hours long. */
export const DEFAULT_EVENT_HOURS = 2;
export function calendarEnd(e: Pick<SiteEvent, 'startsAt' | 'endsAt'>): string {
  return e.endsAt ?? new Date(Date.parse(e.startsAt) + DEFAULT_EVENT_HOURS * 3600_000).toISOString();
}

/** Where it is: the venue and street address when the reader may see it, then city, state and country. */
export function calendarPlace(e: Pick<SiteEvent, 'online' | 'venue' | 'address' | 'city' | 'region' | 'country'>): string {
  if (e.online) return 'Online';
  const first = e.address ? [e.venue, e.address].filter(Boolean).join(', ') : e.venue;
  return [first, e.city, e.region, e.country].filter(Boolean).join(', ');
}

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
// Lines longer than 75 bytes are folded, as the format requires (some calendars reject long lines).
const fold = (line: string) => { const out: string[] = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
const about = (e: CalEvent, pageUrl: string) => [e.summary, pageUrl].filter(Boolean).join('\n\n');

export function eventIcs(e: CalEvent, pageUrl: string): string {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WhatBox//Events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${e.id}@whatbox`, `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(e.startsAt)}`, `DTEND:${stamp(calendarEnd(e))}`,
    `SUMMARY:${icsText(e.title)}`, `LOCATION:${icsText(calendarPlace(e))}`,
    `DESCRIPTION:${icsText(about(e, pageUrl))}`, `URL:${pageUrl}`,
    ...(e.status === 'cancelled' ? ['STATUS:CANCELLED'] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function googleCalendarUrl(e: CalEvent, pageUrl: string): string {
  const p = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${stamp(e.startsAt)}/${stamp(calendarEnd(e))}`, details: about(e, pageUrl), location: calendarPlace(e) });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** Outlook on the web. personal: Outlook.com / Hotmail; otherwise Microsoft 365 (work or school). */
export function outlookCalendarUrl(e: CalEvent, pageUrl: string, personal: boolean): string {
  const iso = (s: string) => new Date(s).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const p = new URLSearchParams({ path: '/calendar/action/compose', rru: 'addevent', subject: e.title, startdt: iso(e.startsAt), enddt: iso(calendarEnd(e)), body: about(e, pageUrl), location: calendarPlace(e) });
  return `https://${personal ? 'outlook.live.com' : 'outlook.office.com'}/calendar/0/action/compose?${p.toString()}`;
}
