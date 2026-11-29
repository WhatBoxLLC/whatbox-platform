// AfterH article library: public, crawlable guides about dating and living with herpes (HSV-1 and HSV-2).
// Health facts here were checked on REVIEWED against the sources listed on each article. Research news dates quickly:
// re-check the "Research news" articles every few months and update reviewedAt in Owner Admin.
// Never claim or imply a cure. Never name or picture members.
import { article, type PageDraft } from '../content';
import type { Site } from '../types';

const REVIEWED = '2026-11-29';

export const SRC = {
  who: { title: 'World Health Organization: Herpes simplex virus fact sheet', url: 'https://www.who.int/news-room/fact-sheets/detail/herpes-simplex-virus' },
  cdc: { title: 'CDC: About genital herpes', url: 'https://www.cdc.gov/herpes/about/index.html' },
  cdcTx: { title: 'CDC: STI Treatment Guidelines, genital herpes', url: 'https://www.cdc.gov/std/treatment-guidelines/herpes.htm' },
  asha: { title: 'American Sexual Health Association: Herpes', url: 'https://www.ashasexualhealth.org/herpes/' },
  corey: { title: 'Corey et al., Once-daily valacyclovir to reduce the risk of transmission of genital herpes (NEJM, 2004)', url: 'https://doi.org/10.1056/NEJMoa035144' },
  hutch: { title: 'Fred Hutch: Herpes cure with gene editing makes progress in laboratory studies (May 2024)', url: 'https://www.fredhutch.org/en/news/releases/2024/05/herpes-cure-with-gene-editing-makes-progress-in-laboratory-studi.html' },
  pritelivir: { title: 'Contagion Live: FDA approves pritelivir for refractory HSV in immunocompromised adults (Oct 2026)', url: 'https://www.contagionlive.com/view/fda-approves-pritelivir-refractory-hsv-immunocompromised-adults' },
};

const health = { notice: 'medical' as const, reviewedAt: REVIEWED };

export function afterhArticles(site: Site): PageDraft[] {
  const n = site.name;
  return [
    article({
      slug: 'herpes-facts', category: 'Health facts', title: 'Herpes facts: HSV-1 and HSV-2 explained', ...health,
      summary: 'What herpes is, how common it is, and why most people who have it do not know.',
      seoTitle: 'Herpes facts: HSV-1 vs HSV-2, symptoms and how common it is',
      seoDescription: 'Clear facts about herpes: the difference between HSV-1 and HSV-2, how common each is worldwide, symptoms, and why there is no cure yet.',
      sources: [SRC.who, SRC.cdc, SRC.asha], related: ['genital-hsv-1', 'herpes-myths', 'is-there-a-cure-for-herpes'],
      body: `
        Herpes is one of the most common infections on earth. If you have just been diagnosed, the numbers alone can be a relief: you are in very large company.

        ## Two types of the same virus
        Herpes simplex virus comes in two types. **HSV-1** is best known for cold sores around the mouth, but it also causes a growing share of genital herpes, often passed through oral sex. **HSV-2** mostly causes genital herpes.

        Both types stay in the body for life. After the first infection, the virus rests in nerve cells and can wake up from time to time, causing sores (an outbreak) or shedding virus from the skin with no symptoms at all.

        ## How common is it?
        The World Health Organization estimates that about 3.8 billion people under 50, roughly two in three, have HSV-1, and about 520 million people aged 15 to 49, about one in eight, have HSV-2. In the United States the CDC estimated 572,000 new genital herpes infections among people aged 14 to 49 in 2018 alone.

        ## Most people do not know they have it
        Many people never notice symptoms, or mistake them for an ingrown hair, a rash or a yeast infection. That is a big reason herpes is so common: it is often passed on by people who have no idea they carry it.

        ## Symptoms
        - Small blisters or sores that break open and crust over
        - Tingling, itching or burning before sores appear (often called the "prodrome")
        - With a first infection, sometimes flu-like symptoms such as fever and swollen glands

        The first outbreak is usually the worst. For most people, later outbreaks are shorter, milder and less frequent, especially after the first year.

        ## Is there a cure?
        No. There is currently no cure and no approved vaccine for herpes. Antiviral medicines control it well, shorten outbreaks and lower the chance of passing it on. Read [Is there a cure for herpes?](/is-there-a-cure-for-herpes) for what research is underway.

        ## The bottom line
        Herpes is common, manageable and rarely dangerous for healthy adults. It is a skin condition with a stigma far bigger than its medical impact, and it does not stop anyone from dating, loving or having a family.
      `,
    }),
    article({
      slug: 'is-there-a-cure-for-herpes', category: 'Research news', title: 'Is there a cure for herpes? The honest answer', ...health,
      summary: 'No, not yet. Here is what treatment can do today, and how to spot a fake "cure".',
      seoTitle: 'Is there a cure for herpes? What is true right now',
      seoDescription: 'There is no cure or approved vaccine for herpes. What antivirals can do, what research is underway, and how to spot fake herpes cures sold online.',
      sources: [SRC.who, SRC.cdcTx, SRC.hutch, SRC.pritelivir], related: ['herpes-vaccine-and-cure-research', 'suppressive-therapy', 'herpes-myths'],
      body: `
        The short answer: **there is no cure for herpes**, and there is no approved vaccine to prevent it. Anyone who tells you otherwise is selling something.

        ## What treatment can do today
        Antiviral medicines, mainly acyclovir, valacyclovir and famciclovir, work well. They can:
        - shorten an outbreak and make it less painful
        - prevent most outbreaks when taken every day (suppressive therapy)
        - lower the chance of passing herpes to a partner

        They cannot remove the virus from the nerve cells where it rests, which is why herpes comes back when treatment stops.

        ## What researchers are working on
        Scientists are attacking herpes from several directions: vaccines to prevent infection, "therapeutic" vaccines to calm it in people who already have it, new antivirals, and gene editing that tries to destroy the resting virus itself. Some early results are genuinely encouraging, but none of it is a cure you can get today. See [Herpes vaccine and cure research](/herpes-vaccine-and-cure-research) for where the main efforts stand.

        ## How to spot a fake cure
        Websites and social media ads sell supplements, oils, "detox" programs and secret protocols that claim to cure herpes or make you test negative. Be wary of anything that:
        - promises a cure, or to "eliminate" or "flush out" the virus
        - shows before-and-after blood test results
        - asks you to stop the medicine your doctor prescribed
        - is only sold through one website, with a countdown timer or "doctors hate this" language

        None of these products has been shown to cure herpes. At best they waste money. At worst they delay real treatment.

        ## Living well without a cure
        Most people with herpes find it becomes a minor part of life within a year or two. Outbreaks usually become rarer, treatment keeps things under control, and the hardest part, telling partners, gets easier with practice. On ${n}, that conversation is already done before the first message.
      `,
    }),
    article({
      slug: 'herpes-vaccine-and-cure-research', category: 'Research news', title: 'Herpes vaccine and cure research: where the trials stand', ...health,
      summary: 'mRNA vaccines, gene editing and a new antiviral: a plain-language update on herpes research.',
      seoTitle: 'Herpes vaccine and cure research: 2026 trial update',
      seoDescription: 'Where herpes vaccine, gene editing and new antiviral research stands in late 2026, in plain language. No cure or vaccine is approved yet.',
      sources: [SRC.hutch, SRC.pritelivir, SRC.who],
      related: ['is-there-a-cure-for-herpes', 'suppressive-therapy', 'herpes-facts'],
      body: `
        Research news about herpes moves fast and gets exaggerated faster. Here is where things stand as of the review date at the top of this page. **There is still no cure and no approved vaccine.**

        ## Vaccines
        Herpes has been a hard target. A large GSK vaccine trial (Herpevac) with more than 8,000 women failed to protect against HSV-2 back in 2010, and several later candidates were stopped.
        - **BioNTech BNT163**, an mRNA vaccine meant to prevent HSV-2, has been in an early (Phase 1) safety trial.
        - **Moderna mRNA-1608**, a therapeutic mRNA vaccine for people who already have HSV-2, was discontinued in 2025 after early trials.
        - **GSK's therapeutic vaccine** was stopped in 2024 after it did not meet its main goal in a mid-stage trial.

        Early-stage trials mostly test safety. Even a promising vaccine usually needs years of larger trials before approval.

        ## Gene editing
        At Fred Hutch Cancer Center in Seattle, researchers use gene-editing enzymes to cut up the herpes virus while it rests in nerve cells. In 2024 they reported removing at least 90% of HSV-1 in animal models of oral and genital herpes, and reducing shedding. This work has not yet been tested in people, and the team has said it is preparing for clinical trials.

        ## New antivirals
        In October 2026 the US FDA approved **pritelivir (Hovilpri)**, a new kind of antiviral, for people with weakened immune systems whose herpes sores do not respond to standard treatment. It is an important option for that group. It is not a cure and is not meant for most people with herpes.

        ## How to read herpes news
        - "Cures herpes in mice" is not a cure in people.
        - Check whether a trial is Phase 1 (safety), Phase 2 (does it work, in a few hundred people) or Phase 3 (large proof).
        - Follow the sponsor's own announcements or a trial registry, not ads.

        We update this page as major results come out. In the meantime, today's antivirals already make herpes very manageable. See [Daily suppressive therapy](/suppressive-therapy).
      `,
    }),
    article({
      slug: 'reducing-herpes-transmission', category: 'Health facts', title: 'How to lower the risk of passing on herpes', ...health,
      summary: 'Medication, timing and condoms each cut the risk. Together they cut it a lot.',
      seoTitle: 'How to reduce the risk of spreading herpes to a partner',
      seoDescription: 'Practical, evidence-based ways to lower the chance of passing herpes to a partner: daily antivirals, avoiding sex during outbreaks, and condoms.',
      sources: [SRC.cdc, SRC.cdcTx, SRC.corey, SRC.asha], related: ['suppressive-therapy', 'talking-with-a-new-partner', 'dating-someone-who-also-has-herpes'],
      body: `
        Herpes spreads through skin-to-skin contact with an area where the virus is active. That can happen during an outbreak, and it can also happen when there are no symptoms at all, which is called asymptomatic shedding. You cannot get it from toilet seats, towels, bedding or swimming pools.

        No single step removes all risk, but each one lowers it, and they stack.

        ## 1. Skip sex during outbreaks and warning signs
        Shedding is highest when sores are present and in the tingling or itching phase before they appear. Wait until sores have fully healed.

        ## 2. Consider daily antiviral medicine
        In a large study of couples where one partner had HSV-2, a daily dose of valacyclovir cut transmission roughly in half overall, and cut symptomatic infections in the partner by about three quarters. Ask your doctor whether [suppressive therapy](/suppressive-therapy) makes sense for you.

        ## 3. Use condoms or dental dams
        Condoms lower the risk, though not completely, because herpes can be shed from skin they do not cover.

        ## 4. Know both of your statuses
        Many people already carry HSV-1 or HSV-2 without knowing. A partner who already has the same type is very unlikely to be reinfected with it. A [test](/herpes-testing) can answer that question.

        ## 5. Be careful with oral sex
        A cold sore can pass HSV-1 to a partner's genitals, and genital herpes can pass to the mouth. The same timing rules apply.

        ## Putting it together
        Couples who combine these steps often go years without passing herpes on. The point is not perfection. It is making an informed choice together, which starts with an honest conversation. See [Talking about HSV with a new partner](/talking-with-a-new-partner).
      `,
    }),
    article({
      slug: 'suppressive-therapy', category: 'Health facts', title: 'Daily suppressive therapy: what it does and does not do', ...health,
      summary: 'Fewer outbreaks and lower risk to partners, from one pill a day.',
      seoTitle: 'Herpes suppressive therapy: valacyclovir, acyclovir and what to expect',
      seoDescription: 'How daily herpes medicine works, how much it reduces outbreaks and transmission, common side effects, and questions to ask your doctor.',
      sources: [SRC.cdcTx, SRC.corey], related: ['managing-herpes-outbreaks', 'reducing-herpes-transmission', 'is-there-a-cure-for-herpes'],
      body: `
        There are two ways to use herpes medicine. **Episodic** treatment means taking it for a few days when an outbreak starts. **Suppressive** treatment means taking it every day to keep the virus quiet.

        ## What daily treatment does
        - Prevents most outbreaks for many people, and makes the rest shorter
        - Reduces asymptomatic shedding
        - Lowers the chance of passing herpes to a partner (in one major study, by roughly half)
        - For many people, removes a lot of day-to-day worry

        ## What it does not do
        It does not cure herpes or remove the virus. If you stop, outbreaks can return. It does not bring transmission risk to zero, so condoms and timing still matter.

        ## The medicines
        The three common options are acyclovir, valacyclovir and famciclovir. They are well studied, have been used for decades and are generally well tolerated. Your doctor will pick a dose that fits how often you have outbreaks and your kidney health.

        ## Questions to ask your doctor
        - Episodic or daily: which fits how often I get outbreaks?
        - Would daily treatment help protect my partner?
        - What should I do if I still get an outbreak on daily treatment?
        - Does this interact with anything else I take?

        ## Is it worth it?
        That is a personal choice. Some people take a daily pill only while dating someone new or during stressful months. Others prefer to treat outbreaks as they come. Both are reasonable, and you can change your mind.
      `,
    }),
    article({
      slug: 'herpes-testing', category: 'Health facts', title: 'Herpes testing explained: swabs, blood tests and false positives', ...health,
      summary: 'Which test to ask for, what the numbers mean, and why a "low positive" deserves a second look.',
      seoTitle: 'Herpes testing explained: PCR swabs, IgG blood tests and false positives',
      seoDescription: 'How herpes tests work, which one to ask for, why routine STI panels often skip herpes, and what to do with a low-positive blood test result.',
      sources: [SRC.cdcTx, SRC.cdc, SRC.asha], related: ['herpes-facts', 'dating-after-diagnosis', 'reducing-herpes-transmission'],
      body: `
        Herpes testing is more confusing than it should be. Many standard STI panels do not include it unless you ask, and blood tests can be misread.

        ## If you have a sore: get a swab
        A swab of a fresh sore, tested by PCR, is the most reliable way to diagnose herpes and tells you whether it is HSV-1 or HSV-2. Go in as soon as a sore appears. Once it starts healing, the test is more likely to miss the virus.

        ## If you have no symptoms: blood tests
        Type-specific IgG blood tests look for antibodies to HSV-1 and HSV-2. Things to know:
        - Antibodies can take several weeks to a few months to show up after a new infection.
        - IgM tests are not recommended for diagnosing herpes.
        - A positive HSV-1 result cannot tell you whether the infection is oral or genital.
        - Low-positive results on some common HSV-2 tests can be false positives. The CDC advises confirming them with a second, different test.

        ## Should everyone be tested?
        The CDC does not currently recommend routine herpes blood tests for people without symptoms, mostly because of false positives. Testing can still make sense if a partner has herpes, if you want to know your status before a new relationship, or if you have had symptoms you were not sure about.

        ## Reading your result
        Ask for the actual result, including the type and, for blood tests, the index value. A clinician who knows herpes testing can help you interpret it. If you test positive, read [Dating after an HSV diagnosis](/dating-after-diagnosis) next.
      `,
    }),
    article({
      slug: 'managing-herpes-outbreaks', category: 'Health facts', title: 'Managing outbreaks: triggers, comfort and treatment', ...health,
      summary: 'What tends to set off an outbreak, and how to feel better faster.',
      seoTitle: 'How to manage a herpes outbreak: triggers and relief',
      seoDescription: 'Common herpes outbreak triggers, simple comfort measures, when to start antivirals, and when to call your doctor.',
      sources: [SRC.cdcTx, SRC.asha], related: ['suppressive-therapy', 'herpes-facts', 'herpes-stigma-and-mental-health'],
      body: `
        Outbreaks usually become fewer and milder over time, especially after the first year. Knowing your patterns helps you get ahead of them.

        ## Common triggers
        People report different triggers, and some never find one. Common ones include:
        - stress and poor sleep
        - illness, fever or a weakened immune system
        - friction or irritation of the skin
        - hormonal changes, such as around a period
        - strong sun exposure (especially for oral HSV-1)

        ## Catch it early
        Many people feel tingling, itching or nerve pain hours to a day before sores appear. If your doctor has given you episodic treatment, starting it at this stage works best.

        ## Comfort measures
        - Keep the area clean and dry, and wear loose cotton underwear.
        - A cool compress can ease pain. Over-the-counter pain relief can help.
        - Some people find it less painful to urinate in a warm bath or while pouring warm water over the area.
        - Avoid touching sores, and wash your hands if you do.

        ## When to call your doctor
        Get medical advice if outbreaks are very frequent, last longer than usual, come with a high fever or severe headache, or if you are pregnant or have a weakened immune system.

        ## Be kind to yourself
        An outbreak is a skin flare, not a judgment. Rest, look after yourself, and remember it will pass.
      `,
    }),
    article({
      slug: 'herpes-disclosure-scripts', category: 'Relationships', title: 'What to say: herpes disclosure scripts that work', reviewedAt: REVIEWED,
      summary: 'Real wording you can borrow for the talk, from a casual date to a serious partner.',
      seoTitle: 'How to tell someone you have herpes: example scripts',
      seoDescription: 'Example words for telling a partner you have herpes, for different situations, plus how to answer the questions that usually follow.',
      related: ['talking-with-a-new-partner', 'when-to-tell-a-partner-about-herpes', 'if-a-partner-tells-you-they-have-herpes'],
      body: `
        The hardest part of disclosure is often finding the first sentence. These are starting points. Change them until they sound like you.

        ## The calm, factual version
        "Before things go further, I want to tell you something because I care about being honest with you. I have herpes. It is really common, I manage it, and I take steps to protect partners. I am happy to answer any questions, and it is fine if you want some time to think."

        ## The lighter version
        "So, I have a confession that is less dramatic than it sounds: I have herpes, like a huge number of adults. I would rather tell you now than later. Ask me anything."

        ## For someone you are already close to
        "I really like where this is going, and that is exactly why I want you to know something. I have herpes. I did not want it to be a secret between us."

        ## Questions you will probably hear
        Have short answers ready:
        - **How did you get it?** You do not owe details. "From a past partner, probably someone who did not know they had it" is enough.
        - **What is the risk for me?** Explain what you do: [medication, timing and condoms](/reducing-herpes-transmission).
        - **Do I have it?** Possibly. Many people carry it without knowing. A [test](/herpes-testing) can tell them.

        ## What not to do
        - Do not apologize for having it as if you did something wrong.
        - Do not do it by text if you can avoid it, or right before or during sex.
        - Do not over-explain. Short and calm reads as confident.

        ## After the talk
        Give them space. Many people come back after a day with a couple of questions and a yes. And if someone reacts cruelly, they showed you who they are before you got more involved.

        Or skip the talk entirely: on ${n}, everyone already knows.
      `,
    }),
    article({
      slug: 'when-to-tell-a-partner-about-herpes', category: 'Relationships', title: 'When to tell: timing the herpes talk', reviewedAt: REVIEWED,
      summary: 'Not on the first message, but always before things get physical.',
      seoTitle: 'When should you tell someone you have herpes?',
      seoDescription: 'When to disclose herpes to someone you are dating: why most people wait until there is real interest but always before intimacy.',
      related: ['herpes-disclosure-scripts', 'talking-with-a-new-partner', 'dating-after-diagnosis'],
      body: `
        There is one firm rule and a lot of room around it. The rule: **tell before any sexual contact**, so your partner can make an informed choice. Everything else is up to you.

        ## Too early
        You do not need to put it in your first message or announce it on a first coffee date. Someone you have just met has not earned your medical history yet, and leading with it can make herpes seem bigger than it is.

        ## The sweet spot
        Most people tell after a few dates, once there is real interest on both sides but before things get physical. By then the other person knows you as a person, and herpes is one fact among many.

        ## Too late
        Telling after sex, or not at all, takes away your partner's choice and can end the relationship over the secret rather than the virus. In some places it can also have legal consequences.

        ## Choose the setting
        Pick a private, calm moment when neither of you is rushed, tipsy or about to leave. A walk, a quiet evening at home, or a phone or video call if you are not yet meeting often.

        ## If you are already in a relationship
        If you are diagnosed while in a relationship, tell your partner soon. Remember that herpes can be dormant for years, so a new diagnosis does not necessarily mean anyone cheated. A doctor can help explain that.

        ## Skip the timing question
        Dating within the herpes community removes the question completely. On ${n}, everyone has had this conversation already.
      `,
    }),
    article({
      slug: 'if-a-partner-tells-you-they-have-herpes', category: 'Relationships', title: 'When a partner tells you they have herpes', ...health,
      summary: 'For the person hearing the news: what it means, what to ask and how to respond well.',
      seoTitle: 'My partner has herpes: what to know and what to ask',
      seoDescription: 'Your partner told you they have herpes. What it means for you, how big the risk really is, good questions to ask, and how to respond kindly.',
      sources: [SRC.who, SRC.cdc], related: ['reducing-herpes-transmission', 'herpes-facts', 'herpes-testing'],
      body: `
        If someone you are dating just told you they have herpes, they trusted you with something hard to say. How you respond matters, whatever you decide.

        ## First, some perspective
        Herpes is extremely common. Most adults carry at least one type of herpes simplex virus, and many people with genital herpes do not know they have it. Someone who tells you is the safer partner, not the riskier one: they know, and they take steps.

        ## Good questions to ask
        - Which type do you have, HSV-1 or HSV-2?
        - How often do you get outbreaks?
        - Do you take daily medication, or would you consider it?
        - What do you do to protect partners?

        ## Your risk
        With daily medication, avoiding contact during outbreaks and using condoms, the risk of transmission drops a lot. See [How to lower the risk of passing on herpes](/reducing-herpes-transmission). You may also want a [test](/herpes-testing): you might already have the same type.

        ## How to respond
        - Thank them for telling you.
        - It is fine to ask for time to think and read.
        - Avoid jokes, blame or questions about who they got it from.
        - Whatever you decide, keep what they told you private.

        Many happy, long-term couples include one partner with herpes and one without. It is a manageable part of a relationship, not a verdict on one.
      `,
    }),
    article({
      slug: 'dating-someone-who-also-has-herpes', category: 'Relationships', title: 'Dating someone who also has herpes', ...health,
      summary: 'Same type, different types, and why so many members feel relief here.',
      seoTitle: 'Dating someone who also has herpes: what you should know',
      seoDescription: 'What it means when both partners have herpes: same type versus different types, whether you can be reinfected, and how to talk about it.',
      sources: [SRC.cdcTx, SRC.asha], related: ['reducing-herpes-transmission', 'genital-hsv-1', 'dating-after-diagnosis'],
      body: `
        For many people with herpes, dating someone who has it too is a huge relief. No disclosure anxiety, no worrying about passing it on, just two people getting to know each other.

        ## If you have the same type
        If you both have HSV-2, or both have genital HSV-1, you will generally not catch the same type again from each other. Most couples in this situation do not need to take special precautions against herpes. You still need to think about other STIs and pregnancy.

        ## If you have different types
        If one of you has HSV-1 and the other HSV-2, you can still pass your type to each other. Having HSV-1 may make an HSV-2 infection milder, but it does not fully protect you. The usual [risk-reduction steps](/reducing-herpes-transmission) still apply.

        ## If one of you is not sure
        Many people know they have herpes but not which type, or where. A swab during an outbreak or a type-specific blood test can answer this. See [Herpes testing explained](/herpes-testing).

        ## It is about more than herpes
        Shared status is a great start, but it is not a relationship on its own. Look for the same things you would want in anyone: kindness, shared values, chemistry and someone who makes you laugh.

        That is what ${n} is for: a place where herpes is the least interesting thing about you.
      `,
    }),
    article({
      slug: 'genital-hsv-1', category: 'Health facts', title: 'Genital HSV-1: what is different', ...health,
      summary: 'The "cold sore virus" now causes a large share of genital herpes. It tends to be milder.',
      seoTitle: 'Genital HSV-1: symptoms, recurrences and what it means for dating',
      seoDescription: 'Genital herpes caused by HSV-1 is increasingly common. How it differs from HSV-2, how often it recurs and what it means for partners.',
      sources: [SRC.who, SRC.cdcTx], related: ['herpes-facts', 'dating-someone-who-also-has-herpes', 'herpes-testing'],
      body: `
        HSV-1 used to be thought of as the "oral" type. Today it causes a large and growing share of new genital herpes infections, mostly passed through oral sex.

        ## How it differs from genital HSV-2
        - **Fewer outbreaks.** Genital HSV-1 tends to recur much less often than genital HSV-2, and many people have few or no outbreaks after the first year.
        - **Less shedding.** It also tends to shed less often without symptoms, which lowers the risk to partners.
        - **Same first outbreak.** The first episode can be just as uncomfortable as with HSV-2.

        ## Partners who already have HSV-1
        Most adults already carry HSV-1, usually orally. Someone who already has HSV-1 is much less likely to catch it again in a new place, though it is not impossible.

        ## Testing can be confusing
        A blood test can show you have HSV-1 but not whether it is oral or genital. A swab of a sore is the only way to know the location. See [Herpes testing explained](/herpes-testing).

        ## Should you disclose it?
        Yes, before sexual contact, for the same reasons as HSV-2. The conversation is often easier, because the type is so common and usually mild.
      `,
    }),
    article({
      slug: 'herpes-and-pregnancy', category: 'Health facts', title: 'Herpes and pregnancy: what to know', ...health,
      summary: 'Most people with herpes have healthy babies. Here is what to plan with your doctor.',
      seoTitle: 'Herpes and pregnancy: risks, treatment and a healthy delivery',
      seoDescription: 'Most people with herpes have healthy pregnancies and babies. When the risk is highest, what doctors usually recommend and what to ask.',
      sources: [SRC.cdcTx, SRC.who], related: ['suppressive-therapy', 'herpes-facts', 'dating-someone-who-also-has-herpes'],
      body: `
        Wanting a family is one of the first worries people have after a herpes diagnosis. The reassuring news: the vast majority of people with herpes have healthy pregnancies and healthy babies.

        ## When the risk is highest
        The main concern is neonatal herpes, a rare but serious infection in newborns. The risk is highest when someone **catches herpes for the first time late in pregnancy**, because their body has not yet made antibodies to pass to the baby. For people who had herpes before pregnancy, the risk is low.

        ## What doctors usually recommend
        - Tell your prenatal care provider that you or your partner have herpes, even if you have not had an outbreak in years.
        - Many providers offer daily antiviral medicine from about 36 weeks to reduce the chance of an outbreak at delivery.
        - At labor, you will be checked for sores or warning symptoms. If they are present, a cesarean birth is usually recommended.

        ## If your partner has herpes and you do not
        Talk with your provider. During the third trimester in particular, you may be advised to avoid sexual contact that could pass herpes on, including oral sex from a partner with cold sores.

        ## Trying to conceive
        Couples where one partner has herpes conceive naturally all the time. Your doctor can help you plan around [transmission risk](/reducing-herpes-transmission).
      `,
    }),
    article({
      slug: 'herpes-stigma-and-mental-health', category: 'Community and wellbeing', title: 'Herpes stigma and your mental health', reviewedAt: REVIEWED,
      summary: 'The emotional side is often harder than the physical. You are not alone in that.',
      seoTitle: 'Coping with a herpes diagnosis: stigma, shame and mental health',
      seoDescription: 'Why a herpes diagnosis can hit so hard emotionally, how people move past shame, and where to find support.',
      sources: [SRC.asha], related: ['dating-after-diagnosis', 'finding-herpes-support-groups', 'herpes-myths'],
      body: `
        For most people, herpes is a minor physical condition and a major emotional one. If you feel ashamed, anxious or like damaged goods, those feelings are very common, and they do fade.

        ## Why it hurts so much
        Herpes jokes are everywhere, and many of us absorbed them long before diagnosis. The stigma is far bigger than the virus. The facts help: herpes is extremely common, usually mild and manageable, and says nothing about your worth or your choices.

        ## Things that help
        - **Learn the facts.** Fear shrinks with information. Start with [Herpes facts](/herpes-facts).
        - **Talk to someone who gets it.** A friend who has it, a support group or an online community. See [Finding herpes support groups](/finding-herpes-support-groups).
        - **Notice the story you tell yourself.** "No one will ever want me" is a feeling, not a fact. People with herpes date, marry and have families every day.
        - **Give it time.** Most people say the first months were the hardest.

        ## When to get help
        If you are struggling with low mood, anxiety or thoughts of harming yourself, please reach out to a doctor or mental health professional. In the US you can call or text 988, the Suicide and Crisis Lifeline. Outside the US, your doctor or local emergency number can connect you to support.

        ## You are still you
        A diagnosis does not change your humor, your kindness or what you have to offer someone. On ${n}, members are reminded of that every day.
      `,
    }),
    article({
      slug: 'herpes-myths', category: 'Health facts', title: 'Herpes myths that will not go away', ...health,
      summary: 'Toilet seats, "dirty" people and the end of your love life: none of it is true.',
      seoTitle: 'Common herpes myths, and the facts',
      seoDescription: 'The most common myths about herpes, from toilet seats to "only promiscuous people get it", and what the evidence actually says.',
      sources: [SRC.cdc, SRC.who, SRC.asha], related: ['herpes-facts', 'is-there-a-cure-for-herpes', 'herpes-stigma-and-mental-health'],
      body: `
        Herpes myths do real damage, mostly to people's self-esteem. Here are the big ones.

        Myth: You can catch herpes from toilet seats or towels
        No. Herpes spreads through direct skin contact. You will not get it from toilets, bedding or swimming pools.

        Myth: Only promiscuous people get herpes
        No. Many people get herpes from their first or only partner, often someone who did not know they had it. Most adults carry at least one type of HSV.

        Myth: You can tell if someone has herpes
        No. Most people with herpes have no obvious symptoms most of the time, and many do not know they have it.

        Myth: Herpes always means constant outbreaks
        No. Outbreaks usually become rarer and milder over time, and daily medication prevents most of them.

        Myth: You cannot spread herpes without symptoms
        Unfortunately, you can. Asymptomatic shedding is how most herpes is passed on, which is why [risk-reduction steps](/reducing-herpes-transmission) matter.

        Myth: There is a natural cure
        No. There is no cure of any kind yet. See [Is there a cure for herpes?](/is-there-a-cure-for-herpes)

        Myth: Herpes means you cannot have children
        No. Most people with herpes have healthy pregnancies and babies. See [Herpes and pregnancy](/herpes-and-pregnancy).

        Myth: Your dating life is over
        Not even close. Millions of people with herpes are dating right now, many of them on sites like ${n}.
      `,
    }),
    article({
      slug: 'finding-herpes-support-groups', category: 'Community and wellbeing', title: 'Finding herpes support groups and social groups near you', reviewedAt: REVIEWED,
      summary: 'Most local groups hide in private Facebook groups. Here is how people find them.',
      seoTitle: 'Herpes support groups and social groups near you: how to find them',
      seoDescription: 'Local herpes social and support groups exist in most big cities, but they stay private. How to find one, what to expect and how to stay discreet.',
      related: ['herpes-stigma-and-mental-health', 'privacy-when-dating-with-herpes', 'dating-someone-who-also-has-herpes'],
      body: `
        In most large cities there are social groups for people with herpes: potlucks, game nights, happy hours, hikes. They can be life-changing. They are also hard to find, because members understandably keep them private.

        ## Why they are hidden
        Nobody wants to be outed. Most groups live in private or hidden Facebook groups, invite-only chats or email lists, and new members usually need an introduction or a short screening conversation.

        ## How people find them
        - **Ask a sexual health clinic.** Clinic staff and counselors often know local groups.
        - **Search for a regional website.** Some groups keep a simple public page with an email address for enquiries, such as DFW Friends in the Dallas–Fort Worth area at [dfwfriends.org](https://dfwfriends.org).
        - **Ask in online communities.** Members of herpes forums and communities often share local contacts privately.
        - **Ask on ${n}.** Members near you may already belong to a local group.

        ## What to expect
        Most groups are social first: friendly people, ordinary conversation, and the relief of not having to explain. Many welcome singles and people in relationships, and some include partners who do not have herpes.

        ## Staying discreet
        - Use a first name only until you are comfortable.
        - Check the group's privacy rules: no photos, no sharing member names.
        - Meet in public for the first event, like any meetup with people you have not met.

        ## Run a group?
        If you organize a local group and want a discreet way for people to find you, contact us. We are building ways for ${n} to help local groups grow without anyone being outed.
      `,
    }),
    article({
      slug: 'privacy-when-dating-with-herpes', category: 'Safety', title: 'Staying private while dating with herpes', reviewedAt: REVIEWED,
      summary: 'How to protect your privacy on dating sites, in messages and when you meet.',
      seoTitle: 'Privacy tips for dating with herpes',
      seoDescription: 'How to keep your herpes status private while dating online: photos, usernames, messaging, screenshots and what to do if someone threatens to out you.',
      related: ['spotting-romance-scams', 'herpes-disclosure-scripts', 'finding-herpes-support-groups'],
      body: `
        You decide who knows about your health. These habits keep it that way.

        ## On your profile
        - Use a username that is not your real name or the handle you use on other social media.
        - Pick photos that are not on your public social profiles, so a reverse image search does not lead back to you.
        - Leave out your employer, your exact neighborhood and anything else that identifies you quickly.

        ## In messages
        - Keep conversations on the site until you trust someone. ${n} screens messages for scams. Other apps do not.
        - Share your phone number or social media only when you are ready.
        - Remember that anything you send can be screenshotted.

        ## When you meet
        Meet in public, tell a friend where you will be, and get yourself there and back. See our [safety tips](/safety-tips).

        ## On ${n}
        Profiles are never public or visible to search engines. Members verify by email or phone before they can browse. Private photos are shown only to people you approve, and you can revoke access at any time. Billing shows a discreet name.

        ## If someone threatens to out you
        Do not pay or negotiate. Save the messages, block the person and report them to us. In many places, threatening to reveal someone's health status for money is a crime that you can report to the police.
      `,
    }),
    article({
      slug: 'writing-your-afterh-profile', category: 'Getting started', title: 'Writing a dating profile when you have herpes', reviewedAt: REVIEWED,
      summary: 'Herpes is the one thing you do not need to explain here. Write about everything else.',
      seoTitle: 'Dating profile tips for people with herpes',
      seoDescription: 'How to write a dating profile that gets replies when you have herpes: what to share, photos that protect your privacy, and opening messages.',
      related: ['dating-after-diagnosis', 'privacy-when-dating-with-herpes', 'dating-someone-who-also-has-herpes'],
      body: `
        On ${n}, everyone already knows the hard part. That frees your profile to do its real job: show who you are.

        ## Lead with your life
        Write about what you do on a good weekend, what you are into, and what you are hoping to find. Specific beats general: "trying every taco place in town" says more than "I like food".

        ## Say what you want
        Something serious, something casual, friendship first? Saying so saves everyone time.

        ## Photos
        - A clear, recent photo of your face gets far more replies.
        - If you are worried about privacy, use photos that are not on your other social media, or keep some as private photos that only approved members can see.
        - Add one photo of you doing something you enjoy.

        ## Your status
        You can share your type, keep it general, or choose "Prefer not to say". There is no wrong answer.

        ## Your first message
        Mention something specific from their profile and ask a question. "You hiked Zion? I have been wanting to. Which trail would you do first?" beats "hey".

        ## Keep it light
        Your profile is not a confession. Herpes brought you here, but your sense of humor is what people will remember.
      `,
    }),
  ];
}
