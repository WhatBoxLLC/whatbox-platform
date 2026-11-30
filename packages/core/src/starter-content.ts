// Starter public pages for each site: the landing copy, footer pages and SEO guides.
// These are real starting text, not demo data, so they are loaded on every environment (prod too).
// Site admins edit or delete any of them in Owner Admin; addStarterPages never overwrites an edited page
// and never brings back a page an admin deleted.
import type { ContentPage, Site, SiteLandingStyle } from './types';
import type { PageDraft } from './content';
import { afterhArticles } from './articles/afterh';
import { hfriendsArticles } from './articles/hfriends';
import { datealittleArticles } from './articles/datealittle';
import { swingandscoreArticles } from './articles/swingandscore';
import { player2datingArticles } from './articles/player2dating';

/** The landing page's editable copy lives in a page with this slug (placement "none", not listed anywhere). */
export const HOME_SLUG = 'home';

/** Text the old demo seed used. A page still containing one of these was never edited, so it can be replaced. */
const PLACEHOLDER_MARKERS = ['[Sample article', '[Site admin: tell your story here.]', 'text goes here. Have counsel review', '[Describe any optional upgrade here.]'];
export const isPlaceholderPage = (p: ContentPage) => PLACEHOLDER_MARKERS.some((m) => p.body.includes(m));

/** Which landing layout a site uses. Sensitive sites are always discreet. */
export function landingStyle(site: { mode?: string; settings?: { mode: string }; theme: { style?: SiteLandingStyle } }): SiteLandingStyle {
  const mode = site.mode ?? site.settings?.mode;
  if (mode === 'sensitive') return 'discreet';
  return site.theme.style ?? 'warm';
}

type Draft = PageDraft;

const page = (d: Draft, at: string): ContentPage => ({ published: true, ...d, updatedAt: at });

// ---------- Shared pieces ----------

const guidelines = (n: string, intro: string, rules: string[]): Draft => ({
  slug: 'community-guidelines', kind: 'page', title: 'Community guidelines', placement: 'footer',
  summary: `What ${n} is for, and what gets an account removed.`,
  seoTitle: `Community guidelines | ${n}`,
  seoDescription: `How ${n} stays a respectful community: who it is for, honest profiles, one person per profile, and what gets an account removed.`,
  body: [
    intro,
    ...rules,
    'How we enforce this\nOur team reviews profiles and messages that are reported or flagged. Nothing is removed automatically: a person looks first. We may ask you to change your profile, limit your account, or remove it.',
    'See something that does not belong? Report the member from their profile. Reports are private.',
  ].join('\n\n'),
});

const scamGuide = (n: string): Draft => ({
  slug: 'spotting-romance-scams', kind: 'article', category: 'Safety', title: 'Spotting romance scams', placement: 'guides',
  summary: 'Gift cards, overseas emergencies and "let\'s move to WhatsApp": the patterns to watch for.',
  seoTitle: 'How to spot a romance scam on a dating site',
  seoDescription: 'The scripts romance scammers follow, the red flags to watch for, and what to do if someone asks you for money.',
  body: [
    'Romance scammers follow scripts, and the scripts barely change. Knowing them is the best protection there is.',
    'They are far away, and stay that way. An oil rig, a military posting, a contract job overseas. There is always a reason they cannot video chat or meet this month.',
    'They fall for you fast. Big feelings in the first week, pet names, talk of a future together. It feels lovely, and it is meant to.',
    'They want to leave the site. "I rarely log in here, text me on WhatsApp" moves you somewhere nobody is watching for scams.',
    'Then comes the emergency. A medical bill, a customs fee, a frozen bank account, a plane ticket to finally meet you. Only money can fix it, usually gift cards, a wire or crypto.',
    `On ${n}, messages that ask for money, gift cards or crypto, or that push you to another app, are paused for review before they reach anyone. If someone asks you for money anyway, stop replying and report them. Reports are private, and you will never be blamed for being careful.`,
  ].join('\n\n'),
});

const safetyTips = (n: string, extra: string[] = []): Draft => ({
  slug: 'safety-tips', kind: 'page', title: 'Safety tips', placement: 'footer',
  summary: 'Simple habits that keep online dating safe.',
  seoTitle: `Online dating safety tips | ${n}`,
  seoDescription: 'Simple habits for safer online dating: meeting in public, protecting your money, and reporting anything that feels off.',
  body: [
    'Meet somewhere public for the first few dates, and tell a friend where you will be and when you expect to be home.',
    'Arrange your own way there and back, so you can leave whenever you want.',
    'Never send money, gift cards or crypto to someone you met online, whatever the story.',
    'Keep the conversation on the site until you trust the person. Our screening cannot protect you on other apps.',
    ...extra,
    'If something feels off, it probably is. Report the member from their profile. Reports are private.',
  ].join('\n\n'),
});

/** Policy paragraphs added to new and existing Privacy/Terms pages. The key is recorded in site.policyNotices. */
export const POLICY_NOTICES: { key: string; slug: 'privacy' | 'terms'; marker: string; text: string }[] = [
  {
    key: 'message-review-2026-11', slug: 'privacy', marker: 'Safety reviews.',
    text: 'Safety reviews. To keep members safe, our moderators may read messages, view photos and review accounts when something is reported or looks suspicious, including messages that were not themselves reported. Only staff for this site can do this, and every review is logged.',
  },
  {
    key: 'message-review-2026-11', slug: 'terms', marker: 'Moderators may review',
    text: 'Moderators may review messages, photos and profiles to keep the community safe, including when an account is reported or looks suspicious. If we remove an account for violating our safety guidelines, we may let members who exchanged messages with it know, by display name, so they can take care.',
  },
];
const notice = (slug: 'privacy' | 'terms') => POLICY_NOTICES.filter((x) => x.slug === slug).map((x) => x.text);

const privacy = (n: string, descriptor: string, extra: string): Draft => ({
  slug: 'privacy', kind: 'page', title: 'Privacy policy', placement: 'footer',
  summary: 'How we handle your information, in plain language.',
  seoTitle: `Privacy policy | ${n}`,
  seoDescription: `How ${n} collects, protects and uses your information.`,
  body: [
    `This is a plain-language summary of how ${n} handles your information. ${n} is run by WhatBox, LLC.`,
    'What we collect. The email address or phone number you sign up with, the profile you write, the photos you add, your messages, and basic technical information such as your device type. Your location is stored only as a country, a city or region, and a postal code or approximate point. We never ask for a street address.',
    'How we protect it. Each WhatBox site keeps its members in its own database with its own encryption key, so your information is never mixed with another site\'s. Your email address and phone number are encrypted and are never shown to other members.',
    extra,
    'How we use it. To run your account, show your profile to signed-in members, deliver messages, keep the community safe from scams and abuse, and, if you upgrade, process your payment. Payment details go straight to the payment provider. We never see or store your card number.',
    ...notice('privacy'),
    `What we never do. We do not sell your information. Upgrades appear on your statement as "${descriptor}".`,
    'Your choices. You can edit or hide your profile, remove photos, revoke private photo access, and delete your account at any time from your settings.',
    'Questions. Contact us through the help link in the app.',
  ].join('\n\n'),
});

const terms = (n: string): Draft => ({
  slug: 'terms', kind: 'page', title: 'Terms of service', placement: 'footer',
  summary: 'The rules for using the site.',
  seoTitle: `Terms of service | ${n}`,
  seoDescription: `The rules for using ${n}.`,
  body: [
    `By creating an account on ${n} you agree to these terms. ${n} is run by WhatBox, LLC.`,
    'You must be 18 or older, and the information in your profile must be true and about you.',
    'Be respectful. No harassment, hate, threats, or treating anyone as a fetish. No asking members for money. No advertising or recruiting for other services.',
    'Only post photos you have the right to share, of yourself. Private photos are shared only with members you approve.',
    'We may pause messages for review, remove content, or close accounts that break these rules or put members at risk.',
    ...notice('terms'),
    'Joining is free. If you buy an upgrade, it renews until you cancel, and you can cancel any time from your settings.',
    'The service is provided as is. We work hard to keep scammers out, but please follow our safety tips and use good judgment when meeting anyone.',
  ].join('\n\n'),
});

// ---------- AfterH: discreet, for people living with HSV ----------

function afterh(site: Site): Draft[] {
  const n = site.name;
  return [
    {
      slug: HOME_SLUG, kind: 'page', title: site.tagline, placement: 'none',
      summary: 'Everyone here understands. So you can skip the disclosure worry and get to the good part: meeting someone who gets it.',
      seoTitle: `${n}: Herpes dating for people living with HSV-1 or HSV-2`,
      seoDescription: 'A private, verified dating community for people with herpes (HSV-1 or HSV-2). No public profiles, private photos you control, discreet billing.',
      body: [
        '- No public profiles. Members are only visible after you sign in.',
        '- Every account is verified by email or phone before it can browse.',
        '- Discreet billing name and private photos you control.',
        '## How it works',
        'Verify\nConfirm your email or phone with a one-time code. It keeps out bots and most scammers before they reach anyone.',
        'Make a profile\nShare as much or as little as you like. Add a main photo, up to six public photos and up to six private ones.',
        'Connect\nBrowse members near you, send a like, and start a conversation when it feels right.',
        '## Private by design',
        'Hidden from search engines\nProfiles live behind sign-in. Search engines only see these public pages.',
        'Private photos, your call\nMembers ask to see them. You approve, and you can revoke access any time.',
        'Scam screening\nMessages are checked for money requests, off-site contact pushes and copy-paste spam.',
        `Discreet billing\nIf you upgrade, your statement shows "${site.settings.billingDescriptor}", not the site name.`,
      ].join('\n\n'),
    },
    {
      slug: 'about', kind: 'page', title: `About ${n}`, placement: 'footer',
      summary: `${n} is a private dating community for people living with HSV-1 or HSV-2.`,
      seoTitle: `About ${n}`, seoDescription: 'Why AfterH exists: a private, verified place to date without the disclosure worry.',
      body: [
        `${n} started with a simple idea: the hardest part of dating with herpes is the conversation, so build a place where that conversation is already over.`,
        'Millions of people live with HSV-1 or HSV-2, and most of them are dating, falling in love and building families. Here you can meet them without wondering when, or whether, to bring it up.',
        'Privacy comes first. Profiles are never public, every member verifies an email address or phone number before they can browse, and you decide who sees your private photos.',
        `${n} is part of the WhatBox network of niche dating communities.`,
      ].join('\n\n'),
    },
    {
      slug: 'faq', kind: 'page', title: 'Common questions', placement: 'footer',
      summary: 'Answers to what people ask most.',
      seoTitle: `${n} questions: privacy, cost and how it works`,
      seoDescription: 'Is AfterH free? Can anyone see my profile? Answers to the questions people ask most.',
      body: [
        `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
        'Can anyone see my profile without an account?\nNo. Profiles are only visible to verified, signed-in members, and they never appear in search engines.',
        'Do I have to share my status?\nYou choose what to show on your profile, including "Prefer not to say".',
        'Why do you need my email or phone?\nTo send a one-time code that proves you are a real person. It is never shown to other members.',
        `What shows on my bank statement?\n"${site.settings.billingDescriptor}", never the site name.`,
      ].join('\n\n'),
    },
    safetyTips(n),
    privacy(n, site.settings.billingDescriptor, 'Health information. Anything you share about your health is treated as sensitive. It is only shown to signed-in members, only if you choose to show it, and it is never used for advertising.'),
    terms(n),
    {
      slug: 'dating-after-diagnosis', kind: 'article', category: 'Getting started', title: 'Dating after an HSV diagnosis', placement: 'guides',
      summary: 'A diagnosis changes less than it feels like on day one. Here is how members got back out there.',
      seoTitle: 'Dating after a herpes diagnosis: getting back out there',
      seoDescription: 'A herpes diagnosis changes less than it feels like on day one. Practical, honest advice on dating again with HSV-1 or HSV-2.',
      body: [
        'A diagnosis can feel like a door closing. For most people it turns out to be a door that was only stuck.',
        'You are in very large company. HSV-1 and HSV-2 are among the most common infections in the world, and most people who carry them are living ordinary lives with partners, kids and plans.',
        'Give yourself time. Many members say the first few months were the hardest, mostly because of what they imagined other people would think. Talking with your doctor about treatment and what it means for partners helps a lot, and so does talking with people who have been there.',
        'Start where the hard part is already done. Dating inside a community like this one means the disclosure question is answered before the first message. You can just be a person on a date.',
        'When you are ready, write a profile about everything else: what makes you laugh, what a good Sunday looks like, what you want next. That is what people here are reading for.',
      ].join('\n\n'),
    },
    {
      slug: 'talking-with-a-new-partner', kind: 'article', category: 'Relationships', title: 'Talking about HSV with a new partner', placement: 'guides',
      summary: 'When and how to bring it up, for the times you date outside the community.',
      seoTitle: 'How to tell a partner you have herpes',
      seoDescription: 'When and how to tell a new partner you have HSV, what to say, and how to handle the questions that follow.',
      body: [
        'Not everyone you date will be on this site, so sooner or later the conversation comes up. A little planning makes it far easier.',
        'Pick the moment. Before things get physical, somewhere private and calm, when neither of you is in a hurry. Not by text, if you can help it.',
        'Keep it simple and factual. Something like: "Before we go further, I want you to know I have herpes. It is common, I manage it, and I am careful. I am happy to answer anything."',
        'Have the facts ready. Your doctor can explain how treatment and timing lower the risk to a partner. Offering to share that information shows care, not shame.',
        'Let them have a reaction. Some people need a day to think. That is not a rejection of you. And if someone responds with cruelty, they have told you something useful about themselves.',
        'However it goes, you did the honest thing, and that is worth being proud of.',
      ].join('\n\n'),
    },
    scamGuide(n),
    ...afterhArticles(site),
  ];
}

// ---------- HFriends: accessible, for disabled people and the people who love them ----------

function hfriends(site: Site): Draft[] {
  const n = site.name;
  return [
    {
      slug: HOME_SLUG, kind: 'page', title: site.tagline, placement: 'none',
      summary: 'A dating and friendship community for disabled people and the people who love them. Built to be easy to use, whatever tools you use to get online.',
      seoTitle: `${n}: Disability dating and friendship`,
      seoDescription: 'Dating and friendship for people with disabilities. Accessible by design, verified members, and you choose what to share about your disability.',
      body: [
        '- Works with screen readers, keyboard only, voice control and large text.',
        '- You decide what to share about your disability, and when.',
        '- Every member is verified. Anyone who treats disability as a fetish is removed.',
        '## How it works',
        'Verify\nConfirm your email or phone with a one-time code. No CAPTCHA puzzles.',
        'Make your profile\nWrite as much or as little as you like. Add photos with descriptions so everyone can enjoy them.',
        'Connect at your pace\nBrowse, send a like, and message when you are ready. There are no timers and no rush.',
        '## Built for everyone',
        'Accessible from the start\nClear layouts, big tap targets, strong contrast and full keyboard and screen reader support.',
        'Your story, your way\nShare your disability up front, later, or not at all. Filters let people find what matters to them.',
        'Respect is the rule\nNo devotee or fetish accounts. Report anyone who makes you uncomfortable, and our team acts quickly.',
        'Friendship counts too\nLooking for a date, a friend or a group to hang out with? Say so on your profile.',
      ].join('\n\n'),
    },
    {
      slug: 'about', kind: 'page', title: `About ${n}`, placement: 'footer',
      summary: `${n} is a dating and friendship community for disabled people and the people who love them.`,
      seoTitle: `About ${n}`, seoDescription: 'Why HFriends exists: a respectful, accessible place for disabled people to date and make friends.',
      body: [
        `${n} is for people who are tired of explaining. Wheelchair users, Deaf and hard of hearing people, blind and low vision people, people with chronic illness, neurodivergent people, and everyone who loves them.`,
        'We believe dating sites should work for everyone, so accessibility is part of how the site is built, not an add-on. If anything gets in your way, tell us and we will fix it.',
        'Every member verifies an email address or phone number before they can browse, and our team reviews reports quickly. People who treat disability as a fetish are not welcome here.',
        `${n} is part of the WhatBox network of niche dating communities.`,
      ].join('\n\n'),
    },
    {
      slug: 'accessibility', kind: 'page', title: 'Accessibility', placement: 'footer',
      summary: `How ${n} is built to work for everyone, and how to tell us when it does not.`,
      seoTitle: `Accessibility statement | ${n}`, seoDescription: 'Our accessibility commitment: screen readers, keyboard use, large text, contrast and captions.',
      body: [
        `${n} aims to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA on the website and in the apps.`,
        'Screen readers. Pages use real headings, labels and landmarks, and members can add descriptions to their photos.',
        'Keyboard and switch access. Everything works without a mouse, with a visible focus outline.',
        'Text and contrast. Text can be enlarged to 200% without breaking the layout, and colors meet AA contrast.',
        'Sign-in without puzzles. We verify accounts with a one-time code, never a CAPTCHA.',
        'Something not working? Tell us through the help link in the app, with what you were trying to do and which tools you use. We treat accessibility problems as bugs and fix them as a priority.',
      ].join('\n\n'),
    },
    {
      slug: 'faq', kind: 'page', title: 'Common questions', placement: 'footer',
      summary: 'Answers to what people ask most.',
      seoTitle: `${n} questions: cost, privacy and accessibility`,
      seoDescription: 'Is HFriends free? Do I have to share my disability? Answers to the questions people ask most.',
      body: [
        `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
        'Do I have to say what my disability is?\nNo. You can share it, keep it general, or choose "Prefer not to say". You can change it any time.',
        'Can people who are not disabled join?\nYes. Partners, friends and people who want to date someone disabled are welcome, as long as they are respectful. Fetish accounts are removed.',
        'Who will I see when I browse?\nMembers who share a disability, by default. Tick "Include members without a disability" in the filters to see everyone.',
        'Can anyone see my profile without an account?\nOnly if you turn on a public teaser in your settings. It is off by default.',
        'Does the site work with my screen reader?\nIt should. If anything does not, please tell us so we can fix it.',
      ].join('\n\n'),
    },
    safetyTips(n, ['Choose a first-date place you know is accessible for you, or call ahead to check. It is fine to suggest the venue yourself.']),
    guidelines(n, `${n} is for disabled people and the people who want to date them or be their friends. These guidelines keep it that way.`, [
      'Be here for the person\nPartners, friends and people who want to date someone disabled are welcome when they are respectful. Treating disability as a fetish ("devotees"), or pretending to be disabled, gets an account removed.',
      'Be honest about yourself\nPick the categories that fit you, or "No disability" if none do. You never have to name a diagnosis. Our team takes a second look at profiles whose answers do not add up.',
      'One person per profile\nProfiles are for individuals who want to date or make friends. Couples looking for a "third", and profiles shared by a couple, are not allowed.',
      'Keep it respectful\nNo slurs, and no pushing for photos of someone\'s disability. Medical questions wait until they invite them.',
    ]),
    privacy(n, site.settings.billingDescriptor, 'Disability and health information. Anything you share about your disability or health is treated as sensitive. It is only shown to signed-in members, only if you choose to show it, and it is never used for advertising.'),
    terms(n),
    {
      slug: 'dating-with-a-disability', kind: 'article', category: 'Getting started', title: 'Dating with a disability: getting started', placement: 'guides',
      summary: 'Writing a profile you are proud of, and finding people who see you first.',
      seoTitle: 'Dating with a disability: how to get started',
      seoDescription: 'Practical advice for disabled people starting online dating: writing your profile, choosing photos and finding people who see you first.',
      body: [
        'Online dating can feel like one more place built without you in mind. It does not have to be.',
        'Lead with you. Your profile is the place for your humor, your interests and what you want. Your disability is part of your story, and you decide how big a part.',
        'Pick photos that look like your life. Show the things you love doing. If you use a wheelchair, a cane or a guide dog, it is up to you whether they are in the picture. Many members find that showing them up front saves time.',
        'Say what you are looking for. Dating, friendship, something long-term? Being clear helps the right people find you.',
        'Go at your own pace. There is no clock here. Reply when you have the energy, and take breaks when you need them.',
      ].join('\n\n'),
    },
    {
      slug: 'talking-about-your-disability', kind: 'article', category: 'Relationships', title: 'When and how to talk about your disability', placement: 'guides',
      summary: 'Up front, after a few messages or on the first date: there is no wrong answer.',
      seoTitle: 'When to tell a date about your disability',
      seoDescription: 'Up front, after a few messages, or on the first date: how to talk about your disability with someone new, on your terms.',
      body: [
        'There is no rule for when to bring it up. Some people put it in the first line of their profile. Some wait until they have built a little trust. Both are fine.',
        'Share what matters for the date. You do not owe anyone your medical history. What helps is the practical part: "I use a wheelchair, so let\'s pick somewhere with step-free access."',
        'Questions are normal. Curious questions asked kindly are usually a good sign. Questions that are only about your body, or that feel like a test, are not.',
        'Watch for the red flags. Someone who is only interested in your disability, or who pushes for photos of it, is not looking for you. Report them.',
        'The right person will want to know you, all of you, and will be glad you told them.',
      ].join('\n\n'),
    },
    {
      slug: 'accessible-first-dates', kind: 'article', category: 'Date ideas', title: 'Planning an accessible first date', placement: 'guides',
      summary: 'Ideas that work for different needs, and how to check a place before you go.',
      seoTitle: 'Accessible first date ideas',
      seoDescription: 'First date ideas that work for wheelchair users, Deaf, blind and low vision daters, and people with chronic illness, plus how to check a venue.',
      body: [
        'A good first date is one where you can relax. For many of us that means knowing the place will work before we arrive.',
        'Check ahead. Look for photos of the entrance and restrooms, or call and ask about steps, seating, noise and lighting. Accessibility maps and reviews from other disabled people help.',
        'Quiet and well lit works for most people. A café at an off-peak time, a museum on a weekday, a bookstore, or a park with paved paths.',
        'Short and flexible is kind. Coffee or lunch with an easy exit beats a long dinner when energy is unpredictable.',
        'Video first is fine. A video call before meeting saves travel and energy, and tells you a lot.',
        'Suggest the place yourself if you like. You know what works for you better than anyone.',
      ].join('\n\n'),
    },
    scamGuide(n),
    ...hfriendsArticles(site),
  ];
}

// ---------- DateALittle: warm, for little people and the people who love them ----------

function datealittle(site: Site): Draft[] {
  const n = site.name;
  return [
    {
      slug: HOME_SLUG, kind: 'page', title: site.tagline, placement: 'none',
      summary: 'The friendliest place for little people to date, make friends and meet up. Average-height admirers who come with respect are welcome too.',
      seoTitle: `${n}: Dating for little people and people with dwarfism`,
      seoDescription: 'A warm, verified dating community for little people, people with dwarfism and the people who love them. Free to join, with meetups and events.',
      body: [
        '- Made for little people, by people who care about the community.',
        '- Every member is verified, and fetish accounts are removed.',
        '- Meetups and convention socials, not just messages.',
        '## How it works',
        'Say hello\nVerify your email or phone with a quick code. That keeps bots and scammers out.',
        'Show your sparkle\nAdd a photo, share what you love, and say who you are hoping to meet.',
        'Meet up\nMessage people near you, and see who is going to the next meetup or convention.',
        '## Why people love it here',
        'A real community\nLittle people and average-height members who want to meet them, all in one friendly place.',
        'Events and meetups\nRegional get-togethers, online chats and socials at the big conventions.',
        'Respect is the rule\nTreating anyone as a novelty or a fetish gets you removed. Report anything that feels off.',
        'Private photos, your call\nKeep some photos private and choose exactly who sees them.',
      ].join('\n\n'),
    },
    {
      slug: 'about', kind: 'page', title: `About ${n}`, placement: 'footer',
      summary: `${n} is a dating community for little people and the people who love them.`,
      seoTitle: `About ${n}`, seoDescription: 'Why DateALittle exists: a friendly, respectful place for little people to date and make friends.',
      body: [
        `${n} has been bringing little people together for years. It is a place to date, make friends and meet up, without having to explain yourself first.`,
        'Members include people with achondroplasia and the many other forms of dwarfism, and average-height people who want to date them. Everyone is welcome who comes with respect.',
        'Every member verifies an email address or phone number before they can browse, and our team removes anyone who treats stature as a novelty or a fetish.',
        `${n} is part of the WhatBox network of niche dating communities.`,
      ].join('\n\n'),
    },
    {
      slug: 'faq', kind: 'page', title: 'Common questions', placement: 'footer',
      summary: 'Answers to what people ask most.',
      seoTitle: `${n} questions: who can join, cost and privacy`,
      seoDescription: 'Is DateALittle free? Can average-height people join? Answers to the questions people ask most.',
      body: [
        `Is ${n} free?\nYes. Joining, browsing and messaging are free.`,
        'Can average-height people join?\nYes, if they are here to meet someone, not to gawk. Fetish and novelty accounts are removed.',
        'Do I have to share my stature?\nYou choose: little person, short stature, average height, or "Prefer not to say". Naming your type of dwarfism is optional.',
        'Who will I see when I browse?\nLittle people and people with short stature, by default. Tick "Include average-height members" in the filters to see everyone.',
        'Can anyone see my profile without an account?\nOnly if you turn on a public teaser in your settings. It is off by default.',
        'How do events work?\nMembers can see upcoming meetups and say they are going. Exact addresses are only shared with people who RSVP.',
      ].join('\n\n'),
    },
    safetyTips(n, ['If you are meeting someone you only know online, a group meetup or a convention social is a great low-pressure first step.']),
    guidelines(n, `${n} is for little people, people with short stature, and the people who want to date them. These guidelines keep it that way.`, [
      'Be here for the person\nAverage-height members are welcome when they come to meet someone, not to gawk. Treating stature as a novelty, a fetish or a bucket-list item gets an account removed.',
      'Be honest about yourself\nAnswer stature and height truthfully. Our team takes a second look at profiles whose answers do not add up.',
      'One person per profile\nProfiles are for individuals who want to date or make friends. Couples looking for a "third", and profiles shared by a couple, are not allowed. What adults do in their own lives is their business, but recruiting for it here is not.',
      'Keep it respectful\nNo slurs, including the "m-word". Questions about someone\'s condition, height or medical history wait until they invite them.',
    ]),
    privacy(n, site.settings.billingDescriptor, 'Personal details. Anything you share about your stature or health is only shown to signed-in members, only if you choose to show it, and it is never used for advertising.'),
    terms(n),
    {
      slug: 'dating-as-a-little-person', kind: 'article', category: 'Getting started', title: 'Dating as a little person', placement: 'guides',
      summary: 'Writing a profile that sounds like you, and finding people worth your time.',
      seoTitle: 'Dating as a little person: tips that actually help',
      seoDescription: 'Advice for little people and people with dwarfism on online dating: your profile, your photos and spotting people worth your time.',
      body: [
        'Dating as a little person can mean a lot of stares and a lot of strange questions. Here, you can skip most of that.',
        'Lead with your personality. Your height is the least interesting thing about you. Write about what you love, what makes you laugh and what you are looking for.',
        'Use recent, clear photos. A smiling close-up and a full-length photo doing something you enjoy tell people far more than a filtered selfie.',
        'Know what you want. Dating another little person, dating an average-height partner, or open to both: say so, and save everyone time.',
        'Trust your gut. Someone who only wants to talk about your size, or who calls you "cute" in a way that feels off, is not the one. Report them and move on.',
      ].join('\n\n'),
    },
    {
      slug: 'dating-someone-with-dwarfism', kind: 'article', category: 'Relationships', title: 'Dating someone with dwarfism: a guide for average-height partners', placement: 'guides',
      summary: 'How to be a great date, and the questions to leave at home.',
      seoTitle: 'Dating someone with dwarfism: advice for average-height partners',
      seoDescription: 'Respectful advice for average-height people dating a little person: what to do, what not to ask, and how to handle other people\'s stares.',
      body: [
        'If you are average height and want to date a little person, welcome. A few things will make you a much better date.',
        'See the person, not the height. Ask about their work, their friends, their favorite food. The same things you would ask anyone.',
        'Skip the medical questions. How tall are you, what is your condition called, can you have kids: if they want to share, they will.',
        'Plan practical, not patronizing. A table instead of high bar stools is thoughtful. Offering to lift, carry or order for them is not, unless they ask.',
        'Handle the stares together. People will look. Your job is to stay relaxed and keep the focus on your date, not on the strangers.',
        'Never treat it as a novelty. People who are here for the novelty are removed, and members talk to each other.',
      ].join('\n\n'),
    },
    {
      slug: 'meetups-and-conventions', kind: 'article', category: 'Events', title: 'Meeting members at meetups and conventions', placement: 'guides',
      summary: 'Why so many couples here met in person first, and how to make the most of the next event.',
      seoTitle: 'Little people meetups and conventions: how to make the most of them',
      seoDescription: 'Regional meetups and national conventions are where many little people meet partners and friends. How to find events and enjoy them.',
      body: [
        'Many couples in the little people community met at a regional meetup or a national convention. It is easier to click when you are already in a room full of people who get it.',
        `Find the next event. ${n} lists upcoming meetups, online chats and convention socials. Tap "Going" to see who else will be there.`,
        'Say hello online first. A quick message before the event means a familiar face when you arrive.',
        'Go with friends. Groups are fun, take the pressure off and make it easy to meet friends of friends.',
        'Stay safe. Event addresses are only shared with members who RSVP, and the usual safety tips still apply: your own way home and a friend who knows where you are.',
      ].join('\n\n'),
    },
    scamGuide(n),
    ...datealittleArticles(site),
  ];
}

// ---------- SwingAndScore: adult, for couples and singles in the lifestyle ----------
// Everything public stays safe for work: frank words, no explicit descriptions, no member photos.

function swingandscore(site: Site): Draft[] {
  const n = site.name;
  return [
    {
      slug: HOME_SLUG, kind: 'page', title: site.tagline, placement: 'none',
      summary: 'Meet couples and singles in the swinger lifestyle near you. Verified adults, couple profiles built for two, and private photos you control.',
      seoTitle: `${n}: Swingers dating for couples and singles`,
      seoDescription: 'A swingers site for couples and singles: verified adults 18+, real couple profiles for two people, private photos you control. Free to join.',
      body: [
        '- Couple profiles built for two: each of you, your own details.',
        '- Verified adults only. Scammers and fakes are removed.',
        '- Private photos stay private until you say yes.',
        '## How it works',
        'Join as a couple or single\nVerify your email or phone with a quick code. Couples share one account, with details for each of you.',
        'Say what you are into\nNew and curious or experienced, soft swap or full swap, host or travel. Clear expectations up front save everyone time.',
        'Meet on your terms\nBrowse couples and singles near you, message the ones who fit, and share private photos only with people you approve.',
        '## Why members choose it',
        'Built for couples\nNo more one-person profiles shared by two. Each partner has their own age, height, body type and orientation.',
        'Consent is the rule\nEveryone in every photo is an adult who agreed to it. No means no, and changing your mind is always fine.',
        'Discreet by design\nProfiles are never shown to search engines or visitors, and the site name never appears on your statement.',
        'Real people\nEvery member verifies before they can browse, and our team reviews photos before anyone sees them.',
      ].join('\n\n'),
    },
    {
      slug: 'about', kind: 'page', title: `About ${n}`, placement: 'footer',
      summary: `${n} is a community for couples and singles in the swinger lifestyle.`,
      seoTitle: `About ${n}`, seoDescription: `Why ${n} exists: a respectful, verified place for couples and singles in the lifestyle to meet.`,
      body: [
        `${n} is for adults in the swinger lifestyle: couples of every combination, and the single women and men they want to meet.`,
        'It is built around a few simple ideas. Couples get real couple profiles. Everyone is a verified adult. Photos are reviewed before anyone sees them, and private photos are shared only with members you approve.',
        `${n} is run by WhatBox, LLC, and is only available on the web, never in an app store. You must be 18 or older to use it.`,
      ].join('\n\n'),
    },
    {
      slug: 'faq', kind: 'page', title: 'Common questions', placement: 'footer',
      summary: 'Answers to what people ask most.',
      seoTitle: `${n} questions: couples, singles, privacy and cost`,
      seoDescription: `Is ${n} free? How do couple profiles work? Who can see my photos? Answers to the questions people ask most.`,
      body: [
        `Is ${n} free?\nYes. Joining, browsing and messaging are free right now.`,
        'How do couple profiles work?\nOne account holds both of you, in any combination. Each of you adds your own age, gender, height, body type and orientation. You share the About us and what you are into.',
        'Can singles join?\nYes. Single women and single men are welcome, as long as they are respectful and honest about who they are.',
        'Who can see our profile?\nOnly verified, signed-in members. Profiles are never shown to visitors or search engines.',
        'Who can see our private photos?\nOnly members you approve, one by one. You can take access away at any time.',
        'Can I hide explicit photos?\nYes. Every member can choose not to see photos marked explicit.',
        `Is there an app?\nNo. ${n} is only on the web, and it works well on your phone's browser.`,
        `What shows on my bank statement?\nIf you ever upgrade, the charge appears as "${site.settings.billingDescriptor}". The site name never appears.`,
      ].join('\n\n'),
    },
    {
      slug: 'consent', kind: 'page', title: 'Consent and photos', placement: 'footer',
      summary: 'The rules for photos, and how to report one that should not be here.',
      seoTitle: `Consent and photo rules | ${n}`,
      seoDescription: `How ${n} handles photos: adults only, everyone pictured agreed, reviewed before they show, and fast removal on request.`,
      body: [
        `Every photo on ${n} must show only adults, 18 or older, who agreed to the photo being taken and to it being posted here.`,
        'When you add a photo marked explicit, you confirm that everyone in it is an adult and agreed to it. We keep a record of that confirmation.',
        'Explicit photos can only be private photos. They are reviewed by our team before anyone sees them, and only members you approve can view them.',
        'Never post a photo of anyone who did not agree to it, a photo taken without someone knowing, or a photo that is not yours.',
        'Is a photo of you here without your consent, or does a photo show someone under 18? Use our [report form](/report-content). You do not need an account. We remove reported photos while we look into them.',
      ].join('\n\n'),
    },
    safetyTips(n, [
      'Agree on your boundaries as a couple before you meet anyone, and agree on a signal to leave.',
      'Meet for a drink first, with no expectations. Chemistry in person matters more than chat.',
      'Talk about safer sex and testing before anything happens, not in the moment.',
    ]),
    guidelines(n, `${n} is for adults in the swinger lifestyle. These guidelines keep it fun, safe and respectful.`, [
      'Adults only\nEveryone on the site, and everyone in every photo, must be 18 or older.',
      'Consent, always\nNo means no, maybe means no, and anyone can change their mind at any time. Pressuring anyone gets an account removed.',
      'Be honest\nSingle or couple, ages, photos: all must be real and current. A couple profile must be both of you, and both of you must agree to it.',
      'No paid meetups\nNo escorting, no "generous" arrangements, no asking for or offering money or gifts for a meetup. These accounts are removed.',
      'Respect boundaries\nRespect what a profile says they are and are not into. A polite "no thanks" is the end of the conversation.',
      'Photos you have the right to share\nOnly photos of yourself, or of you and a partner who agreed. Explicit photos go in private photos only.',
    ]),
    privacy(n, site.settings.billingDescriptor, 'Discretion. Profiles and photos are only shown to signed-in members, never to visitors or search engines. Emails and texts from us never mention the lifestyle.'),
    {
      slug: 'terms', kind: 'page', title: 'Terms of service', placement: 'footer',
      summary: 'The rules for using the site.',
      seoTitle: `Terms of service | ${n}`,
      seoDescription: `The rules for using ${n}.`,
      body: [
        `By creating an account on ${n} you agree to these terms. ${n} is run by WhatBox, LLC.`,
        'You must be 18 or older, and old enough to view adult content where you live. On a couple profile, both people must be 18 or older and both must agree to the profile.',
        'The information in your profile must be true and about you (or both of you).',
        'Be respectful. No harassment, threats or pressure. No asking members for money. No escorting or paid meetups. No advertising or recruiting for other services.',
        'Only post photos you have the right to share, of adults who agreed to them. Explicit photos must be marked explicit and kept private.',
        'We may pause messages for review, remove content, or close accounts that break these rules or put members at risk.',
        'Joining is free. If you buy an upgrade, it renews until you cancel, and you can cancel any time from your settings.',
        'The service is provided as is. Please follow our safety tips and use good judgment when meeting anyone.',
      ].join('\n\n'),
    },
    scamGuide(n),
    ...swingandscoreArticles(site),
  ];
}

// ---------- Player2Dating: mainstream, for gamers ----------
// Gamer tags are contact details here, so the public pages say plainly how they are handled.

function player2dating(site: Site): Draft[] {
  const n = site.name;
  const list: Draft[] = [
    {
      slug: HOME_SLUG, kind: 'page', title: site.tagline, placement: 'none',
      summary: 'Meet gamers near you who love what you love. Couch co-op, raid nights or a board game café: find someone to play life with.',
      seoTitle: `${n}: Gamer dating for gamers looking for their player 2`,
      seoDescription: 'A dating site for gamers. Match on platforms, genres and how you play, with verified members and private photos you control. Free to join.',
      body: [
        '- Match on what you play: platforms, genres and play style.',
        '- Every account is verified by email or phone before it can browse.',
        '- Your gamer tag stays private until you choose to share it.',
        '## How it works',
        'Verify\nConfirm your email or phone with a one-time code. It keeps out bots and most scammers before they reach anyone.',
        'Build your profile\nAdd where you play, your favorite genres and games, and a photo that shows the real you.',
        'Find your player 2\nSearch by platform, genre and distance, send a like, and start a conversation when it feels right.',
        '## Why gamers choose it',
        'Everyone here plays\nNo explaining your hobby. Gaming is the point, not a red flag.',
        'Filters that get it\nFind people who play on the same platforms, love the same genres, or play as often as you do.',
        'Gamer tags kept private\nTags, usernames and invite links stay hidden until you both choose to share, so nobody gets your friends list before you are ready.',
        'Real people\nVerified sign-ups and a moderation team that reviews scam and spam reports.',
      ].join('\n\n'),
    },
    {
      slug: 'about', kind: 'page', title: `About ${n}`, placement: 'footer',
      summary: `${n} is a dating community for gamers.`,
      seoTitle: `About ${n}`, seoDescription: `Why ${n} exists: a friendly, verified place for gamers to meet someone who gets it.`,
      body: [
        `${n} is for people who game, on any platform, at any skill level, and for anyone who wants a partner who does.`,
        'Competitive or casual, PC or handheld, video games or tabletop: everyone is welcome. What matters is that you are kind, honest and here to meet people.',
        `${n} is run by WhatBox, LLC, which runs a small network of dating communities for people with something in common.`,
      ].join('\n\n'),
    },
    {
      slug: 'faq', kind: 'page', title: 'Common questions', placement: 'footer',
      summary: 'Answers to what people ask most.',
      seoTitle: `${n} questions: cost, gamer tags, privacy and more`,
      seoDescription: `Is ${n} free? Can I share my gamer tag? Who can see my profile? Answers to the questions gamers ask most.`,
      body: [
        `Is ${n} free?\nYes. Joining, browsing and messaging are free right now.`,
        'Do I have to be a hardcore gamer?\nNo. Casual players, board gamers and people who just want a partner who games are all welcome.',
        'Can I put my gamer tag on my profile?\nNo. Gamer tags, usernames, friend codes and stream links are contact details, so they stay off profiles. In messages they stay hidden until you both choose to share.',
        'Can I search by platform or genre?\nYes. Filter by where people play, the genres they love and how often they play.',
        'Who can see my profile?\nOnly verified, signed-in members, unless you turn on a public teaser in your settings. It is off by default.',
        'Why do you need my email or phone?\nTo send a one-time code that proves you are a real person. It is never shown to other members.',
      ].join('\n\n'),
    },
    safetyTips(n, [
      'Treat your gamer tag like a phone number. Share it only once you trust someone.',
      'Never share passwords, sign-in codes or account recovery details, and ignore links to "free items" or giveaways.',
    ]),
    guidelines(n, `${n} is for gamers who want to meet someone. These guidelines keep it friendly and safe.`, [
      'Be yourself\nUse your own current photos, your real age and a profile that is about you. One person per profile.',
      'No gamer tags or links on your profile\nGamer tags, platform IDs, friend codes, voice chat usernames, stream channels and invite links are contact details. Keep them out of your profile and photos. In messages they stay hidden until you both choose to share.',
      'No promotion\nNo advertising streams, channels, servers, giveaways, boosting or account sales.',
      'Be a good sport\nNo harassment, hate, threats or trash talk aimed at members. A polite "no thanks" ends the conversation.',
      'No money or items\nNo asking for or offering money, gift cards, game currency or items.',
    ]),
    privacy(n, site.settings.billingDescriptor, ''),
    terms(n),
    scamGuide(n),
    ...player2datingArticles(site),
  ];
  return list.map((d) => ({ ...d, body: d.body.replace(/\n\n\n\n/g, '\n\n') }));
}

// ---------- Any other site: neutral starting text ----------

function generic(site: Site): Draft[] {
  const n = site.name;
  const list: Draft[] = [
    {
      slug: 'about', kind: 'page', title: `About ${n}`, placement: 'footer',
      summary: `${n} is ${site.audience.toLowerCase()}.`,
      seoTitle: `About ${n}`, seoDescription: `${site.audience}. Verified members, private photos you control.`,
      body: `${n} is ${site.audience.toLowerCase()}. It is part of the WhatBox network of niche dating communities.\n\nEvery member verifies an email address or phone number before they can browse, and our safety team reviews flagged messages and photos.`,
    },
    {
      slug: 'faq', kind: 'page', title: 'Common questions', placement: 'footer', summary: 'Answers to what people ask most.',
      body: `Is ${n} free?\nYes. Joining, browsing and messaging are free.\n\nCan anyone see my profile without an account?\n${site.settings.mode === 'sensitive' ? 'No. Profiles are only visible to verified, signed-in members.' : 'Only if you turn on a public teaser in your settings. It is off by default.'}\n\nWhy do you need my email or phone?\nTo send a one-time code that proves you are a real person. It is never shown to other members.`,
    },
    safetyTips(n),
    privacy(n, site.settings.billingDescriptor, ''),
    terms(n),
    scamGuide(n),
  ];
  return list.map((d) => ({ ...d, body: d.body.replace(/\n\n\n\n/g, '\n\n') }));
}

/** The starter pages for a site. */
export function starterPages(site: Site, now: Date): ContentPage[] {
  const at = now.toISOString();
  const drafts = site.slug === 'afterh' ? afterh(site) : site.slug === 'hfriends' ? hfriends(site) : site.slug === 'datealittle' ? datealittle(site) : site.slug === 'swingandscore' ? swingandscore(site) : site.slug === 'player2dating' ? player2dating(site) : generic(site);
  return drafts.map((d) => page(d, at));
}

/**
 * Adds each policy paragraph once to an existing Privacy/Terms page (e.g. pages created before the paragraph
 * existed, or edited by an admin). Additive only: it never changes other text, and once a key is recorded in
 * site.policyNotices it is never added again, so an admin who removes or rewords it keeps their version.
 */
export async function addPolicyNotices(
  site: Site, repo: { listPages(): Promise<ContentPage[]>; savePage(p: ContentPage): Promise<void> }, now: Date,
): Promise<string[]> {
  const done = new Set(site.policyNotices ?? []);
  const pages = new Map((await repo.listPages()).map((p) => [p.slug, p]));
  const wrote: string[] = [];
  const keys = new Set(POLICY_NOTICES.map((x) => x.key));
  for (const key of keys) {
    if (done.has(key)) continue;
    for (const n of POLICY_NOTICES.filter((x) => x.key === key)) {
      const p = pages.get(n.slug);
      if (!p || p.body.includes(n.marker)) continue;
      await repo.savePage({ ...p, body: `${p.body.trimEnd()}\n\n${n.text}`, updatedAt: now.toISOString() });
      wrote.push(n.slug);
    }
    done.add(key);
  }
  site.policyNotices = [...done].sort();
  return wrote;
}

/**
 * Adds the starter pages a site doesn't have yet. Safe to run on every deploy:
 * - a page an admin edited is never touched (an unedited old placeholder page is replaced)
 * - a page added before (listed in site.starterPages) is never added again, so admin deletions stick
 * Returns the slugs it wrote; the caller saves the site if site.starterPages changed.
 */
export async function addStarterPages(
  site: Site, repo: { listPages(): Promise<ContentPage[]>; savePage(p: ContentPage): Promise<void> }, now: Date,
): Promise<string[]> {
  const existing = new Map((await repo.listPages()).map((p) => [p.slug, p]));
  const done = new Set(site.starterPages ?? []);
  const wrote: string[] = [];
  for (const p of starterPages(site, now)) {
    const cur = existing.get(p.slug);
    const replace = cur && isPlaceholderPage(cur);
    if (cur && !replace) { done.add(p.slug); continue; }
    if (!cur && done.has(p.slug)) continue;
    await repo.savePage(p);
    done.add(p.slug);
    wrote.push(p.slug);
  }
  site.starterPages = [...done].sort();
  return wrote;
}
