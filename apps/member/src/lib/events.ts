import type { SiteEvent } from '@whatbox/core';

// Event times show in the event's own time zone (a Denver meetup reads "7 PM MST" wherever you are).
export function eventWhen(e: Pick<SiteEvent, 'startsAt' | 'endsAt' | 'timezone'>, opts: { short?: boolean } = {}) {
  const tz = e.timezone;
  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => {
    try { return new Date(iso).toLocaleString('en-US', { ...o, timeZone: tz }); } catch { return new Date(iso).toLocaleString('en-US', o); }
  };
  const day: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
  const time: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' };
  if (opts.short) return fmt(e.startsAt, { ...day, hour: 'numeric', minute: '2-digit' });
  const start = `${fmt(e.startsAt, day)}, ${fmt(e.startsAt, time)}`;
  if (!e.endsAt) return start;
  const sameDay = fmt(e.startsAt, day) === fmt(e.endsAt, day);
  return sameDay ? `${start} to ${fmt(e.endsAt, time)}` : `${fmt(e.startsAt, day)} to ${fmt(e.endsAt, day)}`;
}

export function eventPlace(e: Pick<SiteEvent, 'online' | 'venue' | 'city' | 'region'>) {
  if (e.online) return 'Online';
  return [e.venue, [e.city, e.region].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
}

export function dateBlock(e: Pick<SiteEvent, 'startsAt' | 'timezone'>) {
  const f = (o: Intl.DateTimeFormatOptions) => { try { return new Date(e.startsAt).toLocaleString('en-US', { ...o, timeZone: e.timezone }); } catch { return new Date(e.startsAt).toLocaleString('en-US', o); } };
  return { month: f({ month: 'short' }).toUpperCase(), day: f({ day: 'numeric' }) };
}

type Placed = Pick<SiteEvent, 'online' | 'venue' | 'address' | 'city' | 'region' | 'country'>;

/** Where the map should point: the street address when the member can see it, else the place name and city. */
export function mapQuery(e: Placed): string {
  if (e.online) return '';
  return [e.address || e.venue, e.city, e.region, e.country].filter(Boolean).join(', ');
}

/** Opens the phone's default map app (Apple Maps on iPhone, Google Maps on Android), or Google Maps on the web. */
export function mapUrl(e: Placed, os: string): string {
  const q = encodeURIComponent(mapQuery(e));
  if (os === 'ios') return `maps://?q=${q}`;
  if (os === 'android') return `geo:0,0?q=${q}`;
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}
