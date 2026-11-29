// HFriends article library: public guides on dating, friendship and everyday life with a disability,
// plus product and resource roundups. Every company linked here was checked to exist on REVIEWED.
// WhatBox is not paid for any link yet. If a link later becomes an affiliate link, say so on the article.
import { article, type PageDraft } from '../content';
import type { Site } from '../types';

const REVIEWED = '2026-11-29';
const products = { notice: 'products' as const, reviewedAt: REVIEWED };

export function hfriendsArticles(site: Site): PageDraft[] {
  const n = site.name;
  return [
    article({
      slug: 'adaptive-clothing-brands', category: 'Products and resources', title: 'Adaptive clothing brands worth knowing', ...products,
      summary: 'Magnetic buttons, seated cuts and zip-around shoes: clothes that work with your body.',
      seoTitle: 'Adaptive clothing brands for adults with disabilities',
      seoDescription: 'A roundup of adaptive clothing and shoe brands for adults: seated-fit pants, magnetic closures, easy-on shoes and where to shop them.',
      related: ['accessible-travel-resources', 'apps-for-blind-and-low-vision-daters', 'accessible-first-dates'],
      body: `
        Getting dressed should not be the hardest part of a date. Adaptive clothing uses easier closures and cuts designed for sitting, prosthetics, limited dexterity or sensory needs, and it has come a long way in style.

        ## Brands to look at
        - [Tommy Hilfiger Adaptive](https://usa.tommy.com/en/tommy-adaptive): mainstream style with magnetic closures, adjustable hems and one-handed zips.
        - [IZ Adaptive](https://izadaptive.com): designed with wheelchair users, including pants cut for sitting with no seams at the back.
        - [Silverts](https://www.silverts.com): a long-running adaptive clothing and footwear maker with a very wide range, including open-back and easy-dress designs.
        - [Zappos Adaptive](https://www.zappos.com/c/adaptive): a big online store that gathers adaptive shoes and clothing from many brands in one place, including single shoes and mixed sizes from some brands.
        - [BILLY Footwear](https://billyfootwear.com): shoes and boots with a zipper that runs around the toe so the whole top opens.
        - [Nike EasyOn](https://www.nike.com/easyon): hands-free and easy-entry sneakers.

        ## Tips when shopping
        - Look for "seated fit" or "wheelchair fit" if you sit most of the day: a higher back rise and no back pockets mean more comfort.
        - Magnetic closures help with limited hand strength. Check whether they are safe with any medical device you use.
        - Many adaptive lines run sales and free returns. Order two sizes and send one back.
        - A good tailor can adapt your favorite clothes too: shorter hems, side zips, velcro behind buttons.

        ## Know a great brand?
        Tell us through the help link in the app. We update this list as members share what works.
      `,
    }),
    article({
      slug: 'apps-for-blind-and-low-vision-daters', category: 'Products and resources', title: 'Apps that help blind and low vision people date and get around', ...products,
      summary: 'Describe a photo, read a menu or find the café door: tools members use.',
      seoTitle: 'Best apps for blind and low vision people: dating, menus and getting around',
      seoDescription: 'Apps blind and low vision people use for dating and everyday life: describing photos, reading menus, and getting help from sighted volunteers.',
      related: ['dating-as-a-blind-person', 'accessible-first-dates', 'adaptive-clothing-brands'],
      body: `
        Dating apps are full of photos, and first dates are full of menus and unfamiliar buildings. These tools help.

        ## Be My Eyes
        [Be My Eyes](https://www.bemyeyes.com) is a free app that connects you to a sighted volunteer over live video, and also offers AI image descriptions. Members use it to describe profile photos, check an outfit, read a menu or find a café entrance.

        ## Aira
        [Aira](https://aira.io) connects you to trained professional agents over video for visual interpreting. Some businesses, airports and employers sponsor free Aira minutes for visitors.

        ## Built into your phone
        - **Screen readers.** VoiceOver on iPhone and TalkBack on Android read the screen aloud. ${n} is built to work with both.
        - **Magnification and large text.** Both phones can enlarge text system-wide, and our site supports text up to 200%.
        - **Image descriptions.** Recent iPhone and Android versions can describe photos on the device itself.

        ## On ${n}
        Members can add descriptions to their photos so everyone can enjoy them. If you can see, please add one to each of your photos: it takes a few seconds and makes a big difference.

        ## Getting around
        Ask your date to share the exact address and a description of the entrance. Most map apps also offer detailed walking directions with spoken turn-by-turn guidance.
      `,
    }),
    article({
      slug: 'accessible-travel-resources', category: 'Products and resources', title: 'Accessible travel: planning trips and weekends away', ...products,
      summary: 'From checking hotel rooms to flying with a wheelchair: resources that help.',
      seoTitle: 'Accessible travel tips and resources for disabled travelers',
      seoDescription: 'How disabled travelers plan accessible trips: booking truly accessible hotel rooms, flying with a wheelchair, and resources with real reviews.',
      related: ['accessible-first-dates', 'adaptive-sports-and-activities', 'adaptive-clothing-brands'],
      body: `
        A weekend away is a great step in a new relationship, and a stressful one if you are not sure the hotel room or the flight will work for you.

        ## Do your homework
        [Wheelchair Travel](https://wheelchairtravel.org), run by a wheelchair user, has detailed guides to cities, airlines, hotels and transport from a wheelchair user's point of view.

        ## Booking a hotel
        - Call the hotel directly and ask specific questions: door widths, bed height, roll-in shower or tub, grab bars, space beside the bed.
        - Ask them to confirm the accessible room in writing. "Accessible" rooms vary a lot.
        - Ask for photos of the bathroom if you can.

        ## Flying with a wheelchair or mobility aid
        - Tell the airline about your needs when you book, and again at check-in.
        - Label your wheelchair with your name and instructions for folding it, and take removable parts like cushions on board.
        - Photograph your chair before handing it over, in case of damage.
        - In the US, the Air Carrier Access Act protects disabled passengers. Ask for a Complaints Resolution Official if something goes wrong.

        ## Other needs
        - Deaf travelers: ask for visual alerts and a vibrating alarm in your room.
        - Blind travelers: see our [apps roundup](/apps-for-blind-and-low-vision-daters) for tools that help in airports.
        - Chronic illness: build in rest days, and pack medication in your carry-on with a copy of your prescriptions.

        ## Traveling as a couple
        Talk through the plan together beforehand: what help you want, and what you do not. Good travel partners ask instead of assuming.
      `,
    }),
    article({
      slug: 'adaptive-sports-and-activities', category: 'Date ideas', title: 'Adaptive sports and activities to try together', ...products,
      summary: 'Sled hockey, adaptive climbing, kayaking and more. A great way to meet people too.',
      seoTitle: 'Adaptive sports and outdoor activities: where to start',
      seoDescription: 'Adaptive sports and outdoor programs for people with disabilities, how to find one near you, and why they are a great way to meet people.',
      related: ['accessible-first-dates', 'making-friends-with-a-disability', 'accessible-travel-resources'],
      body: `
        Adaptive sports are one of the best ways to stay active, have fun and meet people who get it. Many programs welcome friends and partners as volunteers or teammates.

        ## Where to find programs
        - [Move United](https://moveunitedsport.org) is the largest US network of adaptive sports, with member programs in most states covering everything from wheelchair basketball to adaptive skiing.
        - [Adaptive Adventures](https://adaptiveadventures.org) runs outdoor programs for people with physical disabilities, including cycling, paddling, climbing and skiing.
        - Local parks and recreation departments and rehabilitation hospitals often run adaptive programs too. Ask your physical therapist.

        ## Activities to try
        - Wheelchair basketball, rugby or tennis
        - Sled hockey
        - Adaptive climbing at an indoor gym
        - Kayaking, sailing or paddleboarding with adaptive seating
        - Hand cycling and tandem cycling
        - Adaptive yoga and seated fitness classes
        - Goalball, designed for blind and low vision players

        ## As a date idea
        Going to a game, volunteering at an event, or signing up for a beginner session together makes for a memorable date with built-in conversation. It is also a great way to meet friends, if that is what you are looking for.

        ## Getting started
        Most programs lend equipment for beginners. Call ahead to ask what they have, what it costs and whether you can watch a session first.
      `,
    }),
    article({
      slug: 'disability-organizations-and-support', category: 'Products and resources', title: 'Disability organizations and peer support', ...products,
      summary: 'Groups that offer advice, advocacy and people who have been there.',
      seoTitle: 'Disability organizations and peer support groups to know',
      seoDescription: 'Disability organizations that offer peer support, advocacy and practical help, from spinal cord injury to accessible sports.',
      related: ['making-friends-with-a-disability', 'adaptive-sports-and-activities', 'disability-benefits-and-marriage'],
      body: `
        Peer support, talking with someone who has lived what you are going through, is one of the most useful things you can find after a new diagnosis or injury, or at any point.

        ## Organizations to know
        - [United Spinal Association](https://unitedspinal.org): membership, peer mentoring and advocacy for wheelchair users and people with spinal cord injuries and disorders.
        - [Move United](https://moveunitedsport.org): adaptive sports programs across the US.
        - [Adaptive Adventures](https://adaptiveadventures.org): outdoor recreation for people with physical disabilities.

        ## Local options
        - Centers for Independent Living, run by and for disabled people, exist across the US and offer peer support, advocacy and help with housing, transport and benefits.
        - Hospitals and rehabilitation centers often host support groups for specific conditions.
        - Condition-specific charities, such as those for MS, cerebral palsy, muscular dystrophy or hearing loss, usually run local chapters and online communities.

        ## Online
        Many disabled people find their first community online. Look for groups moderated by disabled people themselves, and be wary of any group that tries to sell you a cure.

        ## Suggest an organization
        Know a group that has helped you? Tell us through the help link in the app and we will consider adding it.
      `,
    }),
    article({
      slug: 'dating-as-a-wheelchair-user', category: 'Relationships', title: 'Dating as a wheelchair user', reviewedAt: REVIEWED,
      summary: 'Photos, first dates, the questions people ask, and finding people who see you.',
      seoTitle: 'Dating as a wheelchair user: honest advice that helps',
      seoDescription: 'Practical dating advice for wheelchair users: whether to show your chair in photos, planning accessible dates, and handling awkward questions.',
      related: ['accessible-first-dates', 'talking-about-your-disability', 'intimacy-and-disability'],
      body: `
        Wheelchair users date, fall in love and build lives with partners every day. A few practical choices make the process smoother.

        ## Your photos
        Should your chair be in your photos? Many members say yes: it filters out people who are not a good fit, and it means no surprise on the first date. Others prefer to share it in conversation. Both are fine. What matters most is that your photos show your personality.

        ## Planning dates
        You know what works for you, so it is fine to suggest the place. Check the entrance, the restroom and the table height in advance. See [Planning an accessible first date](/accessible-first-dates).

        ## The questions
        People will ask things. "What happened?" from a stranger in the first message is not okay. From someone you have been talking with for a while, it can be curiosity and care. You decide what you share and when.

        ## Help, offered well
        A good date asks before helping and takes your answer at face value. If someone grabs your chair or insists on helping, it is fair to say "thanks, I've got it".

        ## Look for the right signs
        Someone who asks about your interests, your work and your weekend is interested in you. Someone who only wants to talk about your body or your chair may not be. Read [Fetish accounts and devotees](/spotting-devotees).
      `,
    }),
    article({
      slug: 'dating-with-chronic-illness', category: 'Relationships', title: 'Dating with a chronic illness or invisible disability', reviewedAt: REVIEWED,
      summary: 'Energy, cancellations and "but you don\'t look sick": dating on your terms.',
      seoTitle: 'Dating with a chronic illness or invisible disability',
      seoDescription: 'Dating advice for people with chronic illness or invisible disabilities: managing energy, when to share, cancelled plans, and finding understanding partners.',
      related: ['talking-about-your-disability', 'accessible-first-dates', 'dating-someone-with-a-disability'],
      body: `
        When your disability is not visible, dating comes with its own challenges: deciding when to explain, managing unpredictable energy, and hearing "but you look fine".

        ## Plan around your energy
        - Pick the time of day when you usually feel best.
        - Keep first dates short: coffee, a short walk, a video call.
        - It is okay to choose a place close to home.

        ## When plans change
        Flare-ups happen. A short honest message ("I'm having a rough health day, can we reschedule? I'd really like to see you") is better than silence. A good match will understand. Someone who makes you feel guilty for being ill has told you something important.

        ## When to share
        There is no rule. Some people mention it in their profile, which filters out people who would not be supportive. Others wait until there is trust. See [When and how to talk about your disability](/talking-about-your-disability).

        ## What to share
        Focus on what affects the relationship: "I have an autoimmune condition. Some days I have a lot less energy, so I may need to cancel sometimes." You do not owe anyone your full medical history.

        ## The upside
        Living with a chronic illness often makes people good at knowing what matters and at honest communication. Those are great qualities in a partner.
      `,
    }),
    article({
      slug: 'dating-when-deaf-or-hard-of-hearing', category: 'Relationships', title: 'Dating when you are Deaf or hard of hearing', reviewedAt: REVIEWED,
      summary: 'Communication, noisy venues and dating inside or outside Deaf culture.',
      seoTitle: 'Dating tips for Deaf and hard of hearing people',
      seoDescription: 'Dating advice for Deaf and hard of hearing people: choosing quiet venues, communication preferences, and dating hearing partners.',
      related: ['accessible-first-dates', 'talking-about-your-disability', 'making-friends-with-a-disability'],
      body: `
        Text-based dating apps can be a great fit for Deaf and hard of hearing people. The first date is where planning helps.

        ## Share how you communicate
        Let people know early how you prefer to communicate: sign language, lipreading, speech, text, or a mix. Mentioning it in your profile saves explanations later.

        ## Pick the right place
        - Quiet, well-lit venues make lipreading and listening easier. Avoid loud bars at peak times.
        - A booth or corner table helps with background noise.
        - Activities with less talking, like a museum, a walk or mini golf, take the pressure off.

        ## Dating a hearing partner
        Good signs: they ask how best to communicate, face you when they talk, and are willing to learn a few signs or use text when needed. Partners who learn some sign language show real commitment.

        ## Dating within Deaf culture
        Many Deaf people prefer partners who share their language and culture. Deaf events, sports and social clubs are great places to meet people. ${n} welcomes both.

        ## Video calls
        Video calls with captions or in sign language before meeting are a great way to check chemistry.
      `,
    }),
    article({
      slug: 'dating-as-a-blind-person', category: 'Relationships', title: 'Dating as a blind or low vision person', reviewedAt: REVIEWED,
      summary: 'Photo-heavy apps, first impressions and getting to the date with confidence.',
      seoTitle: 'Dating as a blind or low vision person: practical tips',
      seoDescription: 'Dating advice for blind and low vision people: handling photo-heavy apps, choosing your own photos, getting to dates and what to say about your vision.',
      related: ['apps-for-blind-and-low-vision-daters', 'accessible-first-dates', 'talking-about-your-disability'],
      body: `
        Most dating apps put photos first. That makes them awkward for blind and low vision people, but not impossible.

        ## Reading profiles
        Focus on what people write. On ${n}, members can add photo descriptions, and you can ask a match to describe themselves. Tools like Be My Eyes can describe photos too. See our [apps roundup](/apps-for-blind-and-low-vision-daters).

        ## Your own photos
        A trusted friend can help you choose a few clear, recent photos. Add a description to each so other blind members can enjoy them.

        ## Getting to the date
        - Pick a place you know, or ask for the exact address and a description of the entrance.
        - Arrive a few minutes early so you can settle in.
        - If you use a guide dog or cane, it is up to you whether to mention it beforehand. Many people do, to avoid surprises.

        ## On the date
        It is fine to ask your date to read the menu or describe the room. Good dates do this naturally and without fuss.

        ## Watch for
        Anyone who seems more interested in your blindness than in you, or who asks for a lot of personal information quickly. Trust your instincts, and report anyone who makes you uncomfortable.
      `,
    }),
    article({
      slug: 'dating-while-neurodivergent', category: 'Relationships', title: 'Dating while autistic, ADHD or neurodivergent', reviewedAt: REVIEWED,
      summary: 'Clear communication, sensory-friendly dates and saying what you mean.',
      seoTitle: 'Dating tips for autistic, ADHD and neurodivergent adults',
      seoDescription: 'Dating advice for autistic, ADHD and other neurodivergent adults: clear communication, sensory-friendly dates and finding partners who appreciate you.',
      related: ['accessible-first-dates', 'talking-about-your-disability', 'making-friends-with-a-disability'],
      body: `
        Dating has a lot of unwritten rules, and many of them do not make much sense. Neurodivergent people often do better when the rules are written down.

        ## Say what you mean, and ask for the same
        Being direct about what you are looking for, how often you like to message, and what you find hard is a strength. "I'm autistic, so I can miss hints. Please just tell me directly" is a perfectly good thing to say.

        ## Sensory-friendly dates
        - Pick quieter places and times: a café mid-afternoon, a museum on a weekday, a walk.
        - Activities with a shared focus, like a puzzle room, board game café or gallery, take pressure off eye contact and small talk.
        - It is fine to suggest the place, and to leave when you need to.

        ## Messaging
        If you hyperfocus and send a lot of messages, or forget to reply for days, say so. A short note like "I'm bad at replying fast, but I'm interested" goes a long way.

        ## Special interests
        Your passions are attractive. The right person will enjoy hearing about them, and you can show interest in theirs too.

        ## Masking
        Many neurodivergent people mask on dates and end up exhausted. Dating somewhere that welcomes difference, like ${n}, can make it easier to be yourself sooner.
      `,
    }),
    article({
      slug: 'intimacy-and-disability', category: 'Relationships', title: 'Intimacy and disability: communication comes first', reviewedAt: REVIEWED,
      summary: 'Disabled people have full romantic lives. Talking openly makes intimacy better for everyone.',
      seoTitle: 'Intimacy and disability: talking with a partner',
      seoDescription: 'Disabled people have rich romantic and intimate lives. How to talk with a partner about needs, comfort and what works for you.',
      related: ['dating-as-a-wheelchair-user', 'dating-with-chronic-illness', 'dating-someone-with-a-disability'],
      body: `
        One of the most stubborn myths about disability is that disabled people are not interested in, or capable of, romance and intimacy. Both are untrue.

        ## Talk first
        Good intimacy for anyone starts with communication. For disabled people that conversation may also include positioning, energy, pain, equipment or timing. That is not a burden, it is the kind of honesty that makes any relationship better.

        ## Useful questions to explore together
        - What feels comfortable, and what does not?
        - Are there times of day when you have more energy?
        - Is there anything about your body or equipment your partner should know?
        - How will you tell each other to pause or change something?

        ## Getting advice
        Occupational therapists, rehabilitation doctors and specialist nurses can give practical advice about intimacy and disability. It is a normal question for them, even if it feels awkward to ask.

        ## Consent and respect
        Consent applies to everyone, always. Nobody is owed intimacy, and anyone who pressures you, or treats your disability as a fetish, is not a safe partner. See [Fetish accounts and devotees](/spotting-devotees).
      `,
    }),
    article({
      slug: 'spotting-devotees', category: 'Safety', title: 'Fetish accounts and "devotees": how to spot them', reviewedAt: REVIEWED,
      summary: 'Some people are attracted to disability itself, not the person. Here are the signs.',
      seoTitle: 'Disability devotees and fetish accounts: warning signs',
      seoDescription: 'How to recognize disability devotees and fetish accounts on dating sites, the warning signs in messages, and what to do.',
      related: ['spotting-romance-scams', 'dating-as-a-wheelchair-user', 'community-guidelines'],
      body: `
        Most people who want to date someone disabled are simply interested in the person. A small number are attracted to disability itself. They are often called "devotees", and on ${n} they are not welcome.

        ## Warning signs
        - Early, persistent questions about your body, your impairment or your equipment
        - Requests for photos of your disability, your chair, braces, or a prosthetic
        - Little interest in your personality, work or life
        - A profile that ticks every disability category, or that seems written to fit in
        - Pressure to move to another app quickly

        ## Curious is not the same as creepy
        A kind question once you know each other, like "Is there anything I should know about planning our date?", is thoughtful. Questions in the first few messages that focus on your body are not.

        ## What to do
        Stop replying and report the profile. Reports are private, and our team reviews them. Accounts that treat disability as a fetish are removed. Read our [community guidelines](/community-guidelines).

        ## How ${n} helps
        Our team reviews profiles whose answers do not add up, and accounts flagged by members. Nothing is removed automatically, but a person looks quickly.
      `,
    }),
    article({
      slug: 'dating-someone-with-a-disability', category: 'Relationships', title: 'Dating someone with a disability: a guide for non-disabled partners', reviewedAt: REVIEWED,
      summary: 'How to be a great date, ask good questions and avoid the common mistakes.',
      seoTitle: 'Dating someone with a disability: advice for non-disabled partners',
      seoDescription: 'Respectful advice for non-disabled people dating someone with a disability: good questions, offering help well, and what to avoid.',
      related: ['talking-about-your-disability', 'accessible-first-dates', 'spotting-devotees'],
      body: `
        If you are not disabled and want to date someone who is, welcome. A few things make you a much better date.

        ## See the person
        Ask about their work, friends, music and plans, the same as you would anyone. Their disability is part of their life, not the whole of it.

        ## Ask, do not assume
        - "Is there anything I should know when picking a place?" is great.
        - Offer help, and accept "no thanks" without fuss.
        - Do not push or move someone's wheelchair, cane or other equipment without asking.

        ## Leave the medical questions
        "What happened to you?" or "What is your diagnosis?" can wait until they choose to share.

        ## Do not be a hero
        Dating someone disabled is not charity or bravery. Comments like "I don't even see your disability" or "you're so inspiring" usually land badly.

        ## Handle other people
        Strangers may stare, talk to you instead of your date, or say something clumsy. Follow your date's lead, and keep the focus on them.

        ## Do your share
        Learn which venues work, help plan, and be flexible when plans change. Partnership means sharing the logistics.
      `,
    }),
    article({
      slug: 'disability-benefits-and-marriage', category: 'Products and resources', title: 'Disability benefits and marriage: know before you move in', reviewedAt: REVIEWED,
      summary: 'In the US, marrying or living together can change SSI and some other benefits. Check first.',
      seoTitle: 'Do disability benefits change if you marry or move in together?',
      seoDescription: 'How marriage and living together can affect SSI and other US disability benefits, and where to get free advice before you decide.',
      sources: [{ title: 'Social Security Administration: Supplemental Security Income (SSI)', url: 'https://www.ssa.gov/ssi/' }],
      related: ['disability-organizations-and-support', 'intimacy-and-disability', 'dating-with-chronic-illness'],
      body: `
        For many disabled people in the US, falling in love comes with a money question: will getting married or moving in together reduce my benefits? Sometimes the answer is yes, so it is worth checking first.

        ## SSI
        Supplemental Security Income is based on income and assets. When you marry, your spouse's income and assets are usually counted too, and the payment for a married couple who both get SSI is less than two individual payments. Living together without marrying can also affect SSI in some situations.

        ## Other benefits
        Social Security Disability Insurance (SSDI) is based on your own work record and generally is not reduced by a spouse's income, though some related benefits can change. Medicaid rules vary by state.

        ## Get free advice first
        - Ask the Social Security Administration about your own situation, and get answers in writing.
        - Benefits counselors through work-incentive programs and Centers for Independent Living can explain the options for free.
        - A disability rights or legal aid organization can help if you are unsure.

        ## This is not legal or financial advice
        Rules change, and every situation is different. This article is general information only. Outside the US, check with your own country's benefits agency.
      `,
    }),
    article({
      slug: 'making-friends-with-a-disability', category: 'Getting started', title: 'Making friends as a disabled adult', reviewedAt: REVIEWED,
      summary: 'Friendship counts too. Where disabled adults find their people.',
      seoTitle: 'How to make friends as a disabled adult',
      seoDescription: 'Ideas for disabled adults who want more friends: adaptive sports, peer groups, online communities and using HFriends for friendship.',
      related: ['adaptive-sports-and-activities', 'disability-organizations-and-support', 'dating-while-neurodivergent'],
      body: `
        Making friends as an adult is hard for everyone. Disability can add barriers like inaccessible venues, limited energy or transport. But there are good ways in.

        ## Places to start
        - **Adaptive sports and recreation.** Teams and clubs come with a built-in group. See [Adaptive sports and activities](/adaptive-sports-and-activities).
        - **Peer support groups.** Many friendships start in groups for a shared condition. See [Disability organizations](/disability-organizations-and-support).
        - **Online communities.** Great when energy or transport is limited, and they often lead to in-person meetups.
        - **Volunteering.** Working on something together is one of the easiest ways to bond.

        ## On ${n}
        Say on your profile that you are open to friendship, and filter for others who are too. Many members come here for friends as much as for dates.

        ## Keep it going
        Friendships grow through repeat contact. Suggest a regular thing: a weekly call, a monthly game night, a standing coffee. Small and steady beats big and rare.
      `,
    }),
  ];
}
