// AfterH article library, part 2: dating, relationships and community guides (added Dec 2026 to grow the library
// toward 50 public articles for search). Same rules as afterh.ts: never claim or imply a cure, never name or picture
// members, and health statements carry the medical notice, a reviewed date and sources.
import { article, type PageDraft } from '../content';
import type { Site } from '../types';
import { SRC } from './afterh';

const REVIEWED = '2026-12-01';
const health = { notice: 'medical' as const, reviewedAt: REVIEWED };
const FDA_FRAUD = { title: 'U.S. FDA: Health fraud scams', url: 'https://www.fda.gov/consumers/health-fraud-scams' };

export function afterhDatingArticles(site: Site): PageDraft[] {
  const n = site.name;
  return [
    article({
      slug: 'herpes-dating-guide', category: 'Getting started', title: 'The complete guide to dating with herpes', ...health,
      summary: 'Everything in one place: the facts, telling a partner, lowering risk, finding people and getting your confidence back.',
      seoTitle: 'Dating With Herpes: The Complete Guide for HSV Singles',
      seoDescription: 'A complete, honest guide to dating with herpes: the real risks, how to tell a partner, safer sex, where to meet HSV singles and how to feel like yourself again.',
      sources: [SRC.who, SRC.cdc, SRC.cdcTx, SRC.corey, SRC.asha],
      related: ['dating-after-diagnosis', 'herpes-disclosure-scripts', 'reducing-herpes-transmission'],
      body: `
        A herpes diagnosis can make dating feel finished. It is not. Millions of people with HSV-1 and HSV-2 date, fall in love, marry and have families. This guide pulls together what you need to know, with links to our deeper articles on each step.

        ## Start with the facts
        Herpes is one of the most common infections in the world. The World Health Organization estimates that most adults carry HSV-1, and hundreds of millions carry HSV-2. Most of them have no idea, because symptoms are often mild or missing. Read [Herpes facts: HSV-1 and HSV-2 explained](/herpes-facts) and [How common is herpes?](/how-common-is-herpes) when the shame gets loud.

        There is no cure for herpes yet, and no approved vaccine. Anyone selling a cure is not telling the truth (see [Herpes cure scams](/herpes-cure-scams)). What does exist works well: daily medicine, timing and condoms make outbreaks rarer and lower the risk to partners a lot.

        ## Give yourself time
        Most people need a few weeks or months before they feel ready to date. That is normal. [Coping with a new herpes diagnosis](/coping-with-a-new-herpes-diagnosis) covers the first weeks, and [Dating after a diagnosis](/dating-after-diagnosis) covers getting back out there.

        ## Decide where to date
        You have two broad options, and many people use both.
        - **A herpes dating site** like ${n}, where everyone already has HSV. Disclosure is done before hello, and you can talk about everything else. See [Herpes singles](/herpes-singles) and [Herpes dating near me](/herpes-dating-near-me).
        - **General dating apps**, where you choose when to tell. Many people do this successfully, especially with a plan for the conversation.

        ## Telling a partner
        Tell before any sexual contact, not on the first message and not after. Keep it calm, short and factual, and give the other person time. Our [disclosure scripts](/herpes-disclosure-scripts), [When to tell](/when-to-tell-a-partner-about-herpes) and [Telling someone over text](/telling-someone-you-have-herpes-over-text) walk through the words.

        Not everyone will say yes. Rejection after disclosure hurts, but it is about fear and information, not about your worth. See [Handling rejection after you disclose](/handling-rejection-after-disclosure).

        ## Lowering the risk together
        - Skip sex during outbreaks and warning signs ([learn the warning signs](/herpes-warning-signs)).
        - Consider [daily suppressive therapy](/suppressive-therapy), which roughly halved transmission in a large study of couples.
        - Use [condoms](/do-condoms-prevent-herpes), which lower risk but do not remove it.
        - Know both of your statuses. Many partners already carry the same type.

        Put together, these steps let couples go years without passing herpes on. More in [How to lower the risk of passing on herpes](/reducing-herpes-transmission) and [Sex and intimacy with herpes](/sex-and-intimacy-with-herpes).

        ## Meeting people
        - Write a profile about your life, not your diagnosis ([profile tips](/writing-your-afterh-profile)).
        - Send messages that ask about something specific ([messaging tips](/messaging-tips-for-herpes-dating)).
        - Keep first dates short, public and fun ([first date ideas](/first-dates-with-herpes)).
        - Watch for romance scams, which target dating sites of every kind ([spotting romance scams](/spotting-romance-scams)).

        ## Find your people
        Herpes social groups meet in many cities, often privately. Read [Finding herpes support groups](/finding-herpes-support-groups), or start one: [Starting a local herpes social group](/starting-a-local-herpes-social-group).

        ## Common questions
        Can you date normally with herpes?
        Yes. People with herpes date, marry and have children. The main differences are a conversation before sex and a few simple steps to lower risk.

        Do I have to tell a partner I have herpes?
        Yes, before any sexual contact. It is the honest thing to do, and in some places not disclosing can have legal consequences.

        Is there a cure for herpes?
        No. There is no cure and no approved vaccine yet. Treatment controls outbreaks and lowers the risk to partners.
      `,
    }),
    article({
      slug: 'telling-someone-you-have-herpes-over-text', category: 'Relationships', title: 'Telling someone you have herpes over text', reviewedAt: REVIEWED,
      summary: 'When a text is the right call, what to write, and how to handle the reply.',
      seoTitle: 'How to Tell Someone You Have Herpes Over Text (With Examples)',
      seoDescription: 'Is it OK to disclose herpes by text? When it helps, example messages you can adapt, and how to handle the wait and the reply with grace.',
      related: ['herpes-disclosure-scripts', 'when-to-tell-a-partner-about-herpes', 'handling-rejection-after-disclosure'],
      body: `
        Face to face is often best, but a text is not a cop-out. For many people it is kinder: the other person gets time to read, look things up and answer without feeling watched. It also takes the pressure off you.

        ## When a text works well
        - You have been talking or dating for a while and things are heading toward intimacy.
        - You get anxious in person and might rush or over-explain.
        - You want them to have time to read real information before answering.

        A text works less well as a very first message to a stranger, or in the middle of a date when the moment is already physical.

        ## What to include
        1. That you like them and want to keep seeing them.
        2. The fact, stated plainly.
        3. One or two reassuring facts.
        4. An invitation to ask questions, and no pressure to answer right away.

        ## Examples you can adapt
        A simple version
        I really like where this is going, so I want to tell you something before we get closer. I have herpes. It is very common, I manage it with medicine, and there are simple ways to keep the risk low. Take whatever time you need, and ask me anything.

        A lighter version
        Before our next date, one piece of honest news: I have HSV-2, the same virus a huge share of adults carry, most without knowing. I take a daily pill and I am careful. I would love to keep seeing you, and I am happy to answer any questions.

        With a link
        I have genital herpes, and I wanted you to hear it from me before things go further. This page explains it better than I can: [Herpes facts](/herpes-facts). No rush on a reply.

        ## While you wait
        Put the phone down and do something you enjoy. Silence for a few hours or a day usually means they are reading and thinking, not that they are gone.

        ## Handling the reply
        - If they have questions, answer simply and point them to [When a partner tells you they have herpes](/if-a-partner-tells-you-they-have-herpes).
        - If they say yes, talk about how you will lower the risk together. See [How to lower the risk of passing on herpes](/reducing-herpes-transmission).
        - If they say no, thank them for being honest. You did the right thing. Read [Handling rejection after you disclose](/handling-rejection-after-disclosure).

        ## A note on privacy
        A text can be screenshotted. Share what you are comfortable with, and only with someone you have some trust in. More in [Staying private while dating with herpes](/privacy-when-dating-with-herpes).
      `,
    }),
    article({
      slug: 'handling-rejection-after-disclosure', category: 'Relationships', title: 'Handling rejection after you disclose herpes', reviewedAt: REVIEWED,
      summary: 'Rejection after the herpes talk hurts. Here is how to get through it and keep going.',
      seoTitle: 'Rejected After Telling Someone You Have Herpes? How to Cope',
      seoDescription: 'Being turned down after disclosing herpes hurts. Why it happens, what it does and does not mean about you, and how to recover and keep dating.',
      related: ['herpes-stigma-and-mental-health', 'herpes-disclosure-scripts', 'dating-someone-who-also-has-herpes'],
      body: `
        You did the brave, honest thing, and the answer was no. That stings, and it is OK to feel it. It is also worth remembering what a no actually means.

        ## What rejection is really about
        Most people who say no are reacting to fear and old myths, not to you. Many have never had a calm conversation about herpes, and some already carry HSV without knowing. Their answer says more about what they know than about what you are worth.

        ## What it is not
        - It is not proof that nobody will want you. Many people say yes, especially when they get good information.
        - It is not a reason to stop disclosing. Honesty is what lets the right relationship last.
        - It is not your fault for having a common virus.

        ## Getting through the first few days
        - Talk to someone who gets it: a friend, a support group or members on ${n}.
        - Do something that reminds you who you are, such as exercise, friends or a hobby.
        - Notice harsh self-talk and answer it the way you would answer a friend.
        - If the low mood lingers for weeks, talk to a doctor or counselor. See [Herpes stigma and your mental health](/herpes-stigma-and-mental-health).

        ## Making the next talk easier
        - Disclose earlier, before feelings run deep, so a no costs less.
        - Lead with the facts and with what you do to lower risk. Our [scripts](/herpes-disclosure-scripts) help.
        - Offer a link and time to think. Some first reactions soften after a day.

        ## Some no answers turn into yes
        It is common for someone to come back after reading about herpes and realize the risk is smaller and more manageable than they thought. Leave the door open politely, without pushing.

        ## Dating where disclosure is already done
        On ${n}, everyone already lives with herpes, so this conversation is behind you before the first message. See [Dating someone who also has herpes](/dating-someone-who-also-has-herpes).
      `,
    }),
    article({
      slug: 'sex-and-intimacy-with-herpes', category: 'Relationships', title: 'Sex and intimacy with herpes', ...health,
      summary: 'A good sex life with herpes is normal. Here is how couples keep it relaxed and lower the risk.',
      seoTitle: 'Sex With Herpes: Intimacy, Safer Sex and Confidence',
      seoDescription: 'How people with herpes have a relaxed, healthy sex life: timing, medicine, condoms, oral sex, talking with your partner and getting your confidence back.',
      sources: [SRC.cdc, SRC.cdcTx, SRC.corey, SRC.asha],
      related: ['reducing-herpes-transmission', 'do-condoms-prevent-herpes', 'herpes-warning-signs'],
      body: `
        Herpes changes a few habits, not your whole sex life. Many people find that the honest talk herpes requires makes intimacy better, because they learn to talk about what they want.

        ## Talk first
        Agree together on how you will lower the risk before things get physical. That conversation takes the worry out of the moment. See [Talking about HSV with a new partner](/talking-with-a-new-partner).

        ## The practical steps
        - **Timing.** Skip skin-to-skin contact with the affected area during outbreaks and when you feel [warning signs](/herpes-warning-signs), and wait until sores have fully healed.
        - **Daily medicine.** [Suppressive therapy](/suppressive-therapy) cuts outbreaks and lowered transmission by about half in a large study of couples.
        - **Condoms and dental dams.** They lower the risk, though not completely. See [Do condoms prevent herpes?](/do-condoms-prevent-herpes)
        - **Lube.** Friction can irritate skin, so a good lubricant helps comfort.

        ## Oral sex
        A cold sore (usually HSV-1) can pass the virus to a partner's genitals, and genital herpes can pass to the mouth. The same timing rules apply to both. See [Can you get herpes from kissing?](/can-you-get-herpes-from-kissing)

        ## If you both have herpes
        If you both have the same type, the risk of passing it back and forth is very low, though many couples still avoid contact during outbreaks for comfort. If you have different types, the usual steps still matter. More in [Dating someone who also has herpes](/dating-someone-who-also-has-herpes).

        ## Getting your confidence back
        Anxiety can get in the way after a diagnosis. Go at your own pace, focus on touch and closeness, and remember that your partner chose you knowing the facts. If worry keeps getting in the way, a counselor or sex therapist can help.

        ## What about other STIs?
        Herpes medicine does nothing against other infections. Regular testing and condoms still matter, especially with new partners. Genital sores from herpes can also raise the risk of getting HIV, so see [Herpes and HIV](/herpes-and-hiv).
      `,
    }),
    article({
      slug: 'herpes-in-long-term-relationships', category: 'Relationships', title: 'Herpes in a long-term relationship or marriage', ...health,
      summary: 'Moving in, getting married, having kids: how couples handle herpes over the long run.',
      seoTitle: 'Herpes in a Long-Term Relationship or Marriage',
      seoDescription: 'How couples manage herpes for years: deciding on daily medicine, sex without worry, outbreaks, pregnancy and keeping the conversation open.',
      sources: [SRC.cdcTx, SRC.corey, SRC.asha],
      related: ['dating-someone-who-also-has-herpes', 'herpes-and-pregnancy', 'suppressive-therapy'],
      body: `
        Plenty of couples where one partner has herpes stay together for decades. Over time, most find that herpes becomes a small, routine part of life.

        ## Make a plan together
        Talk about how much risk feels OK to both of you. Some couples choose daily medicine plus condoms, some choose medicine alone, and some decide to stop using condoms after a long time together. It is a shared, informed decision, and it can change over time. See [How to lower the risk of passing on herpes](/reducing-herpes-transmission).

        ## Testing the other partner
        A type-specific blood test can show whether the other partner already carries the same type. Many do without knowing. If they do, the risk of passing it between you is very low. See [Herpes testing explained](/herpes-testing).

        ## Outbreaks get rarer
        For most people, outbreaks become less frequent over the years. See [Do herpes outbreaks get better over time?](/do-herpes-outbreaks-get-better)

        ## If your partner gets herpes
        Even careful couples sometimes pass herpes on. It is nobody's fault. The new partner's first outbreak can be more intense, so they should see a doctor quickly for treatment.

        ## Having children
        Most people with herpes have healthy babies. Tell your doctor early in pregnancy. The biggest risk to a baby is when a pregnant person gets herpes for the first time late in pregnancy, so the partner without herpes needs extra care then. See [Herpes and pregnancy](/herpes-and-pregnancy).

        ## Keep talking
        Check in now and then about how you both feel. A short, honest conversation keeps herpes from turning into a silent worry.
      `,
    }),
    article({
      slug: 'telling-friends-and-family-about-herpes', category: 'Community and wellbeing', title: 'Telling friends and family about herpes', reviewedAt: REVIEWED,
      summary: 'You never have to tell family or friends. If you want to, here is how to choose who and what to say.',
      seoTitle: 'Should You Tell Friends or Family You Have Herpes?',
      seoDescription: 'You owe nobody but sexual partners a disclosure. If you want support, how to choose who to tell, what to say, and how to handle awkward reactions.',
      related: ['herpes-stigma-and-mental-health', 'coping-with-a-new-herpes-diagnosis', 'finding-herpes-support-groups'],
      body: `
        The only people who need to know about your herpes are sexual partners. Everyone else is your choice. Some people find that telling one trusted person lifts a huge weight. Others prefer to keep it private. Both are fine.

        ## Why some people tell
        - Carrying a secret alone can make the shame feel bigger.
        - A friend can be a sounding board when you start dating again.
        - Saying it out loud to someone kind often shrinks it.

        ## Choosing who to tell
        Pick someone who keeps confidences, has been supportive in hard moments and is not prone to gossip. A close friend is often easier than a parent.

        ## What to say
        Keep it short and factual:
        I want to tell you something private because I trust you. I was diagnosed with herpes. It is really common and very manageable, but it shook me, and I could use someone to talk to.

        ## Handling awkward reactions
        Many people only know herpes from jokes. If someone reacts badly, give them facts rather than arguing: [Herpes myths that will not go away](/herpes-myths) is a good link to share. Some people need a day to come around.

        ## When you do not want to tell anyone
        Support groups and communities like ${n} give you people who understand, without telling anyone in your daily life. See [Finding herpes support groups](/finding-herpes-support-groups).
      `,
    }),
    article({
      slug: 'casual-dating-with-herpes', category: 'Relationships', title: 'Casual dating and hookups with herpes', ...health,
      summary: 'Casual is a valid choice with herpes too. Disclosure and safer sex still come first.',
      seoTitle: 'Casual Dating and Hookups When You Have Herpes',
      seoDescription: 'Can you date casually with herpes? Yes, with honest disclosure before sex and simple steps to lower risk. How to keep it light and still do it right.',
      sources: [SRC.cdc, SRC.cdcTx],
      related: ['when-to-tell-a-partner-about-herpes', 'reducing-herpes-transmission', 'telling-someone-you-have-herpes-over-text'],
      body: `
        Not everyone wants a serious relationship, and herpes does not change that. You can date casually. The rules are just the same as for any honest adult: tell before sex, and lower the risk.

        ## Disclosure still comes first
        Even for a one-time hookup, the other person needs to know before any sexual contact so they can decide. A short, matter-of-fact line works best: "Before anything happens, I have herpes. I take medicine and use condoms. Still interested?" More examples in [What to say](/herpes-disclosure-scripts).

        ## Lowering the risk
        - Skip contact during outbreaks or [warning signs](/herpes-warning-signs).
        - [Daily medicine](/suppressive-therapy) lowers both outbreaks and transmission.
        - Use [condoms](/do-condoms-prevent-herpes) every time, which also protect against other STIs.
        - Get tested for other STIs regularly when you have new partners.

        ## Why a herpes dating site helps
        On ${n}, everyone already has herpes, so the conversation is done before you start. Many members want something casual and say so in their profile.

        ## Stay safe
        Meet in public first, tell a friend where you are, and trust your gut. See our [safety tips](/safety-tips).
      `,
    }),
    article({
      slug: 'first-dates-with-herpes', category: 'Dating tips', title: 'First date ideas and tips when you have herpes', reviewedAt: REVIEWED,
      summary: 'Short, public and fun. How to plan a first date that takes the pressure off.',
      seoTitle: 'First Date Ideas and Tips for Herpes Singles',
      seoDescription: 'Relaxed first date ideas for herpes singles, what to talk about, when herpes comes up, and how to stay safe meeting someone new from a dating site.',
      related: ['messaging-tips-for-herpes-dating', 'when-to-tell-a-partner-about-herpes', 'spotting-romance-scams'],
      body: `
        A first date is just a chance to see if you like each other. Keep it short and low-key, and herpes does not need to be part of it at all.

        ## Ideas that work
        - Coffee or tea somewhere with comfortable seating.
        - A walk through a park, market or botanical garden.
        - A museum or gallery, which gives you plenty to talk about.
        - Mini golf, bowling or an arcade if you both like a bit of competition.
        - A food truck park or casual tasting where you can leave easily.

        For local ideas, pick your city on [Herpes dating near me](/herpes-dating-near-me).

        ## What to talk about
        Ask about the things in their profile, what they love doing and where they want to travel. Share stories, not résumés.

        ## When does herpes come up?
        On ${n}, you both already know, so it can come up naturally or not at all. On a general app, you do not need to disclose on a first date. Tell before any sexual contact. See [When to tell](/when-to-tell-a-partner-about-herpes).

        ## Stay safe
        - Meet in a public place and get yourself there and home.
        - Tell a friend where you will be.
        - Keep personal details such as your address and workplace private at first.
        - Never send money to someone you have not met. See [Spotting romance scams](/spotting-romance-scams).

        ## After the date
        If you had fun, say so the same day. If you did not, a kind, short message is better than silence.
      `,
    }),
    article({
      slug: 'messaging-tips-for-herpes-dating', category: 'Dating tips', title: 'Messaging tips: from first message to first date', reviewedAt: REVIEWED,
      summary: 'What to say first, how to keep it going, and when to suggest meeting.',
      seoTitle: 'Online Dating Message Tips for Herpes Singles',
      seoDescription: 'How to write a first message that gets replies on a herpes dating site, keep the conversation going, and move from messages to a first date safely.',
      related: ['writing-your-afterh-profile', 'first-dates-with-herpes', 'spotting-romance-scams'],
      body: `
        Good messages are specific, short and curious. Here is how to go from hello to a date.

        ## The first message
        - Mention something specific from their profile.
        - Ask one easy question.
        - Keep it to two or three sentences.

        "You mentioned rescuing a three-legged dog. What is their name?" beats "hey, how are you?" every time.

        ## Keep it going
        Answer their questions and ask one back. Share a small story of your own. If the replies get shorter and slower, that is OK. Move on kindly.

        ## Talking about herpes
        On ${n}, herpes is shared ground, so you can talk about it as much or as little as you like. Many members enjoy swapping tips on medicine or disclosure. Others would rather talk about anything else.

        ## Move to a date
        After a few good exchanges, suggest something specific: "Want to grab coffee Saturday afternoon?" Long weeks of messages without meeting often fizzle.

        ## Red flags
        - Asking for money, gift cards or crypto, for any reason.
        - Pushing to move to another app straight away.
        - Avoiding video calls or meeting for weeks.
        - Profiles that seem too perfect, or stories that do not add up.

        Report these to us. More in [Spotting romance scams](/spotting-romance-scams).
      `,
    }),
    article({
      slug: 'dating-with-herpes-over-40', category: 'Dating tips', title: 'Dating with herpes over 40, 50 and beyond', ...health,
      summary: 'Divorced, widowed or newly single with herpes? You are far from alone.',
      seoTitle: 'Dating With Herpes Over 40 and 50: A Guide for Older Singles',
      seoDescription: 'Back on the dating scene later in life with herpes? What has changed, how to talk about it, safer sex at any age, and where to meet HSV singles your age.',
      sources: [SRC.cdc, SRC.cdcTx],
      related: ['dating-after-diagnosis', 'does-herpes-mean-someone-cheated', 'herpes-disclosure-scripts'],
      body: `
        Many people find out they have herpes after a divorce or the end of a long relationship, sometimes decades after they were first infected. If you are dating again later in life, you are in good company.

        ## A late diagnosis is common
        Herpes can stay silent for years. A first noticeable outbreak in your 40s, 50s or 60s does not mean you caught it recently. See [Does herpes mean someone cheated?](/does-herpes-mean-someone-cheated)

        ## Dating has changed, people have not
        Apps and sites are the norm now, but what people want is the same: kindness, humor and someone to share life with. Write a profile about the life you have now. See [Writing a dating profile](/writing-your-afterh-profile).

        ## Talking about it
        Many people your age already carry HSV-1 or HSV-2, and life experience tends to make conversations calmer. Short and factual still works best. See [What to say](/herpes-disclosure-scripts).

        ## Safer sex at any age
        STIs do not stop at 50. Condoms, testing and honest talk matter for everyone. After menopause, vaginal dryness can make skin more easily irritated, so lubricant helps both comfort and risk.

        ## Find people your age
        On ${n}, you can set an age range and distance and browse members who already understand. Local herpes social groups often have many members over 40. See [Finding herpes support groups](/finding-herpes-support-groups).
      `,
    }),
    article({
      slug: 'lgbtq-dating-with-herpes', category: 'Dating tips', title: 'LGBTQ+ dating with herpes', ...health,
      summary: 'Herpes facts and dating advice for gay, lesbian, bi, trans and queer singles.',
      seoTitle: 'LGBTQ+ Dating With Herpes: Facts and Tips',
      seoDescription: 'Herpes facts and dating tips for gay, lesbian, bisexual, trans and queer singles: how it spreads between partners, safer sex and finding understanding partners.',
      sources: [SRC.cdc, SRC.cdcTx, SRC.asha],
      related: ['sex-and-intimacy-with-herpes', 'reducing-herpes-transmission', 'herpes-disclosure-scripts'],
      body: `
        Herpes affects people of every gender and orientation, and ${n} welcomes everyone. The facts and the dating advice are mostly the same, with a few points worth knowing.

        ## How herpes spreads between partners
        Herpes passes through skin-to-skin contact with an area where the virus is active, during oral, anal or vaginal sex, or genital rubbing. It does not need penetration. Sharing sex toys without washing them or using a new condom can also pass it on.

        ## Lowering the risk
        - Skip contact during outbreaks and [warning signs](/herpes-warning-signs).
        - [Daily medicine](/suppressive-therapy) lowers outbreaks and transmission.
        - Condoms and dental dams lower risk. Use a fresh condom on shared toys.
        - Regular STI testing matters, and HIV prevention such as PrEP is worth discussing with a doctor. See [Herpes and HIV](/herpes-and-hiv).

        ## Disclosure
        Tell before sexual contact, the same as anyone. Many queer communities are open about sexual health, which can make the conversation easier. See [What to say](/herpes-disclosure-scripts).

        ## Finding partners
        On ${n}, choose who you are looking for when you set up your profile. Everyone here already understands herpes, so you can skip straight to getting to know each other.
      `,
    }),
    article({
      slug: 'coping-with-a-new-herpes-diagnosis', category: 'Community and wellbeing', title: 'Just diagnosed with herpes? Your first few weeks', ...health,
      summary: 'The shock is normal and it fades. What to do, what to ask your doctor and what to remember.',
      seoTitle: 'Just Diagnosed With Herpes? What to Do in the First Weeks',
      seoDescription: 'Just found out you have herpes? What to do first, questions for your doctor, how to handle the shock, and why life and dating are far from over.',
      sources: [SRC.cdc, SRC.cdcTx, SRC.who],
      related: ['dating-after-diagnosis', 'herpes-facts', 'herpes-stigma-and-mental-health'],
      body: `
        A herpes diagnosis often hits hard, especially in the first few days. Shock, anger, fear and shame are all normal reactions. Almost everyone says it gets much easier with time and good information.

        ## First, the facts
        - Herpes is extremely common. Most adults carry at least one type of herpes simplex virus.
        - There is no cure yet, but it is very manageable. First outbreaks are usually the worst, and many people have few or no outbreaks later.
        - It does not affect your general health or life expectancy for most people.
        - People with herpes date, marry and have children.

        ## Questions for your doctor
        - Which type do I have, HSV-1 or HSV-2? Ask for a swab test if you have a sore, because the type affects how often it comes back. See [Herpes testing explained](/herpes-testing).
        - Should I take medicine for this outbreak, and would daily medicine help me?
        - Should I be tested for other STIs?
        - If I am or may become pregnant, what should I know? See [Herpes and pregnancy](/herpes-and-pregnancy).

        ## Looking after yourself now
        - Treat the outbreak and keep the area clean and dry. See [Managing outbreaks](/managing-herpes-outbreaks).
        - Avoid sexual contact until sores have fully healed.
        - Stay off forums that thrive on fear and miracle cures. See [Herpes cure scams](/herpes-cure-scams).

        ## About partners
        If you have a current partner, tell them. A diagnosis does not necessarily mean anyone cheated. See [Does herpes mean someone cheated?](/does-herpes-mean-someone-cheated)

        ## When it feels like too much
        If you feel hopeless or can not stop thinking about it, talk to a doctor or counselor. In the US you can call or text 988 at any time. See [Herpes stigma and your mental health](/herpes-stigma-and-mental-health).

        ## Later, when you are ready
        Dating is not over. [Dating after a diagnosis](/dating-after-diagnosis) and [The complete guide to dating with herpes](/herpes-dating-guide) are good next reads.
      `,
    }),
    article({
      slug: 'starting-a-local-herpes-social-group', category: 'Community and wellbeing', title: 'Starting a local herpes social group', reviewedAt: REVIEWED,
      summary: 'How to start a private social group for people with herpes in your area, and keep it safe and welcoming.',
      seoTitle: 'How to Start a Local Herpes Support or Social Group',
      seoDescription: 'Step-by-step guide to starting a private herpes social group in your city: protecting privacy, screening members, first meetups and keeping it going.',
      related: ['finding-herpes-support-groups', 'privacy-when-dating-with-herpes', 'herpes-stigma-and-mental-health'],
      body: `
        Local herpes social groups have helped thousands of people make friends, find dates and feel normal again. If your area does not have one, you can start one. Groups such as [DFW Friends](https://dfwfriends.org) in Dallas–Fort Worth show how much a local community can do.

        ## 1. Decide what kind of group it is
        Social (meetups, dinners, game nights), supportive (talking things through), or both. Decide whether it is open to everyone with herpes or focused, for example on singles or a certain age range.

        ## 2. Protect everyone's privacy
        - Use a private, invite-only group, never a public page.
        - Ask new members a few screening questions, and consider a short video chat before inviting them.
        - Share meetup addresses only with people who RSVP.
        - Agree on one rule above all: what is said and who attends stays in the group.

        ## 3. Plan the first meetup
        Pick a relaxed public place with a private room or quiet corner, such as a restaurant, a brewery with a back room or a bowling alley. Keep it short, two hours or so. Have a couple of easy questions ready to get people talking.

        ## 4. Keep it going
        - Meet on a regular schedule, for example the second Saturday of each month.
        - Share the organizing with two or three helpers so it does not depend on one person.
        - Mix up activities: dinners, hikes, game nights, holiday parties.

        ## 5. Keep it safe
        Have a way to remove people who break the rules, pressure others or try to sell things, including fake herpes cures.

        ## Tell us about your group
        ${n} members can post meetups, and we list local groups on our [state and city pages](/herpes-dating-near-me). Contact us and we will add yours.
      `,
    }),
    article({
      slug: 'does-herpes-mean-someone-cheated', category: 'Relationships', title: 'Does a herpes diagnosis mean someone cheated?', ...health,
      summary: 'Not necessarily. Herpes can stay hidden for years, which makes "who gave it to whom" hard to know.',
      seoTitle: 'Got Herpes in a Monogamous Relationship? It May Not Mean Cheating',
      seoDescription: 'A herpes diagnosis in a long relationship does not prove anyone cheated. Why herpes can stay silent for years, how testing can help, and how to talk about it.',
      sources: [SRC.cdc, SRC.cdcTx, SRC.asha],
      related: ['herpes-testing', 'genital-hsv-1', 'asymptomatic-shedding'],
      body: `
        One of the most painful moments after a diagnosis is the question "Where did this come from?" In a committed relationship, it can feel like proof of cheating. Often it is not.

        ## Herpes can hide for years
        Most people with herpes do not know they have it. The first infection can be so mild that it goes unnoticed, and the virus then stays quietly in the nerves. A first noticeable outbreak can appear months or years later, sometimes long into a relationship.

        ## Your partner may not know they have it
        A partner can carry HSV-1 or HSV-2 with no symptoms and still pass it on through [asymptomatic shedding](/asymptomatic-shedding). Neither of you did anything wrong.

        ## Oral sex and HSV-1
        Many new genital infections are HSV-1, often passed from a partner's mouth during oral sex. That partner may have had cold sores since childhood, or never noticed one. See [Genital HSV-1](/genital-hsv-1).

        ## Can testing tell us more?
        Sometimes. A type-specific blood test for both partners, and a swab of a sore, can show which types each of you carry. Blood tests have limits, including false positives at low values, and they can not say when someone was infected. See [Herpes testing explained](/herpes-testing).

        ## Talking about it
        Go in with facts, not accusations. "My doctor says herpes can stay hidden for years, and many people carry it without knowing. Can we both get tested?" keeps the door open. A couples counselor can help if trust is already strained.

        ## If there was infidelity
        Sometimes a diagnosis does reveal a breach of trust. That is a relationship question, and herpes itself is still manageable whatever you decide.
      `,
    }),
    article({
      slug: 'herpes-cure-scams', category: 'Safety', title: 'Herpes cure scams: how to spot them', ...health,
      summary: 'There is no herpes cure. Here is how to recognize the products and programs that say otherwise.',
      seoTitle: 'Herpes Cure Scams: How to Spot Fake Cures and Protocols',
      seoDescription: 'There is no cure for herpes. How to spot fake herpes cures, detox protocols and miracle supplements, and where to find honest information on real research.',
      sources: [FDA_FRAUD, SRC.who, SRC.cdcTx],
      related: ['is-there-a-cure-for-herpes', 'herpes-vaccine-and-cure-research', 'lysine-and-natural-remedies-for-herpes'],
      body: `
        There is no cure for herpes, and no approved vaccine. That has not stopped a flood of websites, videos and private sellers promising one. They target people at their most vulnerable, right after a diagnosis.

        ## Common red flags
        - "Cure", "eliminate", "reverse" or "permanently remove" herpes.
        - A secret protocol, ebook or herbal blend that "doctors do not want you to know".
        - Before-and-after test results as proof, especially screenshots of blood tests.
        - Testimonials only, with no published clinical trials.
        - Pressure to buy now, countdown timers or "limited stock".
        - Requests to pay by gift card, crypto or wire transfer.

        ## Why "my test went negative" is not proof
        Herpes blood tests can swing near the cutoff, and low positive results are sometimes false positives to begin with. A later negative result does not mean the virus is gone. See [Herpes testing explained](/herpes-testing).

        ## What regulators say
        The U.S. Food and Drug Administration warns consumers about [health fraud scams](https://www.fda.gov/consumers/health-fraud-scams), including products that claim to cure diseases that have no cure. Be especially wary of supplements making disease claims.

        ## What is real
        - Antiviral medicines that control outbreaks and lower transmission. See [Daily suppressive therapy](/suppressive-therapy).
        - Genuine research, including vaccine trials and gene-editing studies, which is promising but not yet a cure. See [Herpes vaccine and cure research](/herpes-vaccine-and-cure-research).

        ## Protect the community
        If someone on ${n} tries to sell you a cure, report them. We remove sellers of fake cures.
      `,
    }),
  ];
}
