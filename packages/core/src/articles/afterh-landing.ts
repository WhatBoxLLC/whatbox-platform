// AfterH search landing pages: the home page copy, the FAQ and one page per search intent
// ("herpes dating", "herpes singles", "HSV-2 dating"...). Each page answers a different question, so none of them is
// a copy of another (Google demotes near-duplicate "doorway" pages). Every page says plainly that there is no cure.
// No member counts and no member profiles, ever: AfterH is a sensitive site.
import type { PageDraft } from '../content';
import type { Site } from '../types';

const HOME_SLUG = 'home';

const landing = (d: Omit<PageDraft, 'kind' | 'placement'>): PageDraft => ({ kind: 'page', placement: 'landing', ...d, body: dedent(d.body) });

function dedent(body: string) {
  const lines = body.replace(/^\n+|\s+$/g, '').split('\n');
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => /^ */.exec(l)![0].length));
  return lines.map((l) => l.slice(indent)).join('\n');
}

/** The AfterH home page and FAQ as they read before the search update. A prod page still exactly like this is upgraded. */
export function afterhLegacyHomeAndFaq(site: Site): PageDraft[] {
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
  ];
}

/** Home and FAQ with the Dec 12 2026 "here for friends" lines (Jeff: AfterH as a social place, not only dating). */
export function afterhHomeAndFaq(site: Site): PageDraft[] {
  const [home, faq] = afterhHomeAndFaqV1(site);
  const friends = dedent(`
    ## Here for friends, not dating?

    That works too. Plenty of members come for the community: local groups, events and people who understand, whether they are single, partnered or married. Turn on "Hide my profile from Dating" in your settings and you won't show up in Browse or Discover, while your local group and its events still work as usual.
  `);
  const friendsFaq = [
    'Can I join just to make friends?',
    `Yes. Single, partnered, married or just not looking, you are welcome here for the community. Turn on "Hide my profile from Dating" in Settings: you won't appear in Browse or Discover, and you can still join your local group and its events.`,
  ].join('\n');
  const at = faq.body.indexOf('\n\nCan anyone see my profile');
  return [
    { ...home, body: home.body.replace('## Private by design', `${friends}\n\n## Private by design`) },
    { ...faq, body: at < 0 ? faq.body : `${faq.body.slice(0, at)}\n\n${friendsFaq}${faq.body.slice(at)}` },
  ];
}

/** Home and FAQ as first published (kept so an unedited copy on a live site is brought up to date). */
export function afterhHomeAndFaqV1(site: Site): PageDraft[] {
  const n = site.name;
  const bd = site.settings.billingDescriptor;
  return [
    {
      slug: HOME_SLUG, kind: 'page', title: 'Private herpes dating for HSV singles', placement: 'none',
      summary: `${n} is a herpes dating site for people living with HSV-1 or HSV-2. Everyone here understands, so you can skip the disclosure worry and get to the good part: meeting someone who gets it.`,
      seoTitle: `Herpes Dating Site for HSV Singles | ${n}`,
      seoDescription: `${n} is a private herpes dating site for HSV-1 and HSV-2 singles. Free to join and message, verified members, no public profiles, discreet billing.`,
      body: dedent(`
        - Free to join, browse and message.
        - No public profiles. Members are only visible after you sign in.
        - Every account is verified by email or phone before it can browse.
        - Discreet billing name and private photos you control.

        ## How it works

        Verify
        Confirm your email or phone with a one-time code. It keeps out bots and most scammers before they reach anyone.

        Make a profile
        Share as much or as little as you like. Add a main photo, up to six public photos and up to six private ones.

        Connect
        Browse herpes singles near you, send a like, and start a conversation when it feels right.

        ## Herpes dating without the hard conversation

        Telling a new partner you have herpes is the part most people dread. On ${n}, that conversation is already over before the first message. Everyone here lives with HSV-1 or HSV-2, so you can talk about music, food and what a good weekend looks like instead.

        You are in very large company. The World Health Organization estimates that about two in three people under 50 carry HSV-1, and about one in eight adults aged 15 to 49 carry HSV-2. Most of them are dating, falling in love and building families. Read [Herpes facts](/herpes-facts) for the numbers.

        There is no cure for herpes yet, and anyone who sells you one is not telling the truth. Daily medicine, timing and condoms make it very manageable, and dating someone who already has the same type takes most of the worry away. See [Dating someone who also has herpes](/dating-someone-who-also-has-herpes).

        ${n} is built for privacy first. Profiles never appear in Google or anywhere outside the site, members verify before they can browse, and you decide who sees your private photos. If you upgrade, your statement shows "${bd}", not the site name.

        ## Private by design

        Hidden from search engines
        Profiles live behind sign-in. Search engines only see these public pages.

        Private photos, your call
        Members ask to see them. You approve, and you can revoke access any time.

        Scam screening
        Messages are checked for money requests, off-site contact pushes and copy-paste spam.

        Discreet billing
        If you upgrade, your statement shows "${bd}", not the site name.

        ## Find your people

        - [Herpes dating](/herpes-dating): how dating with herpes works, and where to start
        - [Herpes singles](/herpes-singles): meeting HSV singles near you, online and in person
        - [Herpes dating near me](/herpes-dating-near-me): pages for every US state and 25 big cities
        - [HSV-1 dating](/hsv-1-dating) and [HSV-2 dating](/hsv-2-dating): what each type means for dating
        - [Free herpes dating site](/free-herpes-dating-site): what is free on ${n}, and what an upgrade adds
        - [Herpes dating app](/herpes-dating-app): ${n} on your phone
        - [Comparing herpes dating sites](/positive-singles-alternative): questions to ask before you join any site
      `),
    },
    {
      slug: 'faq', kind: 'page', title: 'Common questions', placement: 'footer',
      summary: 'Answers to what people ask most about herpes dating on AfterH.',
      seoTitle: `Herpes dating questions: cost, privacy and safety | ${n}`,
      seoDescription: `Is ${n} a free herpes dating site? Can anyone see my profile? Is there a cure? Answers to what people ask most about herpes dating here.`,
      body: `
        Is ${n} a free herpes dating site?
        Yes. Joining, browsing and messaging are free, and you can always reply to messages for free. Optional upgrades add extra sorting and see who viewed or liked you. See [Free herpes dating site](/free-herpes-dating-site).

        Who is ${n} for?
        Singles living with HSV-1 or HSV-2 who want to date, make friends or find a long-term partner without the disclosure worry.

        Can anyone see my profile without an account?
        No. Profiles are only visible to verified, signed-in members, and they never appear in search engines.

        Do I have to share my status or type?
        No. You choose what to show on your profile, including "Prefer not to say".

        Is there a cure for herpes?
        No. There is no cure and no approved vaccine yet. Medicine controls outbreaks well and lowers the chance of passing herpes on. See [Is there a cure for herpes?](/is-there-a-cure-for-herpes)

        Why do you need my email or phone?
        To send a one-time code that proves you are a real person. It is never shown to other members.

        How do you keep scammers out?
        Every member verifies first, and messages that ask for money, gift cards or crypto, or push you to another app, are paused for review. See [Spotting romance scams](/spotting-romance-scams).

        What shows on my bank statement?
        "${bd}", never the site name.

        Is there an app?
        ${n} works in any phone browser today, and you can add it to your home screen. See [Herpes dating app](/herpes-dating-app).
      `.split('\n').map((l) => l.trim()).join('\n').replace(/^\n+|\s+$/g, ''),
    },
  ];
}

export function afterhLandingPages(site: Site): PageDraft[] {
  const n = site.name;
  return [
    landing({
      slug: 'herpes-dating', category: 'Herpes dating', title: 'Herpes dating: how it works and where to start',
      summary: `Dating with herpes is common, normal and very possible. Here is how it works, and how ${n} makes it easier.`,
      seoTitle: `Herpes Dating: A Private Site for HSV-1 and HSV-2 Singles | ${n}`,
      seoDescription: 'Herpes dating, explained: how dating with HSV works, where to meet people who understand, and how to stay private and safe. Free to join.',
      related: ['herpes-singles', 'hsv-2-dating', 'free-herpes-dating-site'],
      body: `
        Herpes dating simply means dating when you live with herpes, often with other people who have it too. It is far more common than most people think, and it is how a lot of people with HSV find relationships that feel easy.

        ## Why people choose a herpes dating site
        - **No disclosure anxiety.** Everyone already knows, so the hardest conversation is over before it starts.
        - **Less worry about passing it on**, especially with someone who has the same type.
        - **People who get it.** Members have been through the diagnosis, the stigma and the first awkward talk.

        You can still date anyone you like, of course. Many people use ${n} alongside mainstream apps. When you date outside the community, our [disclosure scripts](/herpes-disclosure-scripts) help.

        ## How ${n} works
        1. **Verify** your email or phone with a one-time code. It keeps bots and most scammers out.
        2. **Make a profile** about everything except herpes: what makes you laugh, what a good Sunday looks like, what you want next.
        3. **Browse and connect** with herpes singles near you, send a like, and message when it feels right.

        Joining, browsing and messaging are free.

        ## Private by design
        Profiles never appear in Google and are only visible to verified members who are signed in. Private photos are shown only to people you approve. If you upgrade, your statement shows a discreet name, not the site name.

        ## The health side, briefly
        Herpes is caused by HSV-1 or HSV-2, and most adults carry at least one type. There is no cure yet, but daily medicine, avoiding contact during outbreaks and using condoms each lower the risk to a partner. Read [How to lower the risk of passing on herpes](/reducing-herpes-transmission) and [Herpes facts](/herpes-facts).

        ## Common questions

        Is herpes dating only for people with genital herpes?
        No. Members have genital or oral herpes, HSV-1 or HSV-2. You choose what to share.

        Can two people with herpes give it to each other?
        If you have the same type, reinfection with that type is very unlikely. With different types, the usual precautions still apply. See [Dating someone who also has herpes](/dating-someone-who-also-has-herpes).

        Is ${n} safe?
        Every member verifies first, messages asking for money are paused for review, and you can report anyone privately. See our [safety tips](/safety-tips).
      `,
    }),
    landing({
      slug: 'herpes-singles', category: 'Herpes singles', title: 'Meet herpes singles near you',
      summary: 'Where HSV singles meet: online, at local groups and in person, without having to explain.',
      seoTitle: `Herpes Singles: Meet HSV Singles Near You | ${n}`,
      seoDescription: 'Meet herpes singles near you. Browse verified HSV-1 and HSV-2 singles by distance, join local groups and events, and date without the disclosure worry.',
      related: ['herpes-dating', 'finding-herpes-support-groups', 'writing-your-afterh-profile'],
      body: `
        Herpes singles are everywhere: your city, your gym, probably your office. Most just keep it private. ${n} is where they can be open about it, with people who understand.

        ## Finding herpes singles near you
        On ${n}, you set your city or postal code and see members by distance. We never ask for or show a street address. Filters for age, what someone is looking for, and more help you narrow it down.

        ## Beyond the app
        - **Your state or city.** See [herpes dating near me](/herpes-dating-near-me) for local pages.
        - **Local social groups.** Many cities have private herpes social groups: potlucks, game nights, hikes. They are hard to find because members keep them quiet. See [Finding herpes support groups and social groups near you](/finding-herpes-support-groups).
        - **Events.** Members can post meetups and say they are going. Exact addresses are only shared with people who RSVP.
        - **Friends first.** Not every connection has to be a date. Say on your profile if you are open to friendship.

        ## What makes a good profile
        Write about everything except herpes. Specifics beat generalities: "trying every taco place in town" says more than "I like food". A clear, recent photo gets far more replies, and you can keep some photos private. See [Writing a dating profile when you have herpes](/writing-your-afterh-profile).

        ## Staying private
        Use a username that is not your real name, pick photos that are not on your public social media, and keep the chat on the site until you trust someone. Our [privacy guide](/privacy-when-dating-with-herpes) has more.

        ## A note on health
        There is no cure for herpes yet. Medicine, timing and condoms keep it very manageable, and many couples where both partners have herpes never worry about it again.

        ## Common questions

        Are herpes singles only looking for something serious?
        Members want all kinds of things: long-term partners, dating, friendship. Profiles say what each person is looking for.

        Do I have to say which type I have?
        No. Sharing your type helps some members, but it is always optional.

        Can I meet herpes singles if I live in a small town?
        Yes. Widen your distance filter, and look at members in the nearest city. Many members are happy to travel for the right person.
      `,
    }),
    landing({
      slug: 'hsv-1-dating', category: 'HSV-1 dating', title: 'HSV-1 dating: what it means for you',
      summary: 'Oral or genital, HSV-1 is extremely common. Here is what it means when you date.',
      seoTitle: `HSV-1 Dating: Oral and Genital HSV-1 Singles | ${n}`,
      seoDescription: 'Dating with HSV-1, oral or genital: how common it is, how it differs from HSV-2, what to tell partners and where to meet HSV-1 singles.',
      related: ['hsv-2-dating', 'genital-hsv-1', 'herpes-disclosure-scripts'],
      body: `
        HSV-1 is the most common type of herpes in the world. The World Health Organization estimates that about two in three people under 50 have it, usually as cold sores, and a growing share of genital herpes is HSV-1 too.

        ## Oral HSV-1
        Most people with oral HSV-1 got it in childhood, and many never think of it as "herpes". It still matters for dating because it can pass to a partner's genitals through oral sex, especially during a cold sore.

        ## Genital HSV-1
        Genital HSV-1 usually comes back less often and sheds less often without symptoms than genital HSV-2. Many people have few or no outbreaks after the first year. Read [Genital HSV-1: what is different](/genital-hsv-1).

        ## Dating with HSV-1
        - **Partners who already have HSV-1** are much less likely to catch it again, and most adults already do.
        - **Disclose before sexual contact.** The talk is often easier than people fear, because HSV-1 is so common. Our [disclosure scripts](/herpes-disclosure-scripts) help.
        - **Lower the risk** with timing, condoms and, if your doctor suggests it, daily medicine. See [How to lower the risk](/reducing-herpes-transmission).

        ## There is no cure, yet
        There is no cure or approved vaccine for HSV-1 or HSV-2. Treatment controls it well. See [Is there a cure for herpes?](/is-there-a-cure-for-herpes)

        ## Meeting HSV-1 singles on ${n}
        You can share your type on your profile, or keep it private. Many members with HSV-1 date members with HSV-2 and vice versa. They just talk about it openly, which is exactly what ${n} makes easy.

        ## Common questions

        Is HSV-1 the same as a cold sore?
        Cold sores are usually caused by HSV-1, but HSV-1 can also cause genital herpes.

        Do I need to tell a partner about oral HSV-1?
        It is kind to, especially before oral sex, and essential if you have a cold sore at the time.

        Can a blood test tell me if my HSV-1 is oral or genital?
        No. Only a swab of a sore can show where it is. See [Herpes testing explained](/herpes-testing).
      `,
    }),
    landing({
      slug: 'hsv-2-dating', category: 'HSV-2 dating', title: 'HSV-2 dating: love and relationships with genital herpes',
      summary: 'HSV-2 is common, manageable and no barrier to a great relationship. Here is how dating with it works.',
      seoTitle: `HSV-2 Dating: Meet HSV-2 Positive Singles | ${n}`,
      seoDescription: 'Dating with HSV-2: what to know about outbreaks, shedding and partners, how to disclose, and where to meet other HSV-2 singles privately.',
      related: ['hsv-1-dating', 'suppressive-therapy', 'dating-someone-who-also-has-herpes'],
      body: `
        About one in eight adults aged 15 to 49 worldwide has HSV-2, according to the World Health Organization, and most do not know it. If you have been diagnosed, you are one of the people who knows, and that makes you a safer partner, not a worse one.

        ## What HSV-2 means day to day
        Outbreaks are usually worst in the first year and become shorter and rarer over time. Daily antiviral medicine prevents most outbreaks for many people. See [Daily suppressive therapy](/suppressive-therapy) and [Managing outbreaks](/managing-herpes-outbreaks).

        ## Dating someone without herpes
        It is very possible, and many couples do it for years without passing it on. What helps:
        - avoiding sex during outbreaks and warning signs
        - daily medicine, which in one large study cut transmission roughly in half
        - condoms, which lower the risk further

        Read [How to lower the risk of passing on herpes](/reducing-herpes-transmission).

        ## Dating someone who also has HSV-2
        If you both have HSV-2, you will generally not catch it again from each other. For many members, that is a huge relief. See [Dating someone who also has herpes](/dating-someone-who-also-has-herpes).

        ## There is no cure, yet
        There is no cure and no approved vaccine for HSV-2. Research continues, and we track it honestly in [Herpes vaccine and cure research](/herpes-vaccine-and-cure-research).

        ## Meeting HSV-2 singles on ${n}
        Share your type on your profile if you like, and filter for what matters to you. Profiles are only visible to verified, signed-in members, and never appear in search engines.

        ## Common questions

        Can I have children if I have HSV-2?
        Yes. Most people with herpes have healthy pregnancies and babies. See [Herpes and pregnancy](/herpes-and-pregnancy).

        When should I tell someone I have HSV-2?
        Before any sexual contact, usually after a few dates. See [When to tell](/when-to-tell-a-partner-about-herpes).

        Does HSV-2 ever go away?
        The virus stays in the body, but for most people outbreaks become rare over time.
      `,
    }),
    landing({
      slug: 'free-herpes-dating-site', category: 'Free herpes dating site', title: 'A free herpes dating site, honestly explained',
      summary: `What is free on ${n}, what an upgrade adds, and what "free" means on other sites.`,
      seoTitle: `Free Herpes Dating Site: Join and Message Free | ${n}`,
      seoDescription: `${n} is a free herpes dating site: join, browse and message for free, and always reply free. See what upgrades add and what to watch for elsewhere.`,
      related: ['herpes-dating', 'positive-singles-alternative', 'herpes-dating-app'],
      body: `
        Many "free" herpes dating sites let you join for free and then charge you to read or reply to a message. ${n} works differently.

        ## Free on ${n}
        - Join and verify your account
        - Make a full profile with public and private photos
        - Browse members near you and send likes
        - Send messages, and **always reply for free**

        ## What an upgrade adds
        Upgrades are optional. Paid members get extra ways to sort Browse, such as by distance or newest, and can see who viewed or liked them. VIP members' likes and messages are highlighted. Nobody has to pay to have a conversation.

        If you upgrade, your statement shows a discreet name, not the site name, and you can cancel any time from your settings.

        ## What to watch for on any site
        - Can you reply to messages without paying?
        - Are profiles hidden from search engines?
        - Are members verified, and are scam messages screened?
        - Is the member count realistic? Huge numbers often include years of inactive accounts.

        See [Comparing herpes dating sites](/positive-singles-alternative) for more questions to ask.

        ## A reminder on health
        There is no cure for herpes yet, and no product sold online can cure it. Real treatment comes from your doctor, and it works well.

        ## Common questions

        Is ${n} really free?
        Yes. Joining, browsing and messaging are free. Upgrades only add extras.

        Do I need a credit card to join?
        No. You only need an email address or phone number to verify.

        Will ${n} appear on my bank statement?
        Only if you upgrade, and then under a discreet name.
      `,
    }),
    landing({
      slug: 'herpes-dating-app', category: 'Herpes dating app', title: 'A herpes dating app that fits in your pocket',
      summary: `${n} works on any phone today. Here is how to use it like an app, privately.`,
      seoTitle: `Herpes Dating App for HSV Singles | ${n}`,
      seoDescription: `Use ${n} as a herpes dating app on iPhone or Android: add it to your home screen, get messages fast, and keep it private on your phone.`,
      related: ['herpes-dating', 'privacy-when-dating-with-herpes', 'free-herpes-dating-site'],
      body: `
        ${n} is built for phones first. You can use it in any phone browser today, and add it to your home screen so it opens like an app.

        ## Add ${n} to your home screen
        - **iPhone:** open ${n} in Safari, tap the Share button, then "Add to Home Screen".
        - **Android:** open ${n} in Chrome, tap the menu, then "Add to Home screen".

        ## Keeping it private on your phone
        - The name ${n} does not say "herpes", so nothing on your home screen gives it away.
        - Lock your phone, and consider a separate lock for apps you want to keep private.
        - Turn off message previews on your lock screen if others see your phone.

        ## Why a dedicated herpes dating app
        General dating apps make you decide when to disclose with every new match. On ${n}, everyone already knows, so you can just talk. Profiles are only visible to verified, signed-in members, and never appear in search engines.

        ## Store apps
        Apps for the App Store and Google Play are on the way. Until then, the home-screen version has everything the site has.

        ## Health, honestly
        There is no cure for herpes yet. Be wary of apps or ads that promise one. Our [cure facts](/is-there-a-cure-for-herpes) explain what treatment can and cannot do.

        ## Common questions

        Is the ${n} app free?
        Yes. Joining, browsing and messaging are free.

        Will people know what the app is?
        Not from the name. ${n} does not say "herpes" anywhere on your home screen.

        Does it work on tablets and computers too?
        Yes. Your account works on any device.
      `,
    }),
    landing({
      slug: 'positive-singles-alternative', category: 'Compare herpes dating sites', title: 'Comparing herpes dating sites: what to look for',
      summary: 'Looking at Positive Singles, MPWH or other herpes dating sites? Here are the questions that matter, and how AfterH answers them.',
      seoTitle: `Positive Singles and MPWH Alternative for Herpes Dating | ${n}`,
      seoDescription: 'Comparing herpes dating sites like Positive Singles, MPWH and AfterH? The questions that matter: privacy, free messaging, verification, scams and billing.',
      related: ['free-herpes-dating-site', 'herpes-dating', 'privacy-when-dating-with-herpes'],
      body: `
        Positive Singles and MPWH are some of the best-known herpes dating sites, and plenty of people find partners on them. If you are comparing your options, these are the questions worth asking any site, including ours.

        ## Questions to ask any herpes dating site

        Who is it for?
        Some sites cover every STD and HIV. ${n} is only for people living with herpes, HSV-1 or HSV-2, so everyone shares the same experience.

        Are profiles really private?
        Check whether profiles can be found by search engines or seen without an account. On ${n}, profiles are only visible to verified, signed-in members, and never appear in search engines.

        Can you message for free?
        Some sites charge to read or reply. On ${n}, messaging is free, and you can always reply for free.

        Are members verified?
        ${n} verifies every account by email or phone before it can browse.

        Are scammers screened?
        Romance scammers target niche dating sites. On ${n}, messages asking for money, gift cards or crypto, or pushing you to another app, are paused for review.

        What shows on your bank statement?
        ${n} uses a discreet billing name, never the site name.

        How many members are actually active?
        Big totals often count accounts from many years ago. Ask how many people are active near you, not how many ever signed up.

        ## Why people try ${n}
        - Herpes only, no other conditions
        - Free to join, browse and message
        - Private profiles, verified members and scam screening
        - Honest health information: there is no cure for herpes yet, and we say so

        ## Try it for free
        You can join ${n} for free alongside any other site. See how it feels, and stay if it fits.

        Positive Singles and MPWH are trademarks of their owners. ${n} is not affiliated with them.
      `,
    }),
  ];
}
