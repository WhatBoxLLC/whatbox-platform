// DateALittle search pages: one page per search intent ("little people dating", "dwarf dating", "short stature
// dating"...), one per US state and big metro area, and a hub at /little-people-dating-near-me.
// Each local page is built from real local facts (cities, the state's Little People of America district and the
// states it shares, well-known public first-date spots), so it is genuinely about that place.
// Respectful language: little people, people with dwarfism, short stature. Average-height people are welcome when
// they come to meet someone; novelty, fetish and "third" framing never appears. No member counts or profiles, ever.
import type { PageDraft } from '../content';
import type { Site } from '../types';
import { US_METROS, US_STATES, type UsMetro, type UsState } from './us-places';
import { LPA_URL, lpaDistrictOf } from './access-places';

export const datealittleLocalSlug = (place: string) => `little-people-dating-${place}`;
const ls = datealittleLocalSlug;

const stateByName = new Map(US_STATES.map((s) => [s.name, s]));
const stateBySlug = new Map(US_STATES.map((s) => [s.slug, s]));
const metrosIn = (state: string) => US_METROS.filter((m) => m.state === state);
const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const pick = <T,>(xs: T[], i: number) => xs[i % xs.length];
/** Search titles over 70 characters get cut off in results, so long place names use the shorter form. */
const fit = (title: string, short: string) => (title.length <= 70 ? title : short);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const NAME_BY_ABBR = new Map([...US_STATES.map((s) => [s.abbr, s.name] as const), ['DC', 'Washington, DC'] as const]);

function cityLink(city: string, state: string) {
  const metro = US_METROS.find((m) => m.state === state && m.name.startsWith(city));
  return metro ? `[${city}](/${ls(metro.slug)})` : city;
}

/** "Texas is in Little People of America's District 8, which covers Louisiana and Texas (except El Paso...)." */
function lpaLine(abbr: string, place: string) {
  const d = lpaDistrictOf(abbr);
  if (!d) return '';
  const covers = join(d.states.map((x) => NAME_BY_ABBR.get(x) ?? x));
  const elPaso = abbr === 'TX' ? ' (El Paso is part of District 10)' : '';
  return `${place} is in [Little People of America](${LPA_URL})'s District ${d.district}, which covers ${covers}${elPaso}. Districts and local chapters hold get-togethers through the year, and the national conference each summer is where many members meet friends and partners.`;
}

const intros = [
  (place: string, n: string) => `${n} is a friendly dating community for little people in ${place}, people with dwarfism and short stature, and the average-height people who want to meet them with respect.`,
  (place: string, n: string) => `Looking for little people dating in ${place}? On ${n}, people with achondroplasia and every other form of dwarfism meet, date and make friends, without the stares and strange questions.`,
  (place: string, n: string) => `Dating as a little person in ${place} is easier when everyone you meet already gets it. ${n} helps little people across ${place} find dates, friends and people to meet up with.`,
];

/** Practical first-date notes, rotated so neighbouring pages do not read the same. */
const dateNotes = [
  'Tables beat high bar stools, and a place you already know takes the guesswork out of seating and counters.',
  'Pick somewhere you can walk at your own pace, with seats along the way and an easy way home.',
  'A daytime date somewhere busy but relaxed keeps the focus on the two of you, not on strangers.',
];

function statePage(st: UsState, i: number, n: string): PageDraft {
  const metros = metrosIn(st.name);
  const neighbors = st.neighbors.map((x) => stateByName.get(x)).filter((x): x is UsState => !!x);
  return {
    slug: ls(st.slug), kind: 'page', placement: 'local', category: st.name,
    title: `Little people dating in ${st.name}`,
    summary: `Meet little people and short stature singles in ${join(st.cities.slice(0, 3))} and across ${st.name}.`,
    seoTitle: `Little People Dating in ${st.name}: Dwarfism Singles | ${n}`,
    seoDescription: `Little people dating in ${st.name}: meet singles with dwarfism and short stature in ${join(st.cities.slice(0, 3))} and nearby. Free and verified.`,
    related: [...metros.map((m) => ls(m.slug)), ...neighbors.slice(0, 3).map((x) => ls(x.slug))],
    body: [
      pick(intros, i)(st.name, n),
      `## Meet little people across ${st.name}`,
      `Set your city or postal code and browse by distance, from ${join(st.cities.map((c) => cityLink(c, st.name)))} to smaller towns. Browse shows little people and people with short stature first, and you can include average-height members with one tick. We never ask for a street address.`,
      ...(metros.length ? [`Local pages: ${join(metros.map((m) => `[little people dating in ${m.name}](/${ls(m.slug)})`))}.`] : []),
      `## Meetups and community in ${st.name}`,
      lpaLine(st.abbr, st.name),
      `Members can also post meetups on ${n}, and exact addresses are only shared with people who RSVP. See [Meeting members at meetups and conventions](/meetups-and-conventions).`,
      `## First-date ideas in ${st.name}`,
      st.dates.map((d) => `- ${cap(d)}`).join('\n'),
      `${pick(dateNotes, i)} More ideas in [First dates for little people](/first-date-ideas-for-little-people).`,
      ...(neighbors.length ? [`## Nearby states`, neighbors.map((x) => `- [Little people dating in ${x.name}](/${ls(x.slug)})`).join('\n')] : []),
      `## Common questions`,
      `Is there a little people dating site in ${st.name}?\nYes. ${n} is free to join and lets you meet little people and short stature singles anywhere in ${st.name}, with verified members.`,
      `Can average-height people join ${n}?\nYes, if they are here to meet someone. Treating stature as a novelty or a fetish gets an account removed.`,
      `Where can I meet little people in ${st.name} in person?\nLittle People of America's District ${lpaDistrictOf(st.abbr)?.district ?? ''} events, local chapter get-togethers and meetups posted by members on ${n}.`,
    ].join('\n\n'),
  };
}

function metroPage(mt: UsMetro, i: number, n: string): PageDraft {
  const st = stateByName.get(mt.state);
  const abbr = st?.abbr ?? (mt.slug === 'washington-dc' ? 'DC' : '');
  const sameState = US_METROS.filter((x) => x.state === mt.state && x.slug !== mt.slug);
  const dc = mt.slug === 'washington-dc' ? ['maryland', 'virginia'].map((x) => stateBySlug.get(x)!) : [];
  return {
    slug: ls(mt.slug), kind: 'page', placement: 'local', category: mt.name,
    title: `Little people dating in ${mt.name}`,
    summary: `Meet little people and short stature singles in ${mt.area}: ${join(mt.nearby.slice(0, 3))} and beyond.`,
    seoTitle: fit(`Little People Dating ${mt.name}: Dwarfism Singles | ${n}`, `Little People Dating ${mt.name} | ${n}`),
    seoDescription: `Little people dating in ${mt.name}: meet singles with dwarfism in ${join(mt.nearby.slice(0, 3))} and across ${mt.area}. Free and verified.`,
    related: [...(st ? [ls(st.slug)] : []), ...dc.map((x) => ls(x.slug)), ...sameState.map((x) => ls(x.slug))],
    body: [
      pick(intros, i + 1)(mt.name, n),
      `## Little people singles in ${mt.area}`,
      `Browse members by distance across ${mt.area}, including ${join(mt.nearby)}. Keep it close to home or widen it to the whole region. Profiles are only visible to verified, signed-in members unless you turn on a public teaser.`,
      `## Meetups and community`,
      ...(abbr ? [lpaLine(abbr, mt.slug === 'washington-dc' ? 'Washington, DC' : mt.name)] : []),
      `Members post meetups on ${n} too, and exact addresses are only shared with people who RSVP. A group meetup is a relaxed way to meet someone from the site for the first time.`,
      `## First-date ideas in ${mt.name}`,
      mt.dates.map((d) => `- ${cap(d)}`).join('\n'),
      `${pick(dateNotes, i + 1)} See [First dates for little people](/first-date-ideas-for-little-people) and our [safety tips](/safety-tips).`,
      ...(st || dc.length || sameState.length ? [`## Nearby`, [
        ...(st ? [`- [Little people dating in ${st.name}](/${ls(st.slug)})`] : []),
        ...dc.map((x) => `- [Little people dating in ${x.name}](/${ls(x.slug)})`),
        ...sameState.map((x) => `- [Little people dating in ${x.name}](/${ls(x.slug)})`),
      ].join('\n')] : []),
      `## Common questions`,
      `How do I meet little people in ${mt.name}?\nJoin ${n} for free, set your location and browse by distance. Local Little People of America events and member meetups are great ways to meet in person.`,
      `Who will I see when I browse?\nLittle people and people with short stature, by default. Tick "Include average-height members" to see everyone.`,
      `How does ${n} keep out fetish accounts?\nEvery member verifies before browsing, our team reviews flagged profiles, and anyone treating stature as a fetish is removed. Read [how to spot them](/spotting-fetish-accounts).`,
    ].join('\n\n'),
  };
}

function hub(n: string): PageDraft {
  return {
    slug: 'little-people-dating-near-me', kind: 'page', placement: 'landing', category: 'Little people dating near me',
    title: 'Little people dating near me: find singles in your state or city',
    summary: `Find little people and short stature singles near you. Pick your state or city for local meetups and date ideas.`,
    seoTitle: `Little People Dating Near Me: by State and City | ${n}`,
    seoDescription: `Little people dating near you: meet singles with dwarfism and short stature in your state or city, plus local LPA districts and first-date ideas.`,
    related: ['little-people-dating', 'dwarf-dating', 'short-stature-dating'],
    body: [
      `${n} members set a city or postal code and browse by distance, so you can meet little people near you wherever you live. Pick your area below for your Little People of America district, meetups and first-date ideas.`,
      `## Cities`,
      US_METROS.map((m) => `- [Little people dating in ${m.name}](/${ls(m.slug)})`).join('\n'),
      `## States`,
      US_STATES.map((st) => `- [Little people dating in ${st.name}](/${ls(st.slug)})`).join('\n'),
      `## Outside the US`,
      `${n} welcomes members worldwide. Set your country and city when you join, and browse by distance from there. In the UK, [Little People UK](https://littlepeopleuk.org) runs events too.`,
      `## Common questions`,
      `How does ${n} find little people near me?\nYou set a city or postal code (never a street address), and Browse shows members by distance.`,
      `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
      `Do I have to share my type of dwarfism?\nNo. Naming a type is optional, and "Prefer not to say" is always an option.`,
    ].join('\n\n'),
  };
}

const landing = (d: Omit<PageDraft, 'kind' | 'placement' | 'body'> & { body: string[] }): PageDraft =>
  ({ ...d, kind: 'page', placement: 'landing', body: d.body.join('\n\n') });

/** One page per search intent. Each answers a different question, so none is a copy of another. */
function landingPages(n: string): PageDraft[] {
  return [
    landing({
      slug: 'little-people-dating', category: 'Little people dating', title: 'Little people dating: a friendly place to meet',
      summary: `How ${n} works for little people, people with dwarfism and the people who love them.`,
      seoTitle: `Little People Dating Site: Meet Little People | ${n}`,
      seoDescription: `Little people dating on ${n}: a warm, verified community for little people, people with dwarfism and respectful average-height singles. Free to join.`,
      related: ['little-people-dating-near-me', 'dating-as-a-little-person', 'meetups-and-conventions'],
      body: [
        `${n} has been bringing little people together for years. It is a place to date, make friends and meet up, without having to explain yourself first.`,
        `## Who it is for`,
        `Little people and people with achondroplasia, diastrophic dysplasia, SED, pseudoachondroplasia and every other form of dwarfism, people with short stature, and average-height people who want to date them for who they are.`,
        `## Why members like it`,
        `Little people first\nBrowse shows little people and people with short stature by default. Include average-height members with one tick.`,
        `Meetups, not just messages\nMembers post local meetups and convention socials, and addresses are only shared with people who RSVP.`,
        `Respect is the rule\nNovelty and fetish accounts, and couples looking for a "third", are removed. Our team reviews every report.`,
        `## Getting started`,
        `Read [Dating as a little person](/dating-as-a-little-person), or find people near you on the [little people dating near me](/little-people-dating-near-me) page.`,
        `## Common questions`,
        `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
        `Can average-height people join?\nYes, if they are here to meet someone, not to gawk.`,
        `Do I have to share my height or type of dwarfism?\nYou choose. Stature and type are optional to show, and "Prefer not to say" is always there.`,
      ],
    }),
    landing({
      slug: 'dwarf-dating', category: 'Dwarf dating', title: 'Dwarf dating: respectful dating for people with dwarfism',
      summary: `A dating site for people with dwarfism, built to keep out the gawkers.`,
      seoTitle: `Dwarf Dating: Singles With Dwarfism | ${n}`,
      seoDescription: `Dwarf dating done respectfully: meet singles with dwarfism and short stature on ${n}. Verified members, fetish accounts removed, free to join.`,
      related: ['dwarfism-terminology', 'spotting-fetish-accounts', 'little-people-dating'],
      body: [
        `Many people with dwarfism call themselves dwarfs, some prefer little person or person with dwarfism, and some simply say short. On ${n} you describe yourself in the words you like, and everyone is here for the person.`,
        `## Who you will meet`,
        `Little people with achondroplasia and other forms of dwarfism, people with short stature, and average-height singles who want a real relationship with a little person. Read [Little person, dwarf or person with dwarfism?](/dwarfism-terminology) for more on the words people use.`,
        `## No gawkers, no fetish accounts`,
        `Every member verifies before browsing. Profiles whose answers do not add up get a second look, and anyone treating dwarfism as a novelty, a fetish or a bucket-list item is removed. See [Spotting fetish and novelty accounts](/spotting-fetish-accounts).`,
        `## Common questions`,
        `Is there a dating site for dwarfs?\nYes. ${n} is a dating community for people with dwarfism and short stature, and the people who love them.`,
        `Are couples looking for a third allowed?\nNo. Profiles are for individuals who want to date or make friends.`,
        `Is it free?\nYes. Joining, browsing and messaging are free.`,
      ],
    }),
    landing({
      slug: 'short-stature-dating', category: 'Short stature dating', title: 'Short stature dating: meet people at eye level',
      summary: `For people with short stature, with or without a dwarfism diagnosis, and the people who want to date them.`,
      seoTitle: `Short Stature Dating: Meet Short Singles | ${n}`,
      seoDescription: `Short stature dating on ${n}: meet short singles, little people and people with dwarfism near you. No diagnosis needed, free to join, verified members.`,
      related: ['dating-across-heights', 'confidence-and-self-image', 'little-people-dating-near-me'],
      body: [
        `Not everyone with short stature has a dwarfism diagnosis, and not everyone wants one on their profile. ${n} welcomes people with short stature from any cause, alongside little people and the people who love them.`,
        `## Choose how you describe yourself`,
        `Pick little person, short stature, average height or "Prefer not to say". Naming a type of dwarfism is optional.`,
        `## Dating across heights`,
        `Some members want to date someone their own height, some are open to anyone. Say which on your profile. Our guide [Dating across heights](/dating-across-heights) covers the practical bits and the stares.`,
        `## Common questions`,
        `Do I need a dwarfism diagnosis to join?\nNo. People with short stature from any cause are welcome.`,
        `Can I see only little people and short stature members?\nThat is what Browse shows by default. Tick "Include average-height members" to see everyone.`,
        `How tall do I have to be?\nThere is no height test, but be honest. Profiles whose answers do not add up get a second look from our team.`,
      ],
    }),
    landing({
      slug: 'free-little-people-dating-site', category: 'Free little people dating site', title: 'A free little people dating site, honestly explained',
      summary: `What is free on ${n}, what an upgrade adds, and why replying is always free.`,
      seoTitle: `Free Little People Dating Site: What's Free | ${n}`,
      seoDescription: `${n} is a free little people dating site: join, browse, like and message for free. Here is exactly what is free and what an optional upgrade adds.`,
      related: ['little-people-dating', 'little-people-dating-near-me', 'faq'],
      body: [
        `Plenty of dating sites say free, then charge the moment you want to reply. On ${n}, the dating community for little people, joining, browsing, liking and messaging are free, and you can always reply for free.`,
        `## What is free`,
        `- Your profile, with public and private photos\n- Browsing by distance\n- Likes and messages, including replies\n- Events and meetups`,
        `## What an upgrade adds`,
        `Optional upgrades add extra sorting and let you see who viewed or liked you. Safety features are never behind a paywall.`,
        `## Common questions`,
        `Is ${n} really free?\nYes. Joining, browsing and messaging are free, and replying is always free.`,
        `Are the profiles real?\nEvery member verifies before they can browse, and our team removes scammers and fetish accounts.`,
        `How do I start?\nJoin with your email or phone and a one-time code. It takes about two minutes.`,
      ],
    }),
  ];
}

export function datealittleLocalPages(site: Site): PageDraft[] {
  const n = site.name;
  return [...landingPages(n), hub(n), ...US_METROS.map((mt, i) => metroPage(mt, i, n)), ...US_STATES.map((st, i) => statePage(st, i, n))];
}
