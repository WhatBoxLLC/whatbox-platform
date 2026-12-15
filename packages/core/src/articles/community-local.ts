// Community pages: the "not only dating" side of AfterH, HFriends and DateALittle (Jeff, Dec 15 2026).
//
// Groups and group events mean people who aren't dating (partnered, married, or just not looking) can belong too.
// Jeff's worry: a site that mixes singles and non-singles can read like a hook-up site. So the rules here are:
// - One intent per page. Dating pages stay singles-first; community pages ("herpes support groups in Dallas") are
//   separate URLs. Each links to the other in one short section, below the fold.
// - Non-singles are welcomed by the shared experience, never by relationship status: no "married", "partnered",
//   "couples", "attached", "no strings", "discreet" or "hook up" on these pages (a test enforces it).
// - The wall is always named: "Hide my profile from Dating" takes someone out of Browse and Discover entirely.
// - Only real things: live groups by name, events planned and run by members, addresses only to people who RSVP.
//   Where there is no group yet, the page says so and invites an organizer.
// No member counts, photos or profiles on any of these pages.
import type { PageDraft } from '../content';
import type { Site } from '../types';
import { US_METROS, US_STATES, type UsMetro, type UsState } from './us-places';
import { cilDirectory, LPA_URL, lpaDistrictOf, METRO_ACCESS } from './access-places';

type Draft = PageDraft;

const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const pick = <T,>(xs: T[], i: number) => xs[i % xs.length];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const an = (word: string) => (/^[AEIOU]/i.test(word) ? 'an' : 'a');
const fit = (title: string, short: string) => (title.length <= 70 ? title : short);
const stateByName = new Map(US_STATES.map((s) => [s.name, s]));
const metrosIn = (state: string) => US_METROS.filter((m) => m.state === state);
const GET_TESTED = 'https://gettested.cdc.gov';

/** Groups live on a site today, by US_METROS slug. Edit when a group launches; its city page then features it. */
export const LIVE_GROUPS: Record<string, Record<string, { name: string; slug: string }>> = {
  afterh: {
    dallas: { name: 'DFW Friends', slug: 'dfw-friends' },
    houston: { name: 'Houston Friends', slug: 'houston-friends' },
    austin: { name: 'Austin Friends', slug: 'austin-friends' },
    'san-antonio': { name: 'San Antonio Friends', slug: 'san-antonio-friends' },
  },
  hfriends: {},
  datealittle: {},
};

/** Words that make a mixed community read like a hook-up site. Never on a community page or community section. */
export const HOOKUP_WORDS = /\b(married|partnered|couples?|attached|no strings|nsa|discreet encounters?|hook ?ups?|casual fun|open-minded)\b/i;

const HIDE = 'Hide my profile from Dating';

interface CommunitySite {
  slug: (place: string) => string;
  hub: string;
  datingSlug: (place: string) => string;
  datingHub: string;
  /** "herpes dating" */
  datingLabel: string;
  /** "herpes support groups", "disability social groups", "little people meetups" */
  topic: string;
  topicTitle: string;
  /** who the community is, for "anyone ___ can ask to join" */
  who: string;
  intros: ((place: string, n: string) => string)[];
  extra: (mt: UsMetro, abbr: string, n: string) => string[];
  faq: (mt: UsMetro, n: string, group?: { name: string; slug: string }) => string[];
  hubFaq: (n: string) => string[];
}

const SITES: Record<string, CommunitySite> = {
  afterh: {
    slug: (p) => `herpes-support-groups-${p}`,
    hub: 'herpes-support-groups-near-me',
    datingSlug: (p) => `herpes-dating-${p}`,
    datingHub: 'herpes-dating-near-me',
    datingLabel: 'herpes dating',
    topic: 'herpes support groups', topicTitle: 'Herpes Support Groups',
    who: 'living with herpes',
    intros: [
      (place, n) => `You don't have to figure out herpes on your own. In ${place}, people living with HSV-1 and HSV-2 meet through member-run groups on ${n}, for friendship, support and get-togethers with people who understand.`,
      (place, n) => `Most herpes support in ${place} happens quietly, in private groups that are hard to find. ${n} brings them into one private place: local groups where people living with HSV-1 or HSV-2 can talk, meet up and make friends.`,
      (place, n) => `Finding people who get it changes everything. ${n}'s local groups give people living with herpes in ${place} somewhere to talk openly, make friends and meet in person.`,
    ],
    extra: (mt) => [
      `## Testing and treatment in ${mt.name}`,
      `The CDC's [GetTested](${GET_TESTED}) finder lists free and low-cost testing near your ZIP code in ${mt.area}. There is no cure for herpes yet and no approved vaccine, but daily medicine, timing and condoms make it very manageable. See [Daily suppressive therapy](/suppressive-therapy).`,
    ],
    faq: (mt, n, g) => [
      `Is there a herpes support group in ${mt.name}?\n${g ? `Yes. ${g.name} is a member-run group on ${n} for people living with herpes in ${mt.area}.` : `Not on ${n} yet, though private groups exist. See [how to find herpes support groups](/finding-herpes-support-groups), or start one with us.`}`,
      `Do I have to be single to join?\nNo. Everyone living with herpes is welcome in the groups, whether they're dating or not. Turn on "${HIDE}" and you won't appear in Browse or Discover.`,
      `Will people know I'm in a group?\nNo. Nobody outside the group can see who is in it, and group pages never show members to search engines.`,
      `Is there a cure for herpes?\nNo. There is no cure and no approved vaccine yet. Treatment controls outbreaks and lowers the risk to partners. See [Is there a cure for herpes?](/is-there-a-cure-for-herpes)`,
    ],
    hubFaq: (n) => [
      `Do I have to be single to join ${n}?\nNo. ${n} is a herpes dating site first, and everyone living with herpes is welcome in its local groups, whether they're dating or not. Turn on "${HIDE}" to stay out of Browse and Discover.`,
      `Who runs the groups?\nLocal organizers, who are members themselves. Each organizer lets new people in, and events are planned and run by group members, not by ${n}.`,
      `Is there a cure for herpes?\nNo. There is no cure and no approved vaccine yet, but treatment works well. See [Is there a cure for herpes?](/is-there-a-cure-for-herpes)`,
    ],
  },
  hfriends: {
    slug: (p) => `disability-social-groups-${p}`,
    hub: 'disability-social-groups-near-me',
    datingSlug: (p) => `disability-dating-${p}`,
    datingHub: 'disability-dating-near-me',
    datingLabel: 'disability dating',
    topic: 'disability social groups', topicTitle: 'Disability Social Groups',
    who: 'with a disability',
    intros: [
      (place, n) => `Friendship matters as much as dating. ${n} groups give disabled people in ${place} a place to talk, plan get-togethers and make friends with people who already understand.`,
      (place, n) => `Looking for disability social groups in ${place}? ${n} groups are run by members, planned around access from the start, and open to people with any disability, whether they're dating or not.`,
      (place, n) => `Making friends as a disabled adult in ${place} can be harder than it should be. ${n} groups make it simpler: people with disabilities, close to home, meeting on their own terms.`,
    ],
    extra: (mt, abbr) => {
      const acc = METRO_ACCESS[mt.slug];
      return [
        `## Getting to meetups in ${mt.name}`,
        acc ? `If you can't use the regular buses and trains, ADA paratransit in the area is run by ${acc.paratransit}. Book early, and tell the organizer if you need a pick-up time that works for you.` : `Every transit system has to offer ADA paratransit for riders who can't use the regular service. Book early, and tell the organizer if you need a pick-up time that works for you.`,
        ...(acc ? [`Step-free places that suit a group get-together:`, acc.spots.map((d) => `- ${cap(d)}`).join('\n')] : []),
        `## More disability community in ${mt.name}`,
        ...(abbr ? [`Centers for Independent Living are run by and for disabled people, and many host peer groups and social events. Find yours in [ILRU's directory](${cilDirectory(abbr)}).`] : []),
      ];
    },
    faq: (mt, n, g) => [
      `Are there disability social groups in ${mt.name}?\n${g ? `Yes. ${g.name} is a member-run group on ${n} in ${mt.area}.` : `Not on ${n} yet. Groups start when a member offers to organize one, and your local Center for Independent Living may run peer groups in the meantime.`}`,
      `Do I have to be looking for a date?\nNo. Everyone with a disability is welcome in the groups, whether they're dating or not. Turn on "${HIDE}" and you won't appear in Browse or Discover.`,
      `How do you keep out devotees and fetish accounts?\nEvery member verifies before they can browse, organizers approve each person who asks to join a group, and anyone who treats disability as a fetish is removed.`,
    ],
    hubFaq: (n) => [
      `Do I have to be single to join ${n}?\nNo. ${n} is for dating and friendship, and everyone with a disability is welcome in its groups, whether they're dating or not. Turn on "${HIDE}" to stay out of Browse and Discover.`,
      `Are the groups accessible?\nOrganizers plan meetups with access in mind: step-free places, quiet options and pick-up times that work with paratransit. Tell the organizer what you need.`,
      `How do you keep out devotees and fetish accounts?\nEvery member verifies, organizers approve who joins each group, and anyone who treats disability as a fetish is removed.`,
    ],
  },
  datealittle: {
    slug: (p) => `little-people-meetups-${p}`,
    hub: 'little-people-meetups-near-me',
    datingSlug: (p) => `little-people-dating-${p}`,
    datingHub: 'little-people-dating-near-me',
    datingLabel: 'little people dating',
    topic: 'little people meetups', topicTitle: 'Little People Meetups',
    who: 'with dwarfism or short stature',
    intros: [
      (place, n) => `Some of the best friendships start at a meetup. ${n} groups help little people and people with short stature in ${place} stay in touch, plan get-togethers and make friends.`,
      (place, n) => `Looking for little people meetups in ${place}? ${n} groups are run by members and open to people with any form of dwarfism, whether they're dating or not.`,
      (place, n) => `Between conventions and chapter events, it's easy to lose touch. ${n} groups give little people in ${place} a private place to keep talking and plan the next get-together.`,
    ],
    extra: (mt, abbr) => {
      const d = abbr ? lpaDistrictOf(abbr) : undefined;
      return [
        `## Little People of America in ${mt.name}`,
        d ? `${mt.name} is in [Little People of America](${LPA_URL})'s District ${d.district}. LPA's districts and local chapters have run get-togethers for decades, and their events are the heart of the community. Our groups are an extra way to stay in touch between them.` : `[Little People of America](${LPA_URL}) runs district and chapter events across the country, and they are the heart of the community. Our groups are an extra way to stay in touch between them.`,
        `## Good places for a get-together`,
        mt.dates.map((x) => `- ${cap(x)}`).join('\n'),
        `Tables beat high bar stools, and a place someone already knows takes the guesswork out of seating and counters.`,
      ];
    },
    faq: (mt, n, g) => [
      `Are there little people meetups in ${mt.name}?\n${g ? `Yes. ${g.name} is a member-run group on ${n} in ${mt.area}.` : `Not as ${an(n)} ${n} group yet. Little People of America chapter events are the place to start, and any member can offer to organize ${an(n)} ${n} group.`}`,
      `Do I have to be looking for a date?\nNo. Everyone with dwarfism or short stature is welcome in the groups, whether they're dating or not. Turn on "${HIDE}" and you won't appear in Browse or Discover.`,
      `How do you keep out gawkers and fetish accounts?\nEvery member verifies before they can browse, organizers approve each person who asks to join a group, and anyone who treats stature as a novelty or a fetish is removed.`,
    ],
    hubFaq: (n) => [
      `Do I have to be single to join ${n}?\nNo. ${n} is a dating site first, and everyone with dwarfism or short stature is welcome in its groups, whether they're dating or not. Turn on "${HIDE}" to stay out of Browse and Discover.`,
      `How do ${n} groups relate to Little People of America?\nThey don't replace LPA. LPA's districts, chapters and national conference are the heart of the community; our groups help members stay in touch in between.`,
      `How do you keep out gawkers and fetish accounts?\nEvery member verifies, organizers approve who joins each group, and anyone who treats stature as a novelty or a fetish is removed.`,
    ],
  },
};

export const hasCommunityPages = (site: Site) => site.slug in SITES;
export const communityHub = (siteSlug: string) => SITES[siteSlug]?.hub;
export const communitySlug = (siteSlug: string, place: string) => SITES[siteSlug]?.slug(place);

const abbrOf = (mt: UsMetro) => stateByName.get(mt.state)?.abbr ?? (mt.slug === 'washington-dc' ? 'DC' : '');

function groupBlock(c: CommunitySite, mt: UsMetro, n: string, g?: { name: string; slug: string }, i = 0): string[] {
  if (g) {
    const external = mt.group && mt.group.name === g.name ? ` Some members also know it from [its own site](${mt.group.url}).` : '';
    return [
      `## ${g.name}`,
      `[${g.name}](/groups/${g.slug}) is a private group for people ${c.who} in ${mt.area}. Ask to join on the group's page: an organizer reviews every request, so the group stays the people it's meant for.${external}`,
      `Events are planned and run by group members, not by ${n}, and an event's exact address is shared only with people who RSVP. Nobody outside the group can see who is in it.`,
    ];
  }
  return [
    `## Start the first ${n} group in ${mt.name}`,
    pick([
      `There's no ${n} group in ${mt.name} yet. Groups are started by members: if you'd like to organize one, tell us through the help link in the app and we'll set it up with you. You choose who gets in, and you can add moderators to help.`,
      `${mt.name} doesn't have ${an(n)} ${n} group yet, and the first one is usually started by someone who wanted it to exist. Offer to organize through the help link in the app. You approve who joins, post events and can bring in moderators.`,
      `No ${n} group meets in ${mt.name} yet. If you'd like to start one, use the help link in the app. Organizers decide who joins and plan the get-togethers, and ${n} handles the private group page, events and RSVPs.`,
    ], i),
  ];
}

function hideBlock(c: CommunitySite, i: number): string[] {
  return [
    `## Here for friends, not dating?`,
    pick([
      `That's what groups are for. Turn on "${HIDE}" in Settings and you won't appear in Browse or Discover, and Browse is off for you too. Your groups and their events work as usual, and you can switch dating back on any time.`,
      `Then keep it that way. "${HIDE}" in Settings takes you out of Browse and Discover completely, while your groups, events and existing conversations carry on.`,
      `You're welcome here. Turn on "${HIDE}" in Settings: nobody new finds you through Browse or Discover, and you still have your groups and events.`,
    ], i),
  ];
}

function metroPage(site: Site, c: CommunitySite, mt: UsMetro, i: number): Draft {
  const n = site.name;
  const g = LIVE_GROUPS[site.slug]?.[mt.slug];
  const abbr = abbrOf(mt);
  const st = stateByName.get(mt.state);
  const sameState = US_METROS.filter((x) => x.state === mt.state && x.slug !== mt.slug);
  return {
    slug: c.slug(mt.slug), kind: 'page', placement: 'local', category: mt.name,
    title: `${cap(c.topic)} and friends in ${mt.name}`,
    summary: g ? `${g.name} and other ways to meet people ${c.who} in ${mt.area}, whether you're dating or not.` : `Make friends with people ${c.who} in ${mt.area}: local groups, meetups and how to start one.`,
    seoTitle: fit(`${c.topicTitle} & Friends in ${mt.name} | ${n}`, `${c.topicTitle} in ${mt.name} | ${n}`),
    seoDescription: [
      `${cap(c.topic)} in ${mt.name}: meet people ${c.who} in ${join(mt.nearby.slice(0, 2))} and nearby for friendship and get-togethers. Private and verified.`,
      `${cap(c.topic)} in ${mt.name}: meet people ${c.who} in ${mt.nearby[0]} and nearby for friendship and get-togethers. Private and verified.`,
      `${cap(c.topic)} in ${mt.name}: make friends with people ${c.who} near you. Private and verified.`,
    ].find((d) => d.length <= 165)!,
    related: [c.datingSlug(mt.slug), ...sameState.map((x) => c.slug(x.slug)), c.hub],
    body: [
      pick(c.intros, i)(mt.name, n),
      ...groupBlock(c, mt, n, g, i),
      ...hideBlock(c, i + 1),
      ...c.extra(mt, abbr, n),
      `## Single and looking?`,
      `${n} is a dating site first. See [${cap(c.datingLabel)} in ${mt.name}](/${c.datingSlug(mt.slug)}).`,
      ...(sameState.length || st ? [`## Nearby`, [
        ...sameState.map((x) => `- [${cap(c.topic)} in ${x.name}](/${c.slug(x.slug)})`),
        ...(st ? [`- [${cap(c.datingLabel)} in ${st.name}](/${c.datingSlug(st.slug)})`] : []),
        `- [${cap(c.topic)} near me](/${c.hub})`,
      ].join('\n')] : []),
      `## Common questions`,
      ...c.faq(mt, n, g),
    ].join('\n\n'),
  };
}

function hubPage(site: Site, c: CommunitySite): Draft {
  const n = site.name;
  const live = Object.entries(LIVE_GROUPS[site.slug] ?? {});
  const metro = (slug: string) => US_METROS.find((m) => m.slug === slug)!;
  return {
    slug: c.hub, kind: 'page', placement: 'landing', category: `${cap(c.topic)} near me`,
    title: `${cap(c.topic)} near me: friends and local groups`,
    summary: `Meet people ${c.who} near you for friendship and get-togethers. Pick your city for local groups, or start one.`,
    seoTitle: fit(`${c.topicTitle} Near Me: Local Groups & Friends | ${n}`, `${c.topicTitle} Near Me | ${n}`),
    seoDescription: `${cap(c.topic)} near you: private, member-run local groups on ${n} for people ${c.who}, whether they're dating or not.`,
    related: [c.datingHub, ...live.map(([m]) => c.slug(m))],
    body: [
      `${n} is a dating site first, and a community too. Local groups let people ${c.who} make friends, talk openly and meet in person. Each group is private: an organizer lets each new person in, and nobody outside the group can see who is in it.`,
      `## Groups meeting now`,
      live.length
        ? live.map(([m, g]) => `- [${g.name}](/groups/${g.slug}), ${metro(m).area}`).join('\n')
        : `The first ${n} groups are starting now. Want to organize one where you live? Tell us through the help link in the app.`,
      `## Here for friends, not dating?`,
      `Turn on "${HIDE}" in Settings. You won't appear in Browse or Discover, and your groups and events work as usual.`,
      `## Find your city`,
      US_METROS.map((m) => `- [${cap(c.topic)} in ${m.name}](/${c.slug(m.slug)})`).join('\n'),
      `## Looking for a date?`,
      `See [${c.datingLabel} near me](/${c.datingHub}) for singles by state and city.`,
      `## Common questions`,
      ...c.hubFaq(n),
    ].join('\n\n'),
  };
}

/** The 25 city community pages and the hub. Empty for sites without a community plan. */
export function communityPages(site: Site): Draft[] {
  const c = SITES[site.slug];
  if (!c) return [];
  return [hubPage(site, c), ...US_METROS.map((mt, i) => metroPage(site, c, mt, i))];
}

/** The short "Not dating? Come for the local group" section added to a dating page, or '' when none fits. */
function noteFor(site: Site, c: CommunitySite, p: Draft): string {
  const n = site.name;
  const live = LIVE_GROUPS[site.slug] ?? {};
  const metro = US_METROS.find((m) => c.datingSlug(m.slug) === p.slug);
  const state: UsState | undefined = metro ? undefined : US_STATES.find((s) => c.datingSlug(s.slug) === p.slug);
  const head = `## Not dating right now? Come for the community`;
  const hide = `Turn on "${HIDE}" and you won't appear in Browse or Discover, while your groups and their events work as usual.`;
  if (metro) {
    const g = live[metro.slug];
    return [head, `${n} is also a place to make friends with people ${c.who}${g ? `. ${g.name} meets around ${metro.area}, and anyone ${c.who} can ask to join, whether they're dating or not` : `, whether you're dating or not`}. ${hide} [${cap(c.topic)} and friends in ${metro.name}](/${c.slug(metro.slug)})`].join('\n\n');
  }
  if (state) {
    const metros = metrosIn(state.name);
    const groups = metros.map((m) => live[m.slug]).filter(Boolean);
    const where = metros.length ? `See ${join(metros.map((m) => `[${c.topic} in ${m.name}](/${c.slug(m.slug)})`))}.` : `See [${c.topic} near me](/${c.hub}).`;
    return [head, `${n} is also a place to make friends with people ${c.who}${groups.length ? `. In ${state.name}, ${join(groups.map((g) => g.name))} ${groups.length > 1 ? 'meet' : 'meets'} in person, and anyone ${c.who} can ask to join, whether they're dating or not` : `, whether you're dating or not`}. ${hide} ${where}`].join('\n\n');
  }
  if (p.slug === c.datingHub) {
    return [head, `${n} also has private local groups for friendship and get-togethers, whether you're dating or not. ${hide} [${cap(c.topic)} near me](/${c.hub})`].join('\n\n');
  }
  return '';
}

const insertBefore = (body: string, heading: string, block: string) => {
  const at = body.indexOf(`\n\n${heading}`);
  return at < 0 ? `${body}\n\n${block}` : `${body.slice(0, at)}\n\n${block}${body.slice(at)}`;
};

/**
 * Adds the community angle to a site's existing pages: a short section on each dating page (below the fold, before
 * Common questions), a section on the home page and a FAQ answer. Returns the pages unchanged for other sites.
 * The un-touched versions count as "earlier starter wording", so unedited live pages pick this up on deploy.
 */
export function withCommunity<T extends Draft>(site: Site, pages: T[]): T[] {
  const c = SITES[site.slug];
  if (!c) return pages;
  const n = site.name;
  return pages.map((p) => {
    if (p.slug === 'home') {
      const block = [
        `## More than dating`,
        `${n} is a dating site first, and a community too. Private local groups let people ${c.who} make friends and meet in person, whether they're dating or not. Not dating right now? Turn on "${HIDE}" and you won't appear in Browse or Discover. See [${c.topic} near me](/${c.hub}).`,
      ].join('\n\n');
      // AfterH's Dec 12 section says "single, partnered or married": replaced so relationship status never sits next to dating.
      const body = p.body.replace(/## Here for friends, not dating\?\n\n[^\n]*(\n|$)/, '').replace(/\n{3,}/g, '\n\n');
      const anchor = site.slug === 'afterh' ? '## Private by design' : site.slug === 'hfriends' ? '## Built for everyone' : '## Why people love it here';
      return { ...p, body: insertBefore(body, anchor, block) };
    }
    if (p.slug === 'faq') {
      const qa = `Can I join just to make friends?\nYes. Everyone ${c.who} is welcome in the local groups, whether they're dating or not. Turn on "${HIDE}" in Settings: you won't appear in Browse or Discover, and your groups and their events work as usual. See [${c.topic} near me](/${c.hub}).`;
      const body = p.body.replace(/Can I join just to make friends\?\n[^\n]*(\n\n|$)/, '').trimEnd();
      const parts = body.split('\n\n');
      parts.splice(Math.min(1, parts.length), 0, qa);
      return { ...p, body: parts.join('\n\n') };
    }
    const note = p.placement === 'local' || p.slug === c.datingHub ? noteFor(site, c, p) : '';
    return note ? { ...p, body: insertBefore(p.body, '## Common questions', note) } : p;
  });
}
