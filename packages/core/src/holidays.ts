// Holiday looks for signed-in members: a greeting on Discover plus something falling down the page (snow and
// Santa at Christmas) the first time they open it that day. Only inside the member app, never on public pages.
// The member's own device decides what day it is, so each member sees it on their local date.
import type { Site } from './types';

export type HolidayCode = 'christmas' | 'new_year' | 'valentines' | 'st_patricks' | 'canada_day' | 'july_4' | 'thanksgiving_ca' | 'halloween' | 'thanksgiving';

export interface Holiday {
  code: HolidayCode;
  label: string;
  /** The dates, in words, for the admin. */
  when: string;
  title: string;
  text: string;
  /** Only members who live in these countries see it (ISO codes). Unset: everyone, worldwide. */
  countries?: string[];
}

export const HOLIDAYS: Holiday[] = [
  { code: 'christmas', label: 'Christmas', when: 'Dec 12 to 26, worldwide', title: 'Happy Holidays!', text: 'Wishing you a warm and merry season.' },
  { code: 'new_year', label: "New Year's", when: 'Dec 31 and Jan 1, worldwide', title: 'Happy New Year!', text: 'Here’s to new people and good company.' },
  { code: 'valentines', label: "Valentine's Day", when: 'Feb 12 to 14, US and Canada', title: 'Happy Valentine’s Day!', text: 'A lovely day to say hello to someone new.', countries: ['US', 'CA'] },
  { code: 'st_patricks', label: "St. Patrick's Day", when: 'Mar 17, US and Canada', title: 'Happy St. Patrick’s Day!', text: 'May luck be on your side today.', countries: ['US', 'CA'] },
  { code: 'canada_day', label: 'Canada Day', when: 'Jul 1, Canada only', title: 'Happy Canada Day!', text: 'Enjoy the day, wherever you’re celebrating.', countries: ['CA'] },
  { code: 'july_4', label: 'Fourth of July', when: 'Jul 3 and 4, US only', title: 'Happy Fourth of July!', text: 'Enjoy the fireworks and stay safe.', countries: ['US'] },
  { code: 'thanksgiving_ca', label: 'Canadian Thanksgiving', when: 'Second Monday of October and the day before, Canada only', title: 'Happy Thanksgiving!', text: 'We’re thankful you’re here.', countries: ['CA'] },
  { code: 'halloween', label: 'Halloween', when: 'Oct 29 to 31, US and Canada', title: 'Happy Halloween!', text: 'More treats than tricks, we hope.', countries: ['US', 'CA'] },
  { code: 'thanksgiving', label: 'Thanksgiving', when: 'Fourth Thursday of November and the day before, US only', title: 'Happy Thanksgiving!', text: 'We’re thankful you’re here.', countries: ['US'] },
];

export interface HolidayThemeSettings {
  enabled: boolean;
  /** Holidays the owner turned off, so one added later starts on. */
  off: HolidayCode[];
}

/** On for every site until an admin turns it off. */
export const DEFAULT_HOLIDAY_THEMES: HolidayThemeSettings = { enabled: true, off: [] };

export function holidaySettings(site: Pick<Site, 'settings'>): HolidayThemeSettings {
  return { ...DEFAULT_HOLIDAY_THEMES, ...site.settings.holidayThemes };
}

export function validateHolidaySettings(patch: Partial<HolidayThemeSettings>, cur?: HolidayThemeSettings): HolidayThemeSettings {
  const base = { ...DEFAULT_HOLIDAY_THEMES, ...cur };
  const off = Array.isArray(patch.off) ? patch.off : base.off;
  return {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : base.enabled,
    off: HOLIDAYS.map((h) => h.code).filter((c) => off.includes(c)),
  };
}

/** The holidays this site celebrates. */
export function siteHolidays(site: Pick<Site, 'settings'>): HolidayCode[] {
  const s = holidaySettings(site);
  return s.enabled ? HOLIDAYS.map((h) => h.code).filter((c) => !s.off.includes(c)) : [];
}

/** The holiday showing on this date (the date's own local day), if the site celebrates it. */
export function holidayOn(date: Date, allowed: HolidayCode[], country?: string): Holiday | null {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  // The nth weekday (0 = Sunday) of a month, as MMDD.
  const nth = (n: number, weekday: number, month: number) => month * 100 + 1 + ((weekday - new Date(date.getFullYear(), month - 1, 1).getDay() + 7) % 7) + (n - 1) * 7;
  const thanksgiving = nth(4, 4, 11), thanksgivingCa = nth(2, 1, 10);
  const code: HolidayCode | null =
    md >= 1212 && md <= 1226 ? 'christmas'
    : md === 1231 || md === 101 ? 'new_year'
    : md >= 212 && md <= 214 ? 'valentines'
    : md === 317 ? 'st_patricks'
    : md === 701 ? 'canada_day'
    : md === 703 || md === 704 ? 'july_4'
    : md === thanksgivingCa || md === thanksgivingCa - 1 ? 'thanksgiving_ca'
    : md >= 1029 && md <= 1031 ? 'halloween'
    : md === thanksgiving || md === thanksgiving - 1 ? 'thanksgiving'
    : null;
  if (!code || !allowed.includes(code)) return null;
  const h = HOLIDAYS.find((x) => x.code === code)!;
  return h.countries && !(country && h.countries.includes(country)) ? null : h;
}
