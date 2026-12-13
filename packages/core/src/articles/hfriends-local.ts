// HFriends search pages: one page per search intent ("disability dating", "disabled singles", "wheelchair dating"...),
// one per US state and big metro area, and a hub at /disability-dating-near-me.
// Each local page is built from real local facts (cities, the state's Centers for Independent Living, its ADA regional
// center, the metro's paratransit service, places with step-free routes), so it is genuinely about that place.
// Respectful language throughout: disabled people and people with disabilities, never "special" or "suffering".
// Non-disabled partners are welcome; devotee and fetish framing never appears. No member counts or profiles, ever.
import type { PageDraft } from '../content';
import type { Site } from '../types';
import { US_METROS, US_STATES, type UsMetro, type UsState } from './us-places';
import { ADA_FIND_REGION, adaRegionOf, cilDirectory, METRO_ACCESS } from './access-places';

export const hfriendsLocalSlug = (place: string) => `disability-dating-${place}`;
const ls = hfriendsLocalSlug;

const stateByName = new Map(US_STATES.map((s) => [s.name, s]));
const stateBySlug = new Map(US_STATES.map((s) => [s.slug, s]));
const metrosIn = (state: string) => US_METROS.filter((m) => m.state === state);
const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const pick = <T,>(xs: T[], i: number) => xs[i % xs.length];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const STATE_NAME_BY_ABBR = new Map([...US_STATES.map((s) => [s.abbr, s.name] as const), ['DC', 'the District of Columbia'] as const]);

function cityLink(city: string, state: string) {
  const metro = US_METROS.find((m) => m.state === state && m.name.startsWith(city));
  return metro ? `[${city}](/${ls(metro.slug)})` : city;
}

/** "Texas is in Region 6 of the ADA National Network, served by the Southwest ADA Center (also Arkansas, ...)". */
function adaLine(abbr: string, place: string) {
  const r = adaRegionOf(abbr);
  if (!r) return '';
  const others = r.states.filter((x) => x !== abbr).map((x) => STATE_NAME_BY_ABBR.get(x) ?? x);
  return `${place} is in Region ${r.region} of the ADA National Network, served by the ${r.center}${others.length ? `, which also covers ${join(others)}` : ''}. It answers questions about your rights at work, in public places and on transit, free and confidentially: [find your ADA center](${ADA_FIND_REGION}).`;
}

const intros = [
  (place: string, n: string) => `${n} is a dating and friendship community for disabled people in ${place} and the people who want to meet them. You choose what to share about your disability, and the site is built to work with the tools you already use.`,
  (place: string, n: string) => `Looking for disabled singles in ${place}? On ${n}, wheelchair users, Deaf and blind members, people with chronic illness, neurodivergent people and everyone who loves them meet without having to explain themselves first.`,
  (place: string, n: string) => `Dating with a disability in ${place} gets easier when everyone you meet already gets it. ${n} helps people with disabilities across ${place} find dates, friends and people to hang out with.`,
];

function statePage(st: UsState, i: number, n: string): PageDraft {
  const metros = metrosIn(st.name);
  const neighbors = st.neighbors.map((x) => stateByName.get(x)).filter((x): x is UsState => !!x);
  const transit = metros.map((m) => METRO_ACCESS[m.slug]).filter(Boolean);
  return {
    slug: ls(st.slug), kind: 'page', placement: 'local', category: st.name,
    title: `Disability dating in ${st.name}`,
    summary: `Meet disabled singles and make friends in ${join(st.cities.slice(0, 3))} and across ${st.name}.`,
    seoTitle: `Disability Dating in ${st.name}: Meet Disabled Singles | ${n}`,
    seoDescription: `Disability dating in ${st.name}: meet disabled singles and friends in ${join(st.cities.slice(0, 3))} and nearby. Free, accessible and verified.`,
    related: [...metros.map((m) => ls(m.slug)), ...neighbors.slice(0, 3).map((x) => ls(x.slug))],
    body: [
      pick(intros, i)(st.name, n),
      `## Meet disabled singles across ${st.name}`,
      `Set your city or postal code and browse by distance, from ${join(st.cities.map((c) => cityLink(c, st.name)))} to smaller towns. Browse shows members who share a disability first, and you can filter by wheelchair user, Deaf or hard of hearing, blind or low vision, chronic illness, neurodivergent and more. We never ask for a diagnosis or a street address.`,
      ...(metros.length ? [`Local pages: ${join(metros.map((m) => `[disability dating in ${m.name}](/${ls(m.slug)})`))}.`] : []),
      `## Disability resources in ${st.name}`,
      `${st.name}'s Centers for Independent Living are run by and for disabled people. They help with housing, transport, benefits, peer support and social groups, which are a good way to meet people locally. See the [${st.name} list in ILRU's directory](${cilDirectory(st.abbr)}).`,
      adaLine(st.abbr, st.name),
      `## Getting around ${st.name}`,
      transit.length
        ? `Every bus and rail system has to offer ADA paratransit for riders who cannot use the regular service. In ${st.name}'s biggest areas that means ${join(metros.filter((m) => METRO_ACCESS[m.slug]).map((m) => `${METRO_ACCESS[m.slug].paratransit} (${m.name})`))}. Outside those areas, ask your local transit agency or Center for Independent Living about dial-a-ride and county transport.`
        : `Every bus and rail system in ${st.name} has to offer ADA paratransit for riders who cannot use the regular service. In rural areas, county dial-a-ride services and your local Center for Independent Living can often help you get to a date.`,
      `## First-date ideas in ${st.name}`,
      `Popular spots around ${st.name}:`,
      st.dates.map((d) => `- ${cap(d)}`).join('\n'),
      `Check the entrance, paths, seating and restrooms before you go, or call ahead. It is always fine to suggest the place yourself. More in [Planning an accessible first date](/accessible-first-dates).`,
      ...(neighbors.length ? [`## Nearby states`, neighbors.map((x) => `- [Disability dating in ${x.name}](/${ls(x.slug)})`).join('\n')] : []),
      `## Common questions`,
      `Is there a disability dating site in ${st.name}?\nYes. ${n} is free to join and lets you meet disabled singles anywhere in ${st.name}. It works with screen readers, keyboard only, voice control and large text.`,
      `Can people without a disability join ${n}?\nYes, if they come with respect. Partners and friends are welcome. People who treat disability as a fetish are removed.`,
      `Where can I find disability services in ${st.name}?\nStart with your local Center for Independent Living, listed in [ILRU's ${st.name} directory](${cilDirectory(st.abbr)}). For questions about your rights, contact your [ADA regional center](${ADA_FIND_REGION}).`,
    ].join('\n\n'),
  };
}

function metroPage(mt: UsMetro, i: number, n: string): PageDraft {
  const st = stateByName.get(mt.state);
  const abbr = st?.abbr ?? (mt.slug === 'washington-dc' ? 'DC' : '');
  const acc = METRO_ACCESS[mt.slug];
  const sameState = US_METROS.filter((x) => x.state === mt.state && x.slug !== mt.slug);
  const dc = mt.slug === 'washington-dc' ? ['maryland', 'virginia'].map((x) => stateBySlug.get(x)!) : [];
  return {
    slug: ls(mt.slug), kind: 'page', placement: 'local', category: mt.name,
    title: `Disability dating in ${mt.name}`,
    summary: `Meet disabled singles and make friends in ${mt.area}: ${join(mt.nearby.slice(0, 3))} and beyond.`,
    seoTitle: `Disability Dating ${mt.name}: Disabled Singles | ${n}`,
    seoDescription: `Disability dating in ${mt.name}: meet disabled singles in ${join(mt.nearby.slice(0, 3))} and across ${mt.area}. Free and accessible.`,
    related: [...(st ? [ls(st.slug)] : []), ...dc.map((x) => ls(x.slug)), ...sameState.map((x) => ls(x.slug))],
    body: [
      pick(intros, i + 1)(mt.name, n),
      `## Disabled singles in ${mt.area}`,
      `Browse members by distance across ${mt.area}, including ${join(mt.nearby)}. Keep it close to home if travel takes energy, or widen it to the whole region. Profiles are only visible to verified, signed-in members unless you choose a public teaser.`,
      `## Getting around ${mt.name}`,
      acc
        ? `If you cannot use the regular buses and trains, ADA paratransit is run by ${acc.paratransit}. Apply ahead of time, since approval and booking take a while, and plan pick-up times with your date in mind.`
        : `Every transit system has to offer ADA paratransit for riders who cannot use the regular service. Apply ahead of time, since approval and booking take a while.`,
      `## Accessible date ideas in ${mt.name}`,
      ...(acc ? [`Places with step-free routes that work for most people:`, acc.spots.map((d) => `- ${cap(d)}`).join('\n')] : []),
      `Other favourites around ${mt.name}, worth checking ahead:`,
      mt.dates.filter((d) => !acc?.spots.some((x) => x.toLowerCase().includes(d.replace(/^the /, '').toLowerCase()))).map((d) => `- ${cap(d)}`).join('\n'),
      `Quiet, well lit and short is a great first date. See [Planning an accessible first date](/accessible-first-dates) and our [safety tips](/safety-tips).`,
      `## Disability resources in ${mt.name}`,
      ...(abbr ? [`Centers for Independent Living in the area help with transport, housing, benefits and peer groups: see [ILRU's directory](${cilDirectory(abbr)}).`, adaLine(abbr, mt.slug === 'washington-dc' ? 'Washington, DC' : mt.state)] : []),
      ...(st || dc.length || sameState.length ? [`## Nearby`, [
        ...(st ? [`- [Disability dating in ${st.name}](/${ls(st.slug)})`] : []),
        ...dc.map((x) => `- [Disability dating in ${x.name}](/${ls(x.slug)})`),
        ...sameState.map((x) => `- [Disability dating in ${x.name}](/${ls(x.slug)})`),
      ].join('\n')] : []),
      `## Common questions`,
      `How do I meet disabled singles in ${mt.name}?\nJoin ${n} for free, set your location and browse by distance. Filters let you find people who share your experience, or tick "Include members without a disability" to see everyone.`,
      `Does ${n} work with my screen reader?\nIt should. The site works with screen readers, keyboard only, voice control and large text. If anything gets in your way, tell us and we fix it.`,
      `Are devotees allowed on ${n}?\nNo. People who treat disability as a fetish are removed. See [Fetish accounts and devotees](/spotting-devotees) for the signs.`,
    ].join('\n\n'),
  };
}

function hub(n: string): PageDraft {
  return {
    slug: 'disability-dating-near-me', kind: 'page', placement: 'landing', category: 'Disability dating near me',
    title: 'Disability dating near me: find disabled singles in your state or city',
    summary: `Find disabled singles near you. Pick your state or city for local disability resources, transport and accessible date ideas.`,
    seoTitle: `Disability Dating Near Me: Disabled Singles by State | ${n}`,
    seoDescription: `Disability dating near you: meet disabled singles in your state or city, with local disability resources, paratransit and accessible date ideas.`,
    related: ['disability-dating', 'disabled-singles', 'wheelchair-dating'],
    body: [
      `${n} members set a city or postal code and browse by distance, so you can meet disabled singles near you wherever you live. Pick your area below for local disability resources, getting around and accessible first-date ideas.`,
      `## Cities`,
      US_METROS.map((m) => `- [Disability dating in ${m.name}](/${ls(m.slug)})`).join('\n'),
      `## States`,
      US_STATES.map((st) => `- [Disability dating in ${st.name}](/${ls(st.slug)})`).join('\n'),
      `## Outside the US`,
      `${n} welcomes members worldwide. Set your country and city when you join, and browse by distance from there.`,
      `## Common questions`,
      `How does ${n} find disabled singles near me?\nYou set a city or postal code (never a street address), and Browse shows members by distance.`,
      `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
      `Do I have to say what my disability is?\nNo. Pick broad categories, keep it general, or choose "Prefer not to say". You never need a diagnosis.`,
    ].join('\n\n'),
  };
}

const landing = (d: Omit<PageDraft, 'kind' | 'placement' | 'body'> & { body: string[] }): PageDraft =>
  ({ ...d, kind: 'page', placement: 'landing', body: d.body.join('\n\n') });

/** One page per search intent. Each answers a different question, so none is a copy of another. */
function landingPages(n: string): PageDraft[] {
  return [
    landing({
      slug: 'disability-dating', category: 'Disability dating', title: 'Disability dating: how it works and where to start',
      summary: `What disability dating is, who it is for, and how ${n} makes it easier.`,
      seoTitle: `Disability Dating Site: Meet People Who Get It | ${n}`,
      seoDescription: `Disability dating for wheelchair users, Deaf, blind, chronically ill and neurodivergent singles. Free, accessible, verified, with no devotees.`,
      related: ['disabled-singles', 'disability-dating-near-me', 'dating-with-a-disability'],
      body: [
        `Disability dating means dating where your disability is understood from the start, not something to explain on the third date. ${n} is a dating and friendship community for disabled people and the people who want to meet them.`,
        `## Who it is for`,
        `Wheelchair users and people who use other mobility aids, amputees and people with limb differences, Deaf and hard of hearing people, blind and low vision people, people with chronic illness or mental health conditions, neurodivergent people, and partners without a disability who come with respect.`,
        `## How ${n} is different`,
        `Accessible by design\nIt works with screen readers, keyboard only, voice control and large text. Sign-in uses a one-time code, never a CAPTCHA puzzle.`,
        `You decide what to share\nPick broad categories, add your own words, or choose "Prefer not to say". You never need a diagnosis.`,
        `Find your people\nBrowse shows members who share a disability first. Filter by category, or include members without a disability.`,
        `No devotees\nPeople who treat disability as a fetish are removed, and our team reviews reports quickly.`,
        `## Getting started`,
        `Read [Dating with a disability: getting started](/dating-with-a-disability) and [When and how to talk about your disability](/talking-about-your-disability), or find people near you on the [disability dating near me](/disability-dating-near-me) page.`,
        `## Common questions`,
        `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
        `Is ${n} only for dating?\nNo. Many members are here for friendship. Say what you are looking for on your profile.`,
        `Can people without a disability join?\nYes, as long as they are respectful. Fetish accounts are removed.`,
      ],
    }),
    landing({
      slug: 'disabled-singles', category: 'Disabled singles', title: 'Meet disabled singles near you',
      summary: `Where to meet disabled singles, and how to make a great first impression.`,
      seoTitle: `Disabled Singles: Meet People With Disabilities | ${n}`,
      seoDescription: `Meet disabled singles near you on ${n}: browse by distance and disability category, message for free, and skip the explaining.`,
      related: ['disability-dating-near-me', 'disability-dating', 'making-friends-with-a-disability'],
      body: [
        `Meeting disabled singles on mainstream apps often means scrolling for ages and explaining yourself to every match. On ${n}, everyone already understands, so the first message can be about anything else.`,
        `## How to find disabled singles near you`,
        `Set your city or postal code and Browse shows members by distance. Filter by what matters to you, such as wheelchair users, Deaf or hard of hearing, blind or low vision, chronic illness or neurodivergent, and save your filters for next time.`,
        `## A profile that gets replies`,
        `Lead with what you love and what a good day looks like. Add a clear, recent photo, with a description so blind members can enjoy it too. Mention your disability as much or as little as you like.`,
        `## Beyond the screen`,
        `Local Centers for Independent Living, adaptive sports clubs and disability groups are great places to meet people in person. See [Adaptive sports and activities](/adaptive-sports-and-activities) and [Disability organizations and support](/disability-organizations-and-support).`,
        `## Common questions`,
        `How do I meet disabled singles in my city?\nJoin free, set your location and browse by distance, or start from your [state or city page](/disability-dating-near-me).`,
        `Can I just look for friends?\nYes. Many members are here for friendship first.`,
        `Is my profile public?\nNo. Only verified, signed-in members can see it, unless you turn on a public teaser.`,
      ],
    }),
    landing({
      slug: 'wheelchair-dating', category: 'Wheelchair dating', title: 'Wheelchair dating: meet people who see you first',
      summary: `Dating as a wheelchair user, or dating one: profiles, first dates and access, without the awkwardness.`,
      seoTitle: `Wheelchair Dating: Singles Who Use Wheelchairs | ${n}`,
      seoDescription: `Wheelchair dating on ${n}: meet wheelchair users and people who use mobility aids near you. Accessible first-date tips, free to join, no devotees.`,
      related: ['dating-as-a-wheelchair-user', 'accessible-first-dates', 'disability-dating-near-me'],
      body: [
        `Wheelchair users deserve better than matches who ask the same three questions. On ${n}, you can filter for members who use a wheelchair or other mobility aid, or show that you do, and get straight to the conversation.`,
        `## For wheelchair users`,
        `Show your chair in a photo or not: both are fine. Say what you want to say about access up front, so the right people self-select. Our guide [Dating as a wheelchair user](/dating-as-a-wheelchair-user) has more.`,
        `## For people dating a wheelchair user`,
        `Ask about their weekend, not their injury. Let them choose the venue, or check access together. Never push or move someone's chair without asking. See [Dating someone with a disability](/dating-someone-with-a-disability).`,
        `## Accessible first dates`,
        `Step-free entrances, tables at the right height, accessible restrooms and parking nearby make a date easy. Our [accessible first date guide](/accessible-first-dates) and your [local page](/disability-dating-near-me) list ideas, plus how paratransit works where you live.`,
        `## Common questions`,
        `Is there a dating site for wheelchair users?\nYes. ${n} welcomes wheelchair users and the people who want to date them, with filters for mobility aids and full keyboard and screen reader support.`,
        `What about people who are attracted to wheelchairs?\nPeople who treat disability as a fetish ("devotees") are removed. Read [how to spot them](/spotting-devotees).`,
        `Is it free?\nYes. Joining, browsing and messaging are free.`,
      ],
    }),
    landing({
      slug: 'chronic-illness-dating', category: 'Chronic illness dating', title: 'Chronic illness dating: love on your own schedule',
      summary: `Dating with chronic illness or an invisible disability, at a pace that works for your body.`,
      seoTitle: `Chronic Illness Dating: Spoonie Singles | ${n}`,
      seoDescription: `Chronic illness dating for people with invisible disabilities, chronic pain and fatigue. Date at your own pace with people who understand. Free on ${n}.`,
      related: ['dating-with-chronic-illness', 'disability-dating', 'disability-dating-near-me'],
      body: [
        `Cancelled plans, flare days and energy you have to budget: people who live with chronic illness know it, and people who do not often take a while to understand. On ${n}, members get it.`,
        `## Invisible disabilities count`,
        `You do not need to look disabled, or name a diagnosis, to belong here. Pick "Chronic illness" or "Mental health" on your profile, or keep it to yourself until you are ready.`,
        `## Dating at your pace`,
        `There are no timers and no pressure to reply fast. Video dates, short coffee dates and dates close to home all count. Our guide [Dating with a chronic illness](/dating-with-chronic-illness) covers when to share and how to plan around flares.`,
        `## Common questions`,
        `Is ${n} for people with chronic illness?\nYes. Members with chronic illness, chronic pain, fatigue conditions and mental health conditions are part of the community.`,
        `Do I have to share my diagnosis?\nNo. Broad categories are enough, and "Prefer not to say" is always an option.`,
        `Can I meet people locally?\nYes. Set your location and browse by distance, or start from your [state or city page](/disability-dating-near-me).`,
      ],
    }),
    landing({
      slug: 'free-disability-dating-site', category: 'Free disability dating site', title: 'A free disability dating site, honestly explained',
      summary: `What is free on ${n}, what an upgrade adds, and why we never charge to reply.`,
      seoTitle: `Free Disability Dating Site: What's Actually Free | ${n}`,
      seoDescription: `${n} is a free disability dating site: join, browse, like and message for free. Here is exactly what is free and what an optional upgrade adds.`,
      related: ['disability-dating', 'disabled-singles', 'faq'],
      body: [
        `Many dating sites call themselves free, then charge the moment you want to reply. On ${n}, joining, browsing, liking and messaging are free, and you can always reply for free.`,
        `## What is free`,
        `- Your profile, with public and private photos\n- Browsing by distance and disability category\n- Likes and messages, including replies\n- Events and meetups`,
        `## What an upgrade adds`,
        `Optional upgrades add extra sorting and let you see who viewed or liked you. Nothing about safety or accessibility is ever behind a paywall.`,
        `## Why free matters here`,
        `Disabled people are more likely to live on a fixed income, and benefits rules can make every dollar count. See [Disability benefits and marriage](/disability-benefits-and-marriage) for how relationships can affect SSI.`,
        `## Common questions`,
        `Is ${n} really free?\nYes. Joining, browsing and messaging are free, and replying is always free.`,
        `Are the profiles real?\nEvery member verifies before they can browse, and our team removes scammers and fetish accounts.`,
        `How do I start?\nJoin with your email or phone and a one-time code. It takes about two minutes.`,
      ],
    }),
  ];
}

export function hfriendsLocalPages(site: Site): PageDraft[] {
  const n = site.name;
  return [...landingPages(n), hub(n), ...US_METROS.map((mt, i) => metroPage(mt, i, n)), ...US_STATES.map((st, i) => statePage(st, i, n))];
}
