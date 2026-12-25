// Holiday looks for signed-in members: a greeting on Discover plus something falling down the page (snow and
// Santa at Christmas) the first time they open it that day. Only inside the member app, never on public pages.
// The member's own device decides what day it is, so each member sees it on their local date.
// Jeff's tone (Dec 2026): nothing religious or political. Easter is a chocolate bunny and eggs. US members get
// July 4, Memorial Day and Veterans Day in a big but honorable way.
import type { Site } from './types';

export type HolidayCode = 'christmas' | 'new_year' | 'valentines' | 'st_patricks' | 'easter' | 'memorial_day' | 'canada_day' | 'july_4' | 'thanksgiving_ca' | 'halloween' | 'veterans_day' | 'thanksgiving';

export interface Holiday {
  code: HolidayCode;
  label: string;
  /** The dates, in words, for the admin. */
  when: string;
  title: string;
  text: string;
  /** Said before the site's name. Unset: "From all of us at". */
  signOff?: string;
  /** Only members who live in these countries see it (ISO codes). Unset: everyone, worldwide. */
  countries?: string[];
}

export const HOLIDAYS: Holiday[] = [
  { code: 'christmas', label: 'Christmas', when: 'Dec 11 to 25, worldwide', title: 'Happy Holidays!', text: 'Wishing you a warm and merry season.' },
  { code: 'new_year', label: "New Year's", when: 'Dec 31 and Jan 1, worldwide', title: 'Happy New Year!', text: 'Here’s to new people and good company.' },
  { code: 'valentines', label: "Valentine's Day", when: 'Feb 14, US and Canada', title: 'Happy Valentine’s Day!', text: 'A lovely day to say hello to someone new.', countries: ['US', 'CA'] },
  { code: 'st_patricks', label: "St. Patrick's Day", when: 'Mar 17, US and Canada', title: 'Happy St. Patrick’s Day!', text: 'Wear green, dance a little, and may the luck find you.', countries: ['US', 'CA'] },
  { code: 'easter', label: 'Easter', when: 'Easter Sunday, US and Canada', title: 'Hoppy Easter!', text: 'Chocolate bunnies count as breakfast today.', countries: ['US', 'CA'] },
  { code: 'memorial_day', label: 'Memorial Day', when: 'Last Monday of May, US only', title: 'Memorial Day', text: 'Today we remember and honor the men and women who gave their lives for our country.', signOff: 'With gratitude,', countries: ['US'] },
  { code: 'canada_day', label: 'Canada Day', when: 'Jul 1, Canada only', title: 'Happy Canada Day!', text: 'Enjoy the day, wherever you’re celebrating.', countries: ['CA'] },
  { code: 'july_4', label: 'Fourth of July', when: 'Jul 4, US only', title: 'Happy Fourth of July!', text: 'Happy birthday, America. Here’s to the land of the free and the home of the brave.', countries: ['US'] },
  { code: 'thanksgiving_ca', label: 'Canadian Thanksgiving', when: 'Second Monday of October, Canada only', title: 'Happy Thanksgiving!', text: 'We’re thankful you’re here.', countries: ['CA'] },
  { code: 'halloween', label: 'Halloween', when: 'Oct 31, US and Canada', title: 'Happy Halloween!', text: 'More treats than tricks, we hope.', countries: ['US', 'CA'] },
  { code: 'veterans_day', label: 'Veterans Day', when: 'Nov 11, US only', title: 'Thank you, veterans', text: 'To everyone who has served our country, and to the families beside them: thank you for your service.', signOff: 'With gratitude,', countries: ['US'] },
  { code: 'thanksgiving', label: 'Thanksgiving', when: 'Fourth Thursday of November, US only', title: 'Happy Thanksgiving!', text: 'We’re thankful you’re here.', countries: ['US'] },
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

/** St. Patrick's Day shows a leprechaun, except on a site for people with dwarfism, where it could read as mocking
 *  its members. There a pint of beer stands beside the pot of gold instead (Jeff's idea). */
export function leprechaunOk(site: Pick<Site, 'settings'>): boolean {
  return site.settings.niche?.kind !== 'dwarfism';
}

/** The holidays this site celebrates. */
export function siteHolidays(site: Pick<Site, 'settings'>): HolidayCode[] {
  const s = holidaySettings(site);
  return s.enabled ? HOLIDAYS.map((h) => h.code).filter((c) => !s.off.includes(c)) : [];
}

/** Easter Sunday in the western calendar, as MMDD (the Meeus/Jones/Butcher method). */
export function easterSunday(year: number): number {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Math.floor(n / 31) * 100 + (n % 31) + 1;
}

/** The holiday showing on this date: a season (Christmas) runs two weeks ahead through the day, the rest show
 *  only on their day, plus New Year's Eve (Jeff, Dec 25 2026). (the date's own local day), if the site celebrates it. */
export function holidayOn(date: Date, allowed: HolidayCode[], country?: string): Holiday | null {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  // The nth weekday (0 = Sunday) of a month, as MMDD.
  const nth = (n: number, weekday: number, month: number) => month * 100 + 1 + ((weekday - new Date(date.getFullYear(), month - 1, 1).getDay() + 7) % 7) + (n - 1) * 7;
  const thanksgiving = nth(4, 4, 11), thanksgivingCa = nth(2, 1, 10);
  const memorial = nth(1, 1, 5) + 21 + (nth(1, 1, 5) + 28 <= 531 ? 7 : 0);
  const code: HolidayCode | null =
    md >= 1211 && md <= 1225 ? 'christmas'
    : md === 1231 || md === 101 ? 'new_year'
    : md === 214 ? 'valentines'
    : md === 317 ? 'st_patricks'
    : md === easterSunday(date.getFullYear()) ? 'easter'
    : md === memorial ? 'memorial_day'
    : md === 701 ? 'canada_day'
    : md === 704 ? 'july_4'
    : md === thanksgivingCa ? 'thanksgiving_ca'
    : md === 1031 ? 'halloween'
    : md === 1111 ? 'veterans_day'
    : md === thanksgiving ? 'thanksgiving'
    : null;
  if (!code || !allowed.includes(code)) return null;
  const h = HOLIDAYS.find((x) => x.code === code)!;
  return h.countries && !(country && h.countries.includes(country)) ? null : h;
}
