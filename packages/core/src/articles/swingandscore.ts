// SwingAndScore article library: public guides for couples and singles in the swinger lifestyle.
// Everything here is safe for work and crawlable: frank about the lifestyle, never explicit.
// No member photos, no product links, and nothing that reads as offering paid meetups.
import { article, type PageDraft } from '../content';
import type { Site } from '../types';

const REVIEWED = '2026-11-29';

export function swingandscoreArticles(site: Site): PageDraft[] {
  const n = site.name;
  return [
    // ---------- Getting started ----------
    article({
      slug: 'swinging-for-beginners', category: 'Getting started', title: 'Swinging for beginners: a guide for curious couples', reviewedAt: REVIEWED,
      summary: 'Talking about it, setting boundaries, and taking the first small step.',
      seoTitle: 'Swinging for beginners: how curious couples get started',
      seoDescription: 'New to the swinger lifestyle? How to talk about it as a couple, set boundaries, and take a low-pressure first step together.',
      related: ['talking-to-your-partner-about-swinging', 'setting-boundaries-as-a-couple', 'first-meet-and-greet'],
      body: `
        Most couples in the lifestyle started exactly where you are: curious, a little nervous, and not sure how to bring it up.

        ## Talk first, then talk again
        Share what interests you and what does not. Fantasies are a fine starting point, but a real conversation about feelings, jealousy and limits matters more.

        ## Agree on your boundaries
        Many couples start with a simple list: what is fine, what is a maybe, and what is off the table. Write it down, and agree that either of you can change it at any time.

        ## Start small
        A drink with another couple, a social at a lifestyle club, or simply chatting online is a great first step. Nothing has to happen.

        ## Check in afterwards
        Talk about what you enjoyed and what felt uncomfortable. The couples who last in the lifestyle are the ones who keep talking.
      `,
    }),
    article({
      slug: 'soft-swap-vs-full-swap', category: 'Getting started', title: 'Soft swap vs full swap: what the terms mean', reviewedAt: REVIEWED,
      summary: 'A plain-language guide to the words you will see on profiles.',
      seoTitle: 'Soft swap vs full swap and other swinger terms explained',
      seoDescription: 'What soft swap, full swap, same room and other common swinger terms mean, so you can read profiles and set clear expectations.',
      related: ['swinger-glossary', 'setting-boundaries-as-a-couple', 'writing-a-great-swinger-profile'],
      body: `
        Profiles use a short vocabulary to say what people are into. Knowing it saves a lot of awkward questions.

        ## Soft swap
        Usually means some play with other people, but stopping short of sex with anyone other than your own partner. Exactly where the line sits varies, so ask.

        ## Full swap
        Partners are open to sex with others.

        ## Same room and separate room
        Whether couples stay together or are fine being apart.

        ## Friends first
        People who want to get to know you socially before anything else happens.

        Every couple defines these a little differently. Use the terms to start a conversation, never to skip one.
      `,
    }),
    article({
      slug: 'swinger-glossary', category: 'Getting started', title: 'The swinger glossary: lifestyle terms A to Z', reviewedAt: REVIEWED,
      summary: 'Unicorns, hotwives, takeovers and more, explained without the jargon.',
      seoTitle: 'Swinger glossary: common lifestyle terms explained',
      seoDescription: 'A plain-language glossary of swinger lifestyle terms, from soft swap and full swap to unicorn, vanilla, takeover and on-premise club.',
      related: ['soft-swap-vs-full-swap', 'swinging-for-beginners', 'lifestyle-clubs-and-parties'],
      body: `
        The lifestyle has its own shorthand. Here are the terms you will see most on profiles and at events.

        The lifestyle
        The common name for swinging and consensual non-monogamy among couples and the singles they meet.

        Vanilla
        Someone not in the lifestyle, or an activity with no swinging involved. It is not an insult.

        Soft swap and full swap
        How far couples go with other people. See [our guide](/soft-swap-vs-full-swap) for the details.

        Unicorn
        A single woman who meets couples. The name comes from how rare couples once said they were. Many single women dislike being "hunted", so read [our guide for couples](/couples-finding-a-third) first.

        Bull
        A single man who meets couples, usually at the couple's invitation.

        Hotwife
        A married woman who sees other people with her partner's enthusiastic agreement.

        On-premise and off-premise
        An on-premise club has private areas for play. An off-premise club is a social venue: people meet there and go elsewhere.

        Takeover
        When a lifestyle group books a whole resort, hotel or cruise for its members.

        Meet and greet
        A casual social event, usually in a bar or restaurant, for meeting people with no expectations.
      `,
    }),
    article({
      slug: 'writing-a-great-swinger-profile', category: 'Getting started', title: 'Writing a couple or single profile people want to answer', reviewedAt: REVIEWED,
      summary: 'Be specific, be honest, and say what you are looking for.',
      seoTitle: 'How to write a great swinger profile as a couple or single',
      seoDescription: 'Tips for a swinger profile that gets replies: an honest About us, clear interests and boundaries, current photos and a friendly opening line.',
      related: ['choosing-profile-photos', 'soft-swap-vs-full-swap', 'first-messages-that-get-replies'],
      body: `
        Your profile does the introducing for you. A good one saves everyone time and brings you the right messages.

        ## Write the About us together
        If you are a couple, write it together. People can tell when one partner wrote it alone, and they want to know you are both interested.

        ## Be specific
        "Fun couple looking for fun" says nothing. Say what you enjoy outside the bedroom, how experienced you are, and what kind of people you click with.

        ## Say what you are looking for, and what you are not
        Use the interests and boundaries on your profile. Clear limits are attractive, not off-putting.

        ## Keep it current
        Real ages, recent photos and an honest description of where you are in the lifestyle. Surprises at a first meeting rarely go well.

        ## Keep it friendly
        Avoid long lists of rules or demands. A warm tone gets far more replies.
      `,
    }),

    // ---------- Relationships ----------
    article({
      slug: 'talking-to-your-partner-about-swinging', category: 'Relationships', title: 'How to bring up swinging with your partner', reviewedAt: REVIEWED,
      summary: 'Choosing the moment, starting with curiosity, and listening to the answer.',
      seoTitle: 'How to talk to your partner about swinging',
      seoDescription: 'How to raise the idea of swinging with a partner: pick a calm moment, start with curiosity, listen without pressure and take things slowly.',
      related: ['swinging-for-beginners', 'setting-boundaries-as-a-couple', 'handling-jealousy'],
      body: `
        Bringing up the lifestyle can feel risky. Done gently, it is just another honest conversation between two people who trust each other.

        ## Pick a calm moment
        Not during an argument, not right after sex, and not after a few drinks. A relaxed evening at home works better.

        ## Start with curiosity
        Something you read, a show you watched, or a fantasy you have both joked about can open the door without putting anyone on the spot.

        ## Listen more than you talk
        Your partner may be excited, uncertain or uncomfortable. All of those are fair. A "no" or a "not now" is an answer to respect, not a problem to solve.

        ## Take it slowly
        Plenty of couples talk for months before they do anything. Reading together, chatting with other couples online or going to a social is a gentle next step.
      `,
    }),
    article({
      slug: 'setting-boundaries-as-a-couple', category: 'Relationships', title: 'Setting boundaries as a couple', reviewedAt: REVIEWED,
      summary: 'Yes, no and maybe lists, check-in signals, and changing your mind.',
      seoTitle: 'Setting boundaries as a swinging couple: a practical guide',
      seoDescription: 'How swinging couples set boundaries that work: yes, no and maybe lists, check-in signals, veto rules, and how to revisit limits as you grow.',
      related: ['talking-to-your-partner-about-swinging', 'handling-jealousy', 'swinger-etiquette'],
      body: `
        Clear boundaries are what make the lifestyle feel safe and fun for both partners.

        ## Yes, no and maybe
        Make three lists together: things you are both happy with, things that are off the table, and things you might try later. Keep it somewhere you can revisit it.

        ## Agree on a signal
        A word or gesture that means "let's take a break" or "let's go home". Either partner can use it at any time, with no questions asked in the moment.

        ## Decide how vetoes work
        Most couples agree that either partner can say no to a person or situation, without having to justify it.

        ## Revisit often
        Boundaries change with experience. Talk again after every meeting, and never stretch a limit in the moment.
      `,
    }),
    article({
      slug: 'handling-jealousy', category: 'Relationships', title: 'Handling jealousy in the lifestyle', reviewedAt: REVIEWED,
      summary: 'Jealousy is normal. What matters is how you talk about it.',
      seoTitle: 'Handling jealousy when you are new to swinging',
      seoDescription: 'Jealousy is common for swinging couples, especially at first. How to notice it, talk about it without blame, and adjust your boundaries.',
      related: ['setting-boundaries-as-a-couple', 'talking-to-your-partner-about-swinging', 'swinging-for-beginners'],
      body: `
        Almost everyone in the lifestyle feels jealous at some point. It does not mean you are doing it wrong.

        ## Notice it early
        Jealousy often shows up as irritation, quietness or wanting to leave. Saying "I am feeling a bit jealous" out loud takes a lot of its power away.

        ## Talk without blame
        Focus on what you felt and what would help, not on what your partner did wrong. "I felt left out when..." works better than "You always...".

        ## Adjust, then try again
        Same room instead of separate rooms, a slower pace, or more time together afterwards can all help. There is no rush.

        ## Know when to pause
        If jealousy keeps returning, step back for a while. The lifestyle should add to your relationship, never put it at risk.
      `,
    }),
    article({
      slug: 'couples-finding-a-third', category: 'Relationships', title: 'How couples find a third, respectfully', reviewedAt: REVIEWED,
      summary: 'What singles wish couples knew, and how to be a couple people want to meet.',
      seoTitle: 'How couples find a third: a respectful guide',
      seoDescription: 'Looking for a third as a couple? What singles wish couples knew, how to write your profile, and how to make the first meeting comfortable for everyone.',
      related: ['single-women-in-the-lifestyle', 'single-men-in-the-lifestyle', 'first-meet-and-greet'],
      body: `
        Many couples want to meet a single woman or man. The ones who succeed treat that person as a person, not an accessory.

        - Be honest about what you are looking for, and about any rules you have as a couple, before you meet.
        - Make sure both of you are equally interested. Singles can tell when one partner is just going along with it.
        - Let the single person set the pace. They are taking the bigger risk, so their comfort comes first.
        - Keep your profile current and real, with photos of both of you. Singles pass over couple profiles that show only one partner.
      `,
    }),

    // ---------- Singles ----------
    article({
      slug: 'single-women-in-the-lifestyle', category: 'Singles', title: 'Single women in the lifestyle: a guide', reviewedAt: REVIEWED,
      summary: 'You set the pace. How to find couples worth meeting and stay in control.',
      seoTitle: 'Single women in the swinger lifestyle: a practical guide',
      seoDescription: 'A guide for single women meeting couples: choosing who to talk to, staying in control of the pace, safety habits and red flags to watch for.',
      related: ['couples-finding-a-third', 'staying-safe-when-meeting', 'first-messages-that-get-replies'],
      body: `
        Single women are welcome and in demand in the lifestyle. That gives you a lot of choice, and the right to be choosy.

        ## Choose couples who are both in
        Talk to both partners, together, before you meet. If only one of them ever messages, that is worth noticing.

        ## You set the pace
        A drink first, no expectations. You can leave at any point, and a good couple will make that easy.

        ## Watch for red flags
        Pressure to meet quickly, rules that only ever protect the couple, or a refusal to video chat are all reasons to move on.

        ## Safety habits
        Meet in public first, arrange your own way home, and tell a friend where you will be.
      `,
    }),
    article({
      slug: 'single-men-in-the-lifestyle', category: 'Singles', title: 'Single men in the lifestyle: how to be welcome', reviewedAt: REVIEWED,
      summary: 'Patience, manners and an honest profile go a long way.',
      seoTitle: 'Single men in the swinger lifestyle: how to be welcome',
      seoDescription: 'Advice for single men in the lifestyle: an honest profile, respectful messages, patience, and why couples say manners matter more than anything.',
      related: ['couples-finding-a-third', 'first-messages-that-get-replies', 'swinger-etiquette'],
      body: `
        Single men far outnumber everyone else in the lifestyle, so the ones who stand out are the ones with good manners.

        ## Write a real profile
        A clear face photo, a few sentences about who you are outside the lifestyle, and what you are looking for. No explicit photos as your main picture.

        ## Message the couple, not just one partner
        Address both of them. Read their profile and mention something specific.

        ## Be patient
        Couples take their time and say no often. A polite "thanks anyway" leaves the door open for later.

        ## Respect the rules
        Many clubs and events limit single men or require an invitation. Follow the rules and you will be invited back.
      `,
    }),
    article({
      slug: 'first-messages-that-get-replies', category: 'Singles', title: 'First messages that get replies', reviewedAt: REVIEWED,
      summary: 'Short, specific and friendly beats long, generic and pushy.',
      seoTitle: 'Swinger first messages: what to write to get a reply',
      seoDescription: 'How to write a first message on a swinger site that gets answered: read the profile, be specific and friendly, keep it short and never push.',
      related: ['writing-a-great-swinger-profile', 'single-men-in-the-lifestyle', 'swinger-etiquette'],
      body: `
        A good first message is short, friendly and shows you actually read the profile.

        - Mention something specific from their profile: a shared interest, a place, a joke.
        - Say a little about yourselves, or yourself, and what you are hoping for.
        - Ask an easy question they can answer in a line.
        - Keep it clean. Explicit first messages are the fastest way to be ignored or reported.
        - If there is no reply, move on. Repeated messages to someone who has not answered are against our guidelines.
      `,
    }),

    // ---------- Etiquette ----------
    article({
      slug: 'swinger-etiquette', category: 'Etiquette', title: 'Swinger etiquette: the unwritten rules', reviewedAt: REVIEWED,
      summary: 'Consent, honesty and manners that make people want to meet you again.',
      seoTitle: 'Swinger etiquette: the unwritten rules of the lifestyle',
      seoDescription: 'The etiquette every swinger should know: consent, honest profiles, first meetings, and how to say no thanks gracefully.',
      related: ['first-meet-and-greet', 'setting-boundaries-as-a-couple', 'staying-discreet'],
      body: `
        The lifestyle runs on trust, and good manners are how you earn it.

        - **Consent is everything.** Ask, do not assume. No means no, and anyone can change their mind at any time.
        - **Be honest in your profile.** Current photos, real ages, and a clear picture of what you are into.
        - **The first meeting is just a drink.** No expectations, no pressure.
        - **Say no kindly, and take no gracefully.** "Thanks, but we do not feel the spark" is all anyone needs to hear.
        - **Discretion goes both ways.** What you learn about other members stays private.

        Our [community guidelines](/community-guidelines) put the most important of these in writing.
      `,
    }),
    article({
      slug: 'first-meet-and-greet', category: 'Etiquette', title: 'Your first meet and greet: what to expect', reviewedAt: REVIEWED,
      summary: 'A drink, a chat and no expectations.',
      seoTitle: 'First swinger meet and greet: what to expect and how to prepare',
      seoDescription: 'Meeting another couple or a single for the first time? Where to meet, what to talk about, how to say no thanks, and what to do afterwards.',
      related: ['swinger-etiquette', 'staying-safe-when-meeting', 'swinging-for-beginners'],
      body: `
        The first meeting is a chance to see whether you like each other in person. That is all it needs to be.

        ## Meet somewhere public
        A bar, a restaurant or a lifestyle social. Choose somewhere you can talk easily.

        ## Talk about everything
        Work, travel, how you found the lifestyle. Chemistry shows up in ordinary conversation.

        ## Have an exit line ready
        "It was lovely to meet you, we are going to head home" works for everyone. Agree as a couple how you will signal that you want to leave.

        ## Follow up kindly
        A short message the next day, whether you want to meet again or not, is good manners.
      `,
    }),

    // ---------- Events ----------
    article({
      slug: 'lifestyle-clubs-and-parties', category: 'Events', title: 'Lifestyle clubs and parties: what to expect', reviewedAt: REVIEWED,
      summary: 'Dress codes, house rules, and why your first visit can be just a drink.',
      seoTitle: 'Swinger clubs and lifestyle parties: what to expect',
      seoDescription: 'Going to a lifestyle club or party for the first time? Dress codes, house rules, consent, and how to enjoy it with no pressure at all.',
      related: ['lifestyle-travel-and-takeovers', 'first-meet-and-greet', 'swinger-glossary'],
      body: `
        Lifestyle clubs and house parties are a popular way to meet people in a relaxed, social setting.

        - **Check the house rules first.** Most clubs publish rules on consent, phones and photos. Read them before you go.
        - **There is no pressure.** Plenty of people go just to dance, have a drink and people-watch.
        - **Respect the "no phones" rule.** Discretion is what makes these places work.
        - **Go with a plan as a couple:** your boundaries, a check-in signal, and an agreement to leave together whenever either of you wants.
      `,
    }),
    article({
      slug: 'lifestyle-travel-and-takeovers', category: 'Events', title: 'Lifestyle travel: resorts, cruises and takeovers', reviewedAt: REVIEWED,
      summary: 'How lifestyle vacations work, and how to choose one for your first trip.',
      seoTitle: 'Lifestyle travel: swinger resorts, cruises and takeovers',
      seoDescription: 'How lifestyle resorts, cruises and hotel takeovers work, what to check before booking, and tips for enjoying your first lifestyle vacation.',
      related: ['lifestyle-clubs-and-parties', 'staying-discreet', 'setting-boundaries-as-a-couple'],
      body: `
        Lifestyle travel is one of the most popular ways for couples to meet people in a relaxed setting.

        ## Resorts
        Some resorts are lifestyle-friendly all year. Others host lifestyle weeks. Check which, before you book.

        ## Takeovers and cruises
        A group books an entire hotel or ship, so every guest is in the lifestyle. They usually include themed parties and socials.

        ## Before you book
        - Read the event's rules on consent, photos and dress code.
        - Check reviews from other couples.
        - Agree on your boundaries before you travel, not on the plane.

        ## Pace yourselves
        A week is a long time. Many couples plan quiet days and nights for just the two of them.
      `,
    }),

    // ---------- Safety ----------
    article({
      slug: 'staying-safe-when-meeting', category: 'Safety', title: 'Staying safe when you meet someone new', reviewedAt: REVIEWED,
      summary: 'Public first meetings, your own way home, and trusting your gut.',
      seoTitle: 'Swinger safety tips: meeting new people safely',
      seoDescription: 'Simple safety habits for meeting couples and singles from a swinger site: video chat first, meet in public, keep your own transport and trust your gut.',
      related: ['staying-discreet', 'first-meet-and-greet', 'spotting-romance-scams'],
      body: `
        A few habits make meeting new people much safer.

        - Video chat before you meet. It confirms people are who their photos say they are.
        - Meet in public first, and arrange your own way there and back.
        - Tell a trusted friend where you will be and when you expect to be home.
        - Never send money or gift cards to anyone, whatever the reason.
        - If anything feels off, leave, and report the member from their profile. Reports are private.
      `,
    }),
    article({
      slug: 'staying-discreet', category: 'Safety', title: 'Staying discreet in the lifestyle', reviewedAt: REVIEWED,
      summary: 'Protecting your privacy online and offline.',
      seoTitle: 'How to stay discreet as a swinger: privacy tips',
      seoDescription: 'Privacy tips for people in the lifestyle: face-free public photos, private galleries, separate email, careful sharing of real names and what we do.',
      related: ['choosing-profile-photos', 'staying-safe-when-meeting', 'swinger-etiquette'],
      body: `
        Many people in the lifestyle keep it private from work, family or neighbors. That is completely normal.

        ## Online
        - Use a nickname and an email address you keep for the lifestyle.
        - Keep face photos in your private photos, and share them only with people you approve.
        - Share your real names and phone numbers only once you trust someone.

        ## Offline
        Respect other people's privacy the way you want yours respected. What happens at a meeting or event is not for sharing.

        ## What ${n} does
        Profiles are only visible to signed-in members, never to search engines. Our emails never mention the lifestyle, and any charge appears under a neutral name.
      `,
    }),
    article({
      slug: 'choosing-profile-photos', category: 'Safety', title: 'Choosing profile photos: public, private and explicit', reviewedAt: REVIEWED,
      summary: 'What goes where, and the consent rules for every photo.',
      seoTitle: 'Swinger profile photos: public, private and explicit',
      seoDescription: 'How to choose swinger profile photos: what belongs in public versus private photos, how explicit photos work, and the consent rules for everyone pictured.',
      related: ['staying-discreet', 'writing-a-great-swinger-profile', 'swinger-etiquette'],
      body: `
        Photos are the first thing people look at, and the thing most worth getting right.

        ## Public photos
        Seen by every signed-in member. Keep them non-explicit. Many members use photos without their face here.

        ## Private photos
        Seen only by members you approve, one by one. You can take access away at any time.

        ## Explicit photos
        Must be marked explicit and kept private. Members can choose not to see them at all.

        ## Consent comes first
        Every photo must show only adults who agreed to it being taken and posted here. Read our [consent and photos page](/consent) for the full rules.
      `,
    }),

    // ---------- Health ----------
    article({
      slug: 'safer-sex-in-the-lifestyle', category: 'Health', title: 'Safer sex in the lifestyle', reviewedAt: REVIEWED,
      summary: 'Testing, protection and how to talk about it without killing the mood.',
      seoTitle: 'Safer sex for swingers: testing, protection and honest talk',
      seoDescription: 'How people in the swinger lifestyle handle safer sex: regular testing, protection, and having the conversation before you meet.',
      related: ['sti-testing-for-the-lifestyle', 'setting-boundaries-as-a-couple', 'first-meet-and-greet'],
      body: `
        Health is part of the lifestyle conversation, and the best time to have it is before you meet.

        - Get tested regularly, and be ready to talk about when you were last tested.
        - Agree on protection in advance. Many members say so right on their profile.
        - Respect a no. If someone wants protection or wants to wait, that is the end of the discussion.

        This is general information, not medical advice. Ask your doctor or a local sexual health clinic for advice that fits you.
      `,
    }),
    article({
      slug: 'sti-testing-for-the-lifestyle', category: 'Health', title: 'STI testing: how often and what to ask for', reviewedAt: REVIEWED,
      summary: 'Making testing a habit, and talking about results with confidence.',
      seoTitle: 'STI testing for swingers: how often and what to ask for',
      seoDescription: 'Why regular STI testing is part of the lifestyle, how to ask a clinic for a full screen, and how to talk about results with partners honestly.',
      related: ['safer-sex-in-the-lifestyle', 'staying-safe-when-meeting', 'setting-boundaries-as-a-couple'],
      body: `
        Regular testing is one of the simplest ways to look after yourself and the people you meet.

        ## Make it a routine
        Many people in the lifestyle test every few months, and before meeting anyone new. Your doctor or clinic can suggest what fits you.

        ## Ask for a full screen
        A routine checkup does not always include every test. Tell the clinic you have more than one partner and ask what they recommend.

        ## Talk about results
        Sharing when you last tested, and the result, is normal and respected in the lifestyle. If you have a condition, telling people before you meet is the honest thing to do.

        This is general information, not medical advice.
      `,
    }),
  ];
}
