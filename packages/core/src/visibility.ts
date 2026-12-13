import type { Member, Site } from './types';

// ---------- Hide my profile from Dating / from Groups ----------
// Jeff, Dec 12 2026: AfterH should work as a social place too. Someone married or "not looking" can stay off
// the dating side and still use the regional groups, or the other way round. Both switches are off by default.
//
// Hidden from Dating: not in Browse or Discover, and they can only message, like or ask for private photos
//   from people they've already had a conversation with. Browse and Discover are off for them too, so nobody
//   lurks on the dating side unseen. Existing conversations keep working both ways.
// Hidden from Groups: no group pages, chat, announcements or group events until they turn it back off. Their
//   memberships are kept. Group organizers and moderators (and the site owner and WhatBox above them) still
//   see them in the member list, marked "Hidden from groups"; other group members don't.

/** Sites that turned the two switches on later, by slug (Jeff, Dec 12 2026). */
export const HIDE_OPTION_SITES = ['afterh'];
const HIDE_OPTIONS_MARK = 'hide-options-v1';

/** Once per site: turns the switches on. Marked as done, so an admin who later turns them off keeps that. */
export function upgradeHideOptions(site: Site): boolean {
  if (!HIDE_OPTION_SITES.includes(site.slug) || site.upgrades?.includes(HIDE_OPTIONS_MARK)) return false;
  site.settings = { ...site.settings, hideOptions: true };
  site.upgrades = [...(site.upgrades ?? []), HIDE_OPTIONS_MARK];
  return true;
}

export const hideOptionsOn = (site: Site): boolean => !!site.settings.hideOptions;

/** The member chose to stay off the dating side (only counts while the site offers the switch). */
export const hiddenFromDating = (site: Site, m: Pick<Member, 'hideFromDating'>): boolean => hideOptionsOn(site) && !!m.hideFromDating;

/** The member chose to stay out of groups (only counts while the site offers the switch and has groups on). */
export const hiddenFromGroups = (site: Site, m: Pick<Member, 'hideFromGroups'>): boolean =>
  hideOptionsOn(site) && !!site.settings.groups?.enabled && !!m.hideFromGroups;

export const DATING_HIDDEN_MESSAGE = 'Your profile is hidden from Dating. Turn Dating back on in Me → Settings to browse and meet new people.';
export const DATING_HIDDEN_CONTACT = 'Your profile is hidden from Dating, so you can only reach people you’ve already had a conversation with. Turn Dating back on in Me → Settings to reach out to someone new.';
export const GROUPS_HIDDEN_MESSAGE = 'Your profile is hidden from Groups. Turn Groups back on in Me → Settings to use them again.';
