// "Here for": what a member is on the site for (long-term, friendship, a gaming partner...). Each site has its own
// list, and members can pick more than one. Site admins can change the list in Owner Admin > Fields. It is a Browse
// filter: a member matches when any of their picks is one of the ones chosen.
//
// The key stays relationship_goal, and the older sites' wordings (Long-term, Dating, Friendship, Not sure yet) are kept
// exactly, so answers members brought over from the old sites still show and still match the filter.
import type { ProfileFieldDef, Site } from './types';

export const GOAL_KEY = 'relationship_goal';
export const GOAL_LABEL = 'Here for';

const ROMANTIC = ['Long-term', 'Marriage', 'Life partner', 'Dating', 'Casual dating'];

/** The suggested list for each of WhatBox's sites. Any other site starts from DEFAULT_GOALS. */
export const SITE_GOALS: Record<string, string[]> = {
  afterh: [...ROMANTIC, 'Friendship', 'Not sure yet'],
  hfriends: [...ROMANTIC, 'Friendship', 'Not sure yet'],
  datealittle: [...ROMANTIC, 'Friendship', 'Not sure yet'],
  player2dating: [...ROMANTIC, 'Gaming partner', 'Friendship', 'Not sure yet'],
  swingandscore: [
    'Meeting other couples', 'A unicorn (single woman to join us)', 'A single man to join us', 'Joining a couple',
    'Soft swap', 'Full swap', 'Friends with benefits', 'Parties, clubs and meet-and-greets', 'Just exploring',
  ],
};
export const DEFAULT_GOALS = [...ROMANTIC, 'Friendship', 'Not sure yet'];

export const goalOptions = (slug: string): string[] => [...(SITE_GOALS[slug] ?? DEFAULT_GOALS)];

export function goalField(slug: string, order: number): ProfileFieldDef {
  return { key: GOAL_KEY, label: GOAL_LABEL, type: 'multiselect', options: goalOptions(slug), filterable: true, showOnProfile: true, section: 'details', order };
}

// ---------------- Marital status ----------------
// Mainstream sites only: on SwingAndScore a couple profile already says it.
export const MARITAL_KEY = 'marital_status';
export const MARITAL_OPTIONS = ['Single', 'Divorced', 'Separated', 'Widowed', 'Married'];
export const MARITAL_SITES = ['afterh', 'hfriends', 'datealittle', 'player2dating'];

export function maritalField(order: number): ProfileFieldDef {
  return { key: MARITAL_KEY, label: 'Marital status', type: 'select', options: [...MARITAL_OPTIONS], filterable: true, showOnProfile: true, section: 'details', order };
}

/** Adds Marital status once, right after "Here for", on the mainstream sites. An admin who deletes it later keeps it deleted. */
export function upgradeMaritalField(site: Site): boolean {
  const MARK = 'marital-v1';
  if (site.upgrades?.includes(MARK) || !MARITAL_SITES.includes(site.slug)) return false;
  if (!site.fields.some((f) => f.key === MARITAL_KEY)) {
    const goal = site.fields.find((f) => f.key === GOAL_KEY);
    const at = goal ? goal.order + 0.25 : Math.max(0, ...site.fields.map((f) => f.order)) + 1;
    site.fields.push(maritalField(at));
  }
  site.upgrades = [...(site.upgrades ?? []), MARK];
  return true;
}

const UPGRADE = 'goals-v1';

/**
 * Brings a site's goal question up to "Here for" once: it becomes multi-select, gets the site's suggested options
 * (keeping any an admin added), and SwingAndScore, which had no goal question, gets one. Marked as done on the site,
 * so later admin edits (renaming it, removing options, deleting the field) are never undone. Safe to re-run.
 */
export function upgradeGoalField(site: Site): boolean {
  if (site.upgrades?.includes(UPGRADE)) return false;
  const known = SITE_GOALS[site.slug];
  const i = site.fields.findIndex((f) => f.key === GOAL_KEY);
  if (i >= 0) {
    const cur = site.fields[i];
    const want = known ?? cur.options ?? [];
    site.fields[i] = {
      ...cur,
      type: 'multiselect',
      label: cur.label === 'Relationship goal' ? GOAL_LABEL : cur.label,
      options: [...want, ...(cur.options ?? []).filter((o) => !want.includes(o))],
    };
  } else if (known) {
    const first = Math.min(...site.fields.map((f) => f.order), 1);
    site.fields.push(goalField(site.slug, first - 0.5));
  }
  site.upgrades = [...(site.upgrades ?? []), UPGRADE];
  return true;
}
