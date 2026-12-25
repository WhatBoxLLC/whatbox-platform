// Holiday looks for signed-in members: a greeting on Discover plus something falling down the page (snow and
// Santa at Christmas) the first time they open it that day. Only inside the member app, never on public pages.
// The member's own device decides what day it is, so each member sees it on their local date.
// Jeff's tone (Dec 2026): nothing religious or political. Easter is a chocolate bunny and eggs. US members get
// July 4, Memorial Day and Veterans Day in a big but honorable way. For Europe he named England, Ireland, Scotland,
// Germany, France and Spain; saints' days and politically loaded national days are left out there.
import type { Site } from './types';

export type HolidayCode = 'christmas' | 'hogmanay' | 'new_year' | 'burns_night' | 'pancake_day' | 'fete_musique' | 'bastille_day' | 'la_tomatina' | 'oktoberfest' | 'bonfire_night' | 'valentines' | 'st_patricks' | 'easter' | 'memorial_day' | 'canada_day' | 'july_4' | 'thanksgiving_ca' | 'halloween' | 'veterans_day' | 'thanksgiving';

export interface Holiday {
  code: HolidayCode;
  label: string;
  /** The dates, in words, for the admin. */
  when: string;
  title: string;
  text: string;
  /** Said before the site's name. Unset: "From all of us at". */
  signOff?: string;
  /** Only members who live in these places see it: a country (GB), or one part of it (GB-SCT). Unset: worldwide. */
  countries?: string[];
}

const EUROPE = ['GB', 'IE', 'DE', 'FR', 'ES'];

export const HOLIDAYS: Holiday[] = [
  { code: 'christmas', label: 'Christmas', when: 'Dec 11 to 25, worldwide', title: 'Happy Holidays!', text: 'Wishing you a warm and merry season.' },
  // Before New Year's, so Scotland gets its own greeting (and New Year's if a site turns this one off).
  { code: 'hogmanay', label: 'Hogmanay', when: 'Dec 31 and Jan 1, Scotland only', title: 'Happy Hogmanay!', text: 'Here’s to auld friends and new ones.', countries: ['GB-SCT'] },
  { code: 'new_year', label: "New Year's", when: 'Dec 31 and Jan 1, worldwide', title: 'Happy New Year!', text: 'Here’s to new people and good company.' },
  { code: 'burns_night', label: 'Burns Night', when: 'Jan 25, Scotland only', title: 'Happy Burns Night!', text: 'A good night for poetry, tartan and company.', countries: ['GB-SCT'] },
  { code: 'valentines', label: "Valentine's Day", when: 'Feb 14, US, Canada, UK, Ireland, Germany, France and Spain', title: 'Happy Valentine’s Day!', text: 'A lovely day to say hello to someone new.', countries: ['US', 'CA', ...EUROPE] },
  { code: 'pancake_day', label: 'Pancake Day', when: '47 days before Easter, UK and Ireland', title: 'Happy Pancake Day!', text: 'Flip one, stack them high, and don’t hold back on the lemon and sugar.', countries: ['GB', 'IE'] },
  { code: 'st_patricks', label: "St. Patrick's Day", when: 'Mar 17, US, Canada and Ireland', title: 'Happy St. Patrick’s Day!', text: 'Wear green, dance a little, and may the luck find you.', countries: ['US', 'CA', 'IE'] },
  { code: 'easter', label: 'Easter', when: 'Easter Sunday, US, Canada, UK, Ireland, Germany, France and Spain', title: 'Hoppy Easter!', text: 'Chocolate bunnies count as breakfast today.', countries: ['US', 'CA', ...EUROPE] },
  { code: 'memorial_day', label: 'Memorial Day', when: 'Last Monday of May, US only', title: 'Memorial Day', text: 'Today we remember and honor the men and women who gave their lives for our country.', signOff: 'With gratitude,', countries: ['US'] },
  { code: 'fete_musique', label: 'Fête de la musique', when: 'Jun 21, France only', title: 'Bonne Fête de la musique !', text: 'Music in every street tonight. Who will you dance with?', countries: ['FR'] },
  { code: 'canada_day', label: 'Canada Day', when: 'Jul 1, Canada only', title: 'Happy Canada Day!', text: 'Enjoy the day, wherever you’re celebrating.', countries: ['CA'] },
  { code: 'july_4', label: 'Fourth of July', when: 'Jul 4, US only', title: 'Happy Fourth of July!', text: 'Happy birthday, America. Here’s to the land of the free and the home of the brave.', countries: ['US'] },
  { code: 'bastille_day', label: 'July 14 (Bastille Day)', when: 'Jul 14, France only', title: 'Joyeux 14 juillet !', text: 'Enjoy the fireworks and the dancing.', countries: ['FR'] },
  { code: 'la_tomatina', label: 'La Tomatina', when: 'Last Wednesday of August, Spain only', title: '¡Feliz Tomatina!', text: 'Wear something you don’t mind getting messy.', countries: ['ES'] },
  { code: 'oktoberfest', label: 'Oktoberfest', when: 'Opening Saturday in September, Germany only', title: 'O’zapft is!', text: 'Oktoberfest is open. Grab a pretzel and say Prost to someone new.', countries: ['DE'] },
  { code: 'thanksgiving_ca', label: 'Canadian Thanksgiving', when: 'Second Monday of October, Canada only', title: 'Happy Thanksgiving!', text: 'We’re thankful you’re here.', countries: ['CA'] },
  { code: 'halloween', label: 'Halloween', when: 'Oct 31, US, Canada, UK, Ireland, Germany, France and Spain', title: 'Happy Halloween!', text: 'More treats than tricks, we hope.', countries: ['US', 'CA', ...EUROPE] },
  { code: 'bonfire_night', label: 'Bonfire Night', when: 'Nov 5, England, Scotland and Wales', title: 'Happy Bonfire Night!', text: 'Wrap up warm and enjoy the fireworks.', countries: ['GB-ENG', 'GB-SCT', 'GB-WLS'] },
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

/** In Ireland the leprechaun is a tourist cliché, so members there get the pint too. */
export const leprechaunFor = (site: { leprechaun?: boolean }, country?: string): boolean => !!site.leprechaun && country !== 'IE';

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

/** Whether a member's place is one of a holiday's countries, or the part of the UK it names. */
function livesIn(places: string[], country?: string, region?: string): boolean {
  if (!country) return false;
  // Our place list calls the parts of the UK ENG, SCT, WLS and NIR; a few places are typed out in full.
  const part = ({ ENGLAND: 'ENG', SCOTLAND: 'SCT', WALES: 'WLS' } as Record<string, string>)[region?.toUpperCase() ?? ''] ?? region;
  return places.includes(country) || places.includes(`${country}-${part}`);
}

/** The holiday showing on this date (the date's own local day) where the member lives, if the site celebrates it.
 *  A season (Christmas) runs two weeks ahead through the day, the rest show only on their day, plus New Year's Eve
 *  (Jeff, Dec 25 2026). */
export function holidayOn(date: Date, allowed: HolidayCode[], country?: string, region?: string): Holiday | null {
  const year = date.getFullYear(), md = (date.getMonth() + 1) * 100 + date.getDate();
  const mmdd = (d: Date) => (d.getMonth() + 1) * 100 + d.getDate();
  /** The first of a weekday (0 = Sunday) on or after a day of the month. */
  const from = (weekday: number, month: number, day: number) => day + ((weekday - new Date(year, month - 1, day).getDay() + 7) % 7) + month * 100;
  const easter = easterSunday(year);
  const newYear = md === 1231 || md === 101;
  const today: Record<HolidayCode, boolean> = {
    christmas: md >= 1211 && md <= 1225,
    hogmanay: newYear,
    new_year: newYear,
    burns_night: md === 125,
    valentines: md === 214,
    pancake_day: md === mmdd(new Date(year, Math.floor(easter / 100) - 1, (easter % 100) - 47)),
    st_patricks: md === 317,
    easter: md === easter,
    memorial_day: md === from(1, 5, 25),
    fete_musique: md === 621,
    canada_day: md === 701,
    july_4: md === 704,
    bastille_day: md === 714,
    la_tomatina: md === from(3, 8, 25),
    oktoberfest: md === from(6, 9, 16), // the Saturday after September 15
    thanksgiving_ca: md === from(1, 10, 8),
    halloween: md === 1031,
    bonfire_night: md === 1105,
    veterans_day: md === 1111,
    thanksgiving: md === from(4, 11, 22),
  };
  return HOLIDAYS.find((h) => today[h.code] && allowed.includes(h.code) && (!h.countries || livesIn(h.countries, country, region))) ?? null;
}
