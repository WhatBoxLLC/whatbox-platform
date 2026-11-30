// AfterH local search pages: one per US state and one per big metro area, plus a hub at /herpes-dating-near-me.
// Each page is built from real local facts (cities, neighbouring states, well-known first-date spots, known local
// groups), so it is genuinely about that place. Owners can edit any page in Owner Admin, for example to add a local
// group, or tick "Hide from search engines" on one that is too thin. No member counts and no member profiles, ever.
import type { PageDraft } from '../content';
import type { Site } from '../types';
import { US_METROS, US_STATES, type UsMetro, type UsState } from './us-places';

export const localSlug = (place: string) => `herpes-dating-${place}`;
const GET_TESTED = 'https://gettested.cdc.gov';

const stateBySlug = new Map(US_STATES.map((s) => [s.slug, s]));
const stateByName = new Map(US_STATES.map((s) => [s.name, s]));
const metrosIn = (state: string) => US_METROS.filter((m) => m.state === state);
const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const pick = <T,>(xs: T[], i: number) => xs[i % xs.length];

/** A city name, linked to its metro page when we have one. */
function cityLink(city: string, state: string) {
  const metro = US_METROS.find((m) => m.state === state && m.name.startsWith(city));
  return metro ? `[${city}](/${localSlug(metro.slug)})` : city;
}

const intros = [
  (place: string, n: string) => `Living with herpes in ${place} does not mean dating alone. ${n} is a private herpes dating site where HSV-1 and HSV-2 singles across ${place} can meet without the disclosure worry.`,
  (place: string, n: string) => `Looking for herpes singles in ${place}? On ${n}, everyone already lives with HSV-1 or HSV-2, so the hardest conversation is over before the first message.`,
  (place: string, n: string) => `${n} helps people with herpes in ${place} meet, date and make friends privately. Everyone here understands, so you can talk about everything else.`,
];

function statePage(st: UsState, i: number, n: string): PageDraft {
  const metros = metrosIn(st.name);
  const neighbors = st.neighbors.map((x) => stateByName.get(x)).filter((x): x is UsState => !!x);
  const groups = metros.filter((m) => m.group);
  return {
    slug: localSlug(st.slug), kind: 'page', placement: 'local', category: st.name,
    title: `Herpes dating in ${st.name}`,
    summary: `Meet HSV-1 and HSV-2 singles in ${join(st.cities.slice(0, 3))} and across ${st.name}, privately.`,
    seoTitle: `Herpes Dating in ${st.name}: Meet HSV Singles | ${n}`,
    seoDescription: `Herpes dating in ${st.name}: meet HSV-1 and HSV-2 singles in ${join(st.cities.slice(0, 3))} and nearby. Free to join, private profiles, verified members.`,
    related: [...metros.map((m) => localSlug(m.slug)), ...neighbors.slice(0, 3).map((x) => localSlug(x.slug))],
    body: [
      pick(intros, i)(st.name, n),
      `## Meet herpes singles across ${st.name}`,
      `Set your city or postal code and browse members by distance, from ${join(st.cities.map((c) => cityLink(c, st.name)))} to smaller towns. We never ask for or show a street address, and profiles are only visible to verified members who are signed in.`,
      ...(metros.length ? [`Local pages: ${join(metros.map((m) => `[herpes dating in ${m.name}](/${localSlug(m.slug)})`))}.`] : []),
      `## Local groups and events`,
      groups.length
        ? `${join(groups.map((m) => `[${m.group!.name}](${m.group!.url})`))} ${groups.length > 1 ? 'are' : 'is a'} social group${groups.length > 1 ? 's' : ''} for people with herpes in ${st.name}. Many other local groups stay private, so ask on ${n} or read [how to find herpes support groups](/finding-herpes-support-groups).`
        : `Most herpes social groups in ${st.name} are private and invite-only. Members on ${n} often know them, and our guide to [finding herpes support groups](/finding-herpes-support-groups) explains how people find them. Run a group in ${st.name}? Contact us and we will list it here.`,
      `Members can also post meetups on ${n}. Exact addresses are only shared with people who RSVP.`,
      `## First-date ideas in ${st.name}`,
      st.dates.map((d) => `- ${d[0].toUpperCase()}${d.slice(1)}`).join('\n'),
      `Meet somewhere public the first few times, and tell a friend where you will be. See our [safety tips](/safety-tips).`,
      `## Getting tested or treated in ${st.name}`,
      `The CDC's [GetTested](${GET_TESTED}) finder lists free and low-cost testing near any ${st.name} ZIP code, including county health departments and sexual health clinics. There is no cure for herpes yet, but treatment works well: see [Daily suppressive therapy](/suppressive-therapy) and [Herpes testing explained](/herpes-testing).`,
      ...(neighbors.length ? [`## Nearby states`, neighbors.map((x) => `- [Herpes dating in ${x.name}](/${localSlug(x.slug)})`).join('\n')] : []),
      `## Common questions`,
      `Is there a herpes dating site in ${st.name}?\nYes. ${n} is free to join and lets you meet HSV-1 and HSV-2 singles anywhere in ${st.name}, with private profiles and verified members.`,
      `Are there herpes support groups in ${st.name}?\nYes, though most are private. See [how to find them](/finding-herpes-support-groups), or ask members near you on ${n}.`,
      `Where can I get tested for herpes in ${st.name}?\nUse the CDC's [GetTested](${GET_TESTED}) finder, or ask your doctor. A swab of a fresh sore is the most reliable test.`,
    ].join('\n\n'),
  };
}

function metroPage(mt: UsMetro, i: number, n: string): PageDraft {
  const st = stateByName.get(mt.state);
  const sameState = US_METROS.filter((x) => x.state === mt.state && x.slug !== mt.slug);
  const dc = mt.slug === 'washington-dc' ? ['maryland', 'virginia'].map((x) => stateBySlug.get(x)!) : [];
  return {
    slug: localSlug(mt.slug), kind: 'page', placement: 'local', category: mt.name,
    title: `Herpes dating in ${mt.name}`,
    summary: `Meet herpes singles in ${mt.area}: ${join(mt.nearby.slice(0, 3))} and beyond, privately.`,
    seoTitle: `Herpes Dating ${mt.name}: Meet HSV Singles | ${n}`,
    seoDescription: `Herpes dating in ${mt.name}: meet HSV-1 and HSV-2 singles in ${join(mt.nearby.slice(0, 3))} and across ${mt.area}. Free, private and verified.`,
    related: [...(st ? [localSlug(st.slug)] : []), ...dc.map((x) => localSlug(x.slug)), ...sameState.map((x) => localSlug(x.slug))],
    body: [
      pick(intros, i + 1)(mt.name, n),
      `## Herpes singles in ${mt.area}`,
      `Browse members by distance across ${mt.area}, including ${join(mt.nearby)}. Widen your distance to include the whole region, or keep it close to home. Profiles are only visible to verified, signed-in members and never appear in search engines.`,
      `## Local groups and events`,
      mt.group
        ? `[${mt.group.name}](${mt.group.url}) is a social group for people with herpes in ${mt.area}, with regular get-togethers. It is a great way to meet people in person, and many members are also on ${n}.`
        : `${mt.name} has private herpes social groups, but they are hard to find because members keep them quiet. Our guide to [finding herpes support groups](/finding-herpes-support-groups) explains how people find them, and members near you on ${n} may already belong to one. Run a group in ${mt.name}? Contact us and we will list it here.`,
      `Members can post meetups on ${n}, and exact addresses are only shared with people who RSVP.`,
      `## First-date ideas in ${mt.name}`,
      mt.dates.map((d) => `- ${d[0].toUpperCase()}${d.slice(1)}`).join('\n'),
      `A short, public first date with an easy way home is best. More in our [safety tips](/safety-tips).`,
      `## Testing and treatment in ${mt.name}`,
      `Use the CDC's [GetTested](${GET_TESTED}) finder to find free or low-cost testing near your ZIP code in ${mt.area}. There is no cure for herpes yet, but daily medicine, timing and condoms make it very manageable. See [How to lower the risk of passing on herpes](/reducing-herpes-transmission).`,
      ...(st || dc.length || sameState.length ? [`## Nearby`, [
        ...(st ? [`- [Herpes dating in ${st.name}](/${localSlug(st.slug)})`] : []),
        ...dc.map((x) => `- [Herpes dating in ${x.name}](/${localSlug(x.slug)})`),
        ...sameState.map((x) => `- [Herpes dating in ${x.name}](/${localSlug(x.slug)})`),
      ].join('\n')] : []),
      `## Common questions`,
      `How do I meet herpes singles in ${mt.name}?\nJoin ${n} for free, set your location and browse members by distance. Local groups and member meetups are another great way in.`,
      `Is ${n} private?\nYes. Profiles never appear in search engines and are only visible to verified, signed-in members. You decide who sees your private photos.`,
      `Is there a cure for herpes?\nNo. There is no cure and no approved vaccine yet. Treatment controls outbreaks and lowers the risk to partners. See [Is there a cure for herpes?](/is-there-a-cure-for-herpes)`,
    ].join('\n\n'),
  };
}

function hub(n: string): PageDraft {
  return {
    slug: 'herpes-dating-near-me', kind: 'page', placement: 'landing', category: 'Herpes dating near me',
    title: 'Herpes dating near me: find HSV singles in your state or city',
    summary: `Find herpes singles near you. Pick your state or city to see local groups, date ideas and how ${n} works where you live.`,
    seoTitle: `Herpes Dating Near Me: HSV Singles by State and City | ${n}`,
    seoDescription: `Herpes dating near you: find HSV-1 and HSV-2 singles in your state or city, local herpes groups and first-date ideas. Free to join on ${n}.`,
    related: ['herpes-singles', 'herpes-dating', 'finding-herpes-support-groups'],
    body: [
      `${n} members set a city or postal code and browse by distance, so you can meet herpes singles near you wherever you live. Pick your area below for local groups, first-date ideas and testing information.`,
      `## Cities`,
      US_METROS.map((m) => `- [Herpes dating in ${m.name}](/${localSlug(m.slug)})`).join('\n'),
      `## States`,
      US_STATES.map((st) => `- [Herpes dating in ${st.name}](/${localSlug(st.slug)})`).join('\n'),
      `## Outside the US`,
      `${n} welcomes members worldwide. Set your country and city when you join, and browse by distance from there.`,
      `## Common questions`,
      `How does ${n} find herpes singles near me?\nYou set a city or postal code (never a street address), and Browse shows members by distance.`,
      `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
      `Is there a cure for herpes?\nNo. There is no cure and no approved vaccine yet, but treatment works well. See [Is there a cure for herpes?](/is-there-a-cure-for-herpes)`,
    ].join('\n\n'),
  };
}

export function afterhLocalPages(site: Site): PageDraft[] {
  const n = site.name;
  return [hub(n), ...US_METROS.map((mt, i) => metroPage(mt, i, n)), ...US_STATES.map((st, i) => statePage(st, i, n))];
}
