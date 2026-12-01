// AfterH article library, part 3: health facts (added Dec 2026). Figures were checked on REVIEWED against the sources
// on each article: WHO fact sheet (May 2025), CDC STI Treatment Guidelines, NCHS Data Brief 304, Martin et al. 2009
// (condoms) and Tronstein et al. 2011 (shedding). Never claim or imply a cure.
import { article, type PageDraft } from '../content';
import type { Site } from '../types';
import { SRC } from './afterh';

const REVIEWED = '2026-12-01';
const health = { notice: 'medical' as const, reviewedAt: REVIEWED };
const S = {
  nchs: { title: 'CDC NCHS Data Brief 304: Prevalence of HSV-1 and HSV-2 in persons aged 14–49, United States, 2015–2016', url: 'https://www.cdc.gov/nchs/products/databriefs/db304.htm' },
  martin: { title: 'Martin et al., A pooled analysis of the effect of condoms in preventing HSV-2 acquisition (Arch Intern Med, 2009)', url: 'https://pubmed.ncbi.nlm.nih.gov/19597073/' },
  tronstein: { title: 'Tronstein et al., Genital shedding of HSV among symptomatic and asymptomatic persons with HSV-2 (JAMA, 2011)', url: 'https://pubmed.ncbi.nlm.nih.gov/21486977/' },
  nhs: { title: 'NHS: Genital herpes', url: 'https://www.nhs.uk/conditions/genital-herpes/' },
  nhsSymptoms: { title: 'NHS: Genital herpes symptoms', url: 'https://www.nhs.uk/conditions/genital-herpes/symptoms/' },
  cdcEye: { title: 'CDC: What causes HSV (herpes simplex virus) keratitis', url: 'https://www.cdc.gov/contact-lenses/causes/what-causes-hsv-herpes-simplex-virus-keratitis.html' },
  fda: { title: 'U.S. FDA: Health fraud scams', url: 'https://www.fda.gov/consumers/health-fraud-scams' },
};

export function afterhHealthArticles(site: Site): PageDraft[] {
  const n = site.name;
  return [
    article({
      slug: 'hsv-1-vs-hsv-2', category: 'Health facts', title: 'HSV-1 vs HSV-2: what is the difference?', ...health,
      summary: 'Two closely related viruses, either of which can affect the mouth or genitals. What actually differs is how often they come back.',
      seoTitle: 'HSV-1 vs HSV-2: Differences, Symptoms and Recurrence',
      seoDescription: 'HSV-1 and HSV-2 explained: where each usually shows up, how often genital infections come back, how they spread and what the difference means for dating.',
      sources: [SRC.who, SRC.cdcTx, S.nchs],
      related: ['herpes-facts', 'genital-hsv-1', 'herpes-testing'],
      body: `
        Herpes simplex comes in two types, HSV-1 and HSV-2. They are close cousins, and the old rule of "HSV-1 above the waist, HSV-2 below" is no longer true.

        ## HSV-1
        - Very common: the World Health Organization estimates that about 64% of people under 50 worldwide have it.
        - Usually picked up in childhood and causes cold sores around the mouth.
        - Increasingly causes genital herpes too, mostly through oral sex.
        - Genital HSV-1 tends to come back far less often than genital HSV-2, and sheds less over time.

        ## HSV-2
        - The WHO estimates about 13% of people aged 15 to 49 worldwide have it. In the US, about 12% of people aged 14 to 49 do.
        - Almost always genital.
        - More likely to cause repeat outbreaks and to shed without symptoms.

        ## What they have in common
        - Both spread through skin-to-skin contact, including when there are no symptoms.
        - Both stay in the body for life. There is no cure for either yet.
        - The same antiviral medicines treat both.

        ## Why your type matters
        Knowing your type helps you predict how often outbreaks may come back and talk accurately with partners. A swab of a fresh sore is the best way to find out. See [Herpes testing explained](/herpes-testing).

        ## Can you have both?
        Yes. Having one type does not protect you from getting the other, though having HSV-1 may make a new HSV-2 infection milder.

        ## Common questions
        Is HSV-2 worse than HSV-1?
        Not in terms of health. HSV-2 genital infections tend to recur more often, but both are manageable with the same medicines.

        Can HSV-1 be genital?
        Yes. A large share of new genital herpes infections are HSV-1, mostly passed on through oral sex. See [Genital HSV-1](/genital-hsv-1).
      `,
    }),
    article({
      slug: 'herpes-symptoms', category: 'Health facts', title: 'Herpes symptoms in women and men', ...health,
      summary: 'Many people never notice symptoms. When they do appear, here is what they look and feel like.',
      seoTitle: 'Herpes Symptoms in Women and Men: What to Look For',
      seoDescription: 'Common genital and oral herpes symptoms in women and men, what a first outbreak feels like, mild symptoms people miss, and when to see a doctor.',
      sources: [SRC.cdc, SRC.who, S.nhsSymptoms],
      related: ['first-herpes-outbreak', 'is-it-herpes', 'herpes-warning-signs'],
      body: `
        Most people with herpes do not know they have it, because their symptoms are mild, brief or missing. When symptoms do appear, they follow a fairly typical pattern.

        ## Common symptoms
        - Small blisters that break into painful sores, then crust and heal.
        - Tingling, itching or burning in the area before blisters appear.
        - Pain when peeing if sores touch urine.
        - During a first outbreak, flu-like symptoms such as fever, aches and swollen glands in the groin or neck.

        ## In women
        Sores can appear on the vulva, around the vagina, on the buttocks or thighs, or inside on the cervix where they can not be seen. Unusual discharge and pain when peeing are common in a first outbreak.

        ## In men
        Sores usually appear on the penis, scrotum, buttocks, thighs or around the anus. They can be mistaken for chafing, an ingrown hair or a small cut.

        ## Oral herpes
        Cold sores usually appear on or around the lips. A first oral infection, often in childhood, can cause sores inside the mouth and on the gums.

        ## Mild symptoms people miss
        A small red patch, a split in the skin, an itchy spot or a single bump that heals in a few days can all be herpes. See [Is it herpes or something else?](/is-it-herpes)

        ## When to see a doctor
        See a doctor or sexual health clinic while sores are fresh. A swab within the first few days gives the most reliable result. See [Herpes testing explained](/herpes-testing). Get urgent care for sores near the eye, severe pain, trouble peeing, a stiff neck or a bad headache.
      `,
    }),
    article({
      slug: 'first-herpes-outbreak', category: 'Health facts', title: 'Your first herpes outbreak: what to expect', ...health,
      summary: 'First outbreaks are usually the worst. How long they last, how to get through one, and why later ones are milder.',
      seoTitle: 'First Herpes Outbreak: How Long It Lasts and What Helps',
      seoDescription: 'What a first herpes outbreak is like, how long it usually lasts, treatment that shortens it, comfort tips, and why later outbreaks are usually shorter and milder.',
      sources: [SRC.cdcTx, SRC.who, S.nhs],
      related: ['managing-herpes-outbreaks', 'herpes-symptoms', 'do-herpes-outbreaks-get-better'],
      body: `
        If you are in the middle of a first outbreak, it may feel like it will never end. It will, and for most people later outbreaks are much milder or never come at all.

        ## When it starts
        Symptoms usually start within about 2 to 12 days of being infected, although many people never get a first outbreak they notice. A first noticeable outbreak can also happen years after infection.

        ## What it is like
        A true first outbreak is often the most severe. It can include several painful sores, flu-like symptoms, swollen glands and pain when peeing. Without treatment it can take two to four weeks to heal fully.

        ## Get treatment quickly
        See a doctor as soon as you can. Antiviral medicine taken for 7 to 10 days, as US treatment guidelines recommend for a first episode, can shorten it and ease symptoms. Ask for a swab of a sore to confirm the diagnosis and type.

        ## Comfort tips
        - Take pain relief such as acetaminophen or ibuprofen if it is safe for you.
        - Soak in a warm, shallow salt bath, then pat dry.
        - Wear loose cotton underwear and clothes.
        - If peeing stings, pour lukewarm water over the area while you go, or pee in a bath.
        - Wash your hands after touching sores, especially before touching your eyes.

        ## Afterwards
        Recurrences are usually shorter and milder, often lasting under a week. Many people with genital HSV-1 rarely or never have another. See [Do herpes outbreaks get better over time?](/do-herpes-outbreaks-get-better) and [Managing outbreaks](/managing-herpes-outbreaks).

        ## Avoid contact until healed
        Avoid sexual contact with the area until every sore has fully healed and the skin is back to normal.
      `,
    }),
    article({
      slug: 'herpes-warning-signs', category: 'Health facts', title: 'Herpes warning signs: knowing an outbreak is coming', ...health,
      summary: 'Tingling, itching or nerve pain often comes before an outbreak. Learning your signs helps you protect partners.',
      seoTitle: 'Herpes Prodrome: Early Warning Signs of an Outbreak',
      seoDescription: 'The early warning signs of a herpes outbreak, called the prodrome: tingling, itching, burning and nerve pain. What to do when you feel them, including medicine.',
      sources: [SRC.cdcTx, SRC.asha],
      related: ['managing-herpes-outbreaks', 'reducing-herpes-transmission', 'suppressive-therapy'],
      body: `
        Many people with herpes feel an outbreak coming hours or a day or two before anything shows. These early symptoms are called the prodrome.

        ## Common warning signs
        - Tingling, itching or burning where sores usually appear.
        - Shooting or aching pain in the buttocks, hips or down the legs.
        - A feeling of pressure or sensitivity in the area.
        - Feeling run down or slightly unwell.

        Not everyone gets warning signs, and they can be different each time.

        ## Why they matter
        The virus can be active on the skin during the prodrome, even before a sore appears. Treat warning signs like an outbreak: avoid sexual contact with the area until you are sure nothing is developing, or until any sore has fully healed.

        ## Episodic treatment
        If you do not take daily medicine, your doctor can give you antiviral pills to keep at home. Starting them at the first sign can shorten an outbreak or sometimes stop it. Guidelines describe short courses of one to five days, depending on the medicine.

        ## Keep a simple diary
        Note when warning signs and outbreaks happen, and anything going on at the time: stress, illness, poor sleep, friction or your menstrual cycle. Patterns help you and your doctor decide whether [daily therapy](/suppressive-therapy) makes sense.
      `,
    }),
    article({
      slug: 'is-it-herpes', category: 'Health facts', title: 'Is it herpes or something else?', ...health,
      summary: 'Ingrown hairs, razor burn, pimples, thrush and more can look like herpes. Only a test can tell for sure.',
      seoTitle: 'Is It Herpes? Herpes vs Ingrown Hair, Pimple or Razor Burn',
      seoDescription: 'How herpes differs from ingrown hairs, pimples, razor burn, yeast infections and other skin problems, and why a swab test is the only way to know for sure.',
      sources: [SRC.cdc, S.nhsSymptoms],
      related: ['herpes-symptoms', 'herpes-testing', 'first-herpes-outbreak'],
      body: `
        Plenty of things cause bumps, sores or itching in the genital area. Some look a lot like herpes. Here are general differences, but only a test can give you an answer.

        ## Herpes
        Small fluid-filled blisters, often in a cluster, that break into shallow, painful sores and crust over. Often tingling or burning first. Tends to come back in the same general area.

        ## Ingrown hair
        A single raised bump around a hair follicle, sometimes with a visible hair or a white head. Usually tender rather than burning, and does not form a cluster of blisters.

        ## Pimple or blocked pore
        A firm bump with a white or yellow center. Usually one at a time and not preceded by tingling.

        ## Razor burn or chafing
        Red, irritated skin or small red bumps where you shaved or where clothing rubs. Shows up soon after shaving or exercise.

        ## Yeast infection (thrush)
        Itching, redness and soreness, often with a thick white discharge. Usually no blisters, though scratching can cause small splits.

        ## Other conditions to rule out
        Syphilis can cause a painless sore. Other conditions such as skin allergies, eczema or small tears from sex can also look similar. That is why a clinic visit matters.

        ## How to find out
        Visit a doctor or sexual health clinic while the sore is fresh, ideally in the first few days. A swab can confirm herpes and its type. See [Herpes testing explained](/herpes-testing). Avoid sexual contact with the area until you know.
      `,
    }),
    article({
      slug: 'asymptomatic-shedding', category: 'Health facts', title: 'Asymptomatic shedding: herpes without symptoms', ...health,
      summary: 'Herpes can spread when there are no symptoms. How often that happens, and what lowers it.',
      seoTitle: 'Asymptomatic Herpes Shedding: How Often It Happens',
      seoDescription: 'What asymptomatic herpes shedding is, how often HSV-2 is shed without symptoms according to research, why it matters for partners and how medicine lowers it.',
      sources: [S.tronstein, SRC.cdcTx, SRC.corey],
      related: ['reducing-herpes-transmission', 'suppressive-therapy', 'hsv-1-vs-hsv-2'],
      body: `
        Herpes can be active on the skin even when you feel completely fine. This is called asymptomatic (or subclinical) shedding, and it is how most herpes is passed on.

        ## How often it happens
        A well-known study measured genital HSV-2 shedding with daily swabs.
        - People who had noticed symptoms shed virus on about 20% of days.
        - People who had never noticed symptoms shed on about 10% of days.
        - Most shedding days happened with no sores at all.

        Genital HSV-1 sheds much less, and shedding of both types tends to drop after the first year.

        ## Why it matters
        You can not always tell when you are contagious. That is why lowering risk is about combining steps, not just avoiding outbreaks.

        ## What lowers shedding
        - [Daily antiviral medicine](/suppressive-therapy) reduces shedding and cut transmission by about half in a large study of couples.
        - Condoms lower the risk further. See [Do condoms prevent herpes?](/do-condoms-prevent-herpes)
        - Avoiding sex during outbreaks and [warning signs](/herpes-warning-signs) removes the highest-risk days.

        ## Keep it in perspective
        Shedding days are not the same as transmission. Many couples where one partner has herpes go years without passing it on, especially when they combine these steps. See [How to lower the risk of passing on herpes](/reducing-herpes-transmission).
      `,
    }),
    article({
      slug: 'do-condoms-prevent-herpes', category: 'Health facts', title: 'Do condoms prevent herpes?', ...health,
      summary: 'Condoms lower the risk of herpes but do not remove it. Here is what the research shows.',
      seoTitle: 'Do Condoms Prevent Herpes? What the Research Shows',
      seoDescription: 'How well condoms protect against herpes, why they do not block it completely, and how combining condoms with medicine and timing lowers risk much further.',
      sources: [S.martin, SRC.cdc, SRC.corey],
      related: ['reducing-herpes-transmission', 'sex-and-intimacy-with-herpes', 'asymptomatic-shedding'],
      body: `
        Condoms help, but they are not a complete barrier against herpes, because the virus can be shed from skin a condom does not cover.

        ## What the research shows
        A pooled analysis of six studies found that people who used condoms every time had about a 30% lower risk of getting HSV-2 than people who never used them. Each act of unprotected sex raised the risk. The benefit was similar for men and women.

        ## Why not more?
        Herpes spreads through skin-to-skin contact. Sores and shedding can happen on the base of the penis, the scrotum, the vulva, the buttocks or the thighs, areas a condom does not cover.

        ## Stacking protection
        Condoms work best combined with other steps:
        - Avoid sex during outbreaks and [warning signs](/herpes-warning-signs).
        - Take [daily antiviral medicine](/suppressive-therapy), which halved transmission in a large study of couples.
        - Use condoms or dental dams every time, from start to finish.

        Each step lowers the risk, and together they lower it a lot. See [How to lower the risk of passing on herpes](/reducing-herpes-transmission).

        ## Condoms still matter for other reasons
        Condoms protect well against HIV, gonorrhea, chlamydia and other STIs that herpes medicine does nothing for.

        ## Common questions
        Can you get herpes while using a condom?
        Yes, it is possible, because herpes can be on skin the condom does not cover. Condoms lower the risk but do not remove it.

        Do dental dams protect against herpes during oral sex?
        They lower the risk in the same way condoms do. Avoiding oral sex during cold sores or genital outbreaks matters most.
      `,
    }),
    article({
      slug: 'can-you-get-herpes-from-kissing', category: 'Health facts', title: 'Can you get herpes from kissing?', ...health,
      summary: 'Yes, mostly HSV-1, especially during a cold sore. What spreads herpes and what does not.',
      seoTitle: 'Can You Get Herpes From Kissing, Oral Sex or Sharing Drinks?',
      seoDescription: 'How herpes spreads by kissing and oral sex, why cold sores are HSV-1, what does not spread herpes, and how to protect a partner when you have cold sores.',
      sources: [SRC.who, SRC.cdc, SRC.asha],
      related: ['hsv-1-vs-hsv-2', 'genital-hsv-1', 'herpes-myths'],
      body: `
        Yes. Kissing is the most common way HSV-1, the virus behind cold sores, spreads. Most people pick it up in childhood from a kiss from a relative.

        ## When kissing spreads herpes
        The risk is highest when there is a cold sore or the tingling that comes before one. HSV-1 can also be shed from the mouth with no symptoms, so it can spread without a visible sore, though less often.

        ## Oral sex
        Someone with a cold sore can pass HSV-1 to a partner's genitals during oral sex. This is now a leading cause of new genital herpes. Genital herpes can also pass to a partner's mouth, though that is less common. See [Genital HSV-1](/genital-hsv-1).

        ## Sharing drinks, lip balm or utensils
        HSV-1 can pass by sharing things that touch the lips, especially during a cold sore, though this is much less common than kissing. Simple rule: do not share during a cold sore.

        ## What does not spread herpes
        Toilet seats, towels, bedding, swimming pools, hugging and shaking hands. The virus does not live long outside the body. See [Herpes myths](/herpes-myths).

        ## If you get cold sores
        - Skip kissing and oral sex from the first tingle until the sore has fully healed.
        - Do not kiss newborn babies if you have a cold sore. HSV can be serious for them.
        - Ask a doctor about antiviral medicine if cold sores come often.

        ## Does having HSV-1 by mouth protect me?
        It makes it much less likely you will get HSV-1 in another place, but it does not protect against HSV-2.
      `,
    }),
    article({
      slug: 'herpes-medications-compared', category: 'Health facts', title: 'Herpes medicines compared: acyclovir, valacyclovir and famciclovir', ...health,
      summary: 'Three proven antivirals treat herpes. How they differ, and how to choose with your doctor.',
      seoTitle: 'Acyclovir vs Valacyclovir vs Famciclovir for Herpes',
      seoDescription: 'The three antiviral medicines for herpes compared: how often you take them, outbreak versus daily use, side effects, cost and questions to ask your doctor.',
      sources: [SRC.cdcTx, SRC.who, SRC.corey, SRC.pritelivir],
      related: ['suppressive-therapy', 'managing-herpes-outbreaks', 'herpes-warning-signs'],
      body: `
        Three antiviral medicines have strong evidence for treating genital herpes: acyclovir, valacyclovir and famciclovir. They all work in a similar way, stopping the virus from copying itself. None of them cure herpes.

        ## Acyclovir
        The oldest and usually the cheapest. It is absorbed less well, so it is taken more often through the day.

        ## Valacyclovir
        A form of acyclovir the body absorbs better, so it is taken once or twice a day. It is the medicine used in the landmark study showing daily treatment halved transmission to partners.

        ## Famciclovir
        Works similarly and is usually taken twice a day for daily therapy. It tends to cost more.

        ## Three ways to use them
        - **First outbreak:** a 7 to 10 day course.
        - **Episodic:** a short course started at the first [warning sign](/herpes-warning-signs) of an outbreak.
        - **Daily (suppressive):** taken every day to prevent outbreaks and lower transmission. See [Daily suppressive therapy](/suppressive-therapy).

        Your doctor will choose the dose for your situation.

        ## Side effects
        Most people have none. The most common are headache and nausea. Drink plenty of water. People with kidney problems may need a different dose.

        ## Newer options
        In October 2026 the FDA approved pritelivir for herpes that no longer responds to standard medicine in adults with weakened immune systems. It is not a cure, and it is not used for most people.

        ## Questions for your doctor
        - Would daily or episodic treatment suit me better?
        - Which medicine is cheapest on my insurance or plan?
        - Should we review the plan once a year? Guidelines suggest checking whether daily treatment is still needed.
      `,
    }),
    article({
      slug: 'herpes-and-hiv', category: 'Health facts', title: 'Herpes and HIV: why the link matters', ...health,
      summary: 'HSV-2 raises the risk of getting HIV about threefold. Here is why, and how to protect yourself.',
      seoTitle: 'Herpes and HIV: Why HSV-2 Raises HIV Risk',
      seoDescription: 'Why HSV-2 roughly triples the risk of getting HIV, what that means for people with herpes, and simple ways to protect yourself, including condoms, testing and PrEP.',
      sources: [SRC.who, SRC.cdcTx],
      related: ['do-condoms-prevent-herpes', 'sex-and-intimacy-with-herpes', 'lgbtq-dating-with-herpes'],
      body: `
        Herpes on its own is manageable, but it does matter for HIV. According to the World Health Organization, HSV-2 infection raises the risk of getting HIV about three times.

        ## Why the risk goes up
        Herpes sores break the skin, which gives HIV an easier way in. Even when there are no sores, herpes draws immune cells to the area that HIV can infect.

        ## If you also have HIV
        People with both infections are more likely to pass HIV on, and herpes outbreaks can be more frequent or severe when the immune system is weakened. Effective HIV treatment helps with both.

        ## Protecting yourself
        - Use condoms with partners whose HIV status you do not know. They protect very well against HIV.
        - Get tested for HIV and other STIs regularly if you have new partners.
        - Ask a doctor about PrEP, a daily or long-acting medicine that prevents HIV.
        - Treat herpes outbreaks promptly and consider [daily suppressive therapy](/suppressive-therapy).

        ## Does herpes medicine prevent HIV?
        No. Studies found that daily herpes medicine did not lower the risk of getting HIV. Condoms, testing and PrEP are what protect against HIV.
      `,
    }),
    article({
      slug: 'do-herpes-outbreaks-get-better', category: 'Health facts', title: 'Do herpes outbreaks get better over time?', ...health,
      summary: 'For most people, yes. Outbreaks usually become rarer and milder over the years.',
      seoTitle: 'Do Herpes Outbreaks Get Better Over Time?',
      seoDescription: 'Why herpes outbreaks usually become less frequent and milder over time, how HSV-1 and HSV-2 differ, and what to do if outbreaks stay frequent.',
      sources: [SRC.cdcTx, SRC.who],
      related: ['first-herpes-outbreak', 'managing-herpes-outbreaks', 'herpes-and-stress'],
      body: `
        For most people, the first year is the hardest, and things get easier after that.

        ## What usually happens
        - The first outbreak is often the most severe.
        - Repeat outbreaks are usually shorter and milder than the first, as the World Health Organization notes.
        - US treatment guidelines note that HSV-2 outbreaks become less frequent over time for many people, and that genital HSV-1 comes back much less often than HSV-2.
        - Shedding without symptoms also drops after the first year.

        ## HSV-1 vs HSV-2
        Many people with genital HSV-1 have one or two outbreaks and then few or none. Genital HSV-2 is more likely to recur, especially in the first year. See [HSV-1 vs HSV-2](/hsv-1-vs-hsv-2).

        ## If outbreaks stay frequent
        Talk to your doctor about [daily suppressive therapy](/suppressive-therapy), which cuts outbreaks for most people. Guidelines suggest reviewing the plan once a year, because many people need it less over time.

        ## Things that may trigger outbreaks
        Common triggers people report include stress, illness, poor sleep, friction, sunburn and the menstrual cycle. See [Herpes and stress](/herpes-and-stress).
      `,
    }),
    article({
      slug: 'herpes-on-other-parts-of-the-body', category: 'Health facts', title: 'Herpes on the fingers, eyes and skin', ...health,
      summary: 'Herpes can occasionally affect fingers, eyes or other skin. Herpes in the eye needs a doctor quickly.',
      seoTitle: 'Herpes on Fingers, Eyes and Skin: Whitlow and Keratitis',
      seoDescription: 'Herpes can sometimes affect the fingers (herpetic whitlow), the eyes (keratitis) or other skin. How to prevent it and why eye symptoms need a doctor quickly.',
      sources: [S.cdcEye, SRC.who, SRC.cdc],
      related: ['managing-herpes-outbreaks', 'herpes-symptoms', 'can-you-get-herpes-from-kissing'],
      body: `
        Herpes usually stays in one area, but now and then it can affect other parts of the body. Knowing the signs helps you act early.

        ## Fingers (herpetic whitlow)
        A painful, swollen fingertip with small blisters, usually from touching a sore and then a cut or a bitten nail. Do not lance or pop it. See a doctor, who may prescribe antiviral medicine.

        ## Eyes (herpes keratitis)
        Herpes in the eye can cause redness, pain, watering, light sensitivity and blurry vision. It is a serious infection of the cornea and needs prompt treatment from a doctor or eye specialist to protect your sight. The CDC notes contact lens wearers should be especially careful with hand hygiene.

        ## Other skin
        Herpes can occasionally appear on the skin elsewhere, for example among wrestlers and rugby players from close contact, or more widely in people with eczema. A doctor can confirm it with a swab.

        ## Simple prevention
        - Avoid touching sores, and wash your hands after applying cream or touching the area.
        - Never touch your eyes or contact lenses after touching a sore without washing first.
        - Do not share towels during an outbreak.

        ## Can I spread it to myself later?
        Spreading it to a new area of your own body is most likely during your first infection, before your body has built antibodies. It is uncommon after that, but hand washing is still a good habit.
      `,
    }),
    article({
      slug: 'how-common-is-herpes', category: 'Health facts', title: 'How common is herpes? The numbers', ...health,
      summary: 'Billions of people carry herpes, and most do not know it. Here are the real numbers.',
      seoTitle: 'How Common Is Herpes? Global and US Statistics',
      seoDescription: 'How many people have herpes: World Health Organization global estimates for HSV-1 and HSV-2 and CDC US figures, plus why most people do not know they have it.',
      sources: [SRC.who, S.nchs],
      related: ['herpes-facts', 'hsv-1-vs-hsv-2', 'herpes-stigma-and-mental-health'],
      body: `
        If you have herpes, you are in very large company. These are the best current estimates.

        ## Worldwide
        The World Health Organization estimates:
        - About 3.8 billion people under 50 have HSV-1, around 64%.
        - About 520 million people aged 15 to 49 have HSV-2, around 13%.
        - About 205 million people aged 15 to 49 had symptomatic genital herpes in 2020.

        ## In the United States
        According to national survey data from the CDC (2015 to 2016), among people aged 14 to 49:
        - About 48% have HSV-1.
        - About 12% have HSV-2. It is more common in women, at about 16%, than in men, at about 8%.

        Both numbers have fallen since the late 1990s, but herpes remains one of the most common infections there is.

        ## Most people do not know
        Most people with HSV-2 have never been diagnosed, because their symptoms are mild or missing or mistaken for something else. Your diagnosis does not make you unusual. It makes you informed.

        ## Why this matters for dating
        When you tell a partner, there is a fair chance they already carry HSV-1 or HSV-2 without knowing. Many people find that fact takes the sting out of disclosure. See [What to say](/herpes-disclosure-scripts).

        ## Find your people
        With numbers like these, there are herpes singles near you. Start with [Herpes dating near me](/herpes-dating-near-me) on ${n}.
      `,
    }),
    article({
      slug: 'lysine-and-natural-remedies-for-herpes', category: 'Health facts', title: 'Lysine and natural remedies for herpes: what the evidence says', ...health,
      summary: 'Some home remedies may soothe symptoms. None cure herpes, and none replace antiviral medicine.',
      seoTitle: 'Lysine and Natural Remedies for Herpes: Do They Work?',
      seoDescription: 'An honest look at lysine, lemon balm, zinc and other natural herpes remedies: what may soothe symptoms, what lacks evidence, and why none of them cure herpes.',
      sources: [SRC.cdcTx, SRC.who, S.fda],
      related: ['herpes-cure-scams', 'managing-herpes-outbreaks', 'herpes-medications-compared'],
      body: `
        Search for herpes and you will find hundreds of natural remedies. Some may help comfort. None cure herpes, and none have the strong evidence that antiviral medicines do.

        ## Lysine
        Lysine is an amino acid sold as a supplement. Small studies have given mixed results, mostly for cold sores, and the evidence is not strong enough for guidelines to recommend it. Some people feel it helps. If you try it, keep taking your prescribed medicine and check with your doctor, especially if you have kidney problems.

        ## Lemon balm, zinc and aloe vera
        Creams with lemon balm, zinc or aloe vera are popular for soothing sores. Evidence is limited and mostly from small studies. They may ease discomfort for some people.

        ## Comfort measures that help
        - Salt baths and keeping the area clean and dry.
        - Loose cotton clothing.
        - A cool compress for pain and itching.
        - Over-the-counter pain relief if it is safe for you.

        See [Managing outbreaks](/managing-herpes-outbreaks).

        ## Remedies to avoid
        - Anything sold as a herpes "cure", "detox" or "protocol". See [Herpes cure scams](/herpes-cure-scams).
        - Undiluted essential oils, bleach, vinegar or other harsh products on sores. They can burn the skin and slow healing.

        ## What works best
        Antiviral medicine is the treatment with the strongest evidence for shortening outbreaks, preventing them and lowering the risk to partners. See [Herpes medicines compared](/herpes-medications-compared).
      `,
    }),
    article({
      slug: 'herpes-and-stress', category: 'Community and wellbeing', title: 'Herpes and stress: breaking the cycle', ...health,
      summary: 'Many people find stress brings on outbreaks, and outbreaks bring on stress. Ways to break the loop.',
      seoTitle: 'Can Stress Cause Herpes Outbreaks? Breaking the Cycle',
      seoDescription: 'Why many people link stress with herpes outbreaks, other common triggers, and practical ways to manage stress, sleep and worry so outbreaks have less hold on you.',
      sources: [SRC.asha, SRC.cdcTx],
      related: ['herpes-stigma-and-mental-health', 'do-herpes-outbreaks-get-better', 'managing-herpes-outbreaks'],
      body: `
        Many people with herpes say outbreaks show up at the worst times: before an exam, after a breakup, during a hard week at work. Stress is one of the most commonly reported triggers, although research on exactly how much it matters is mixed.

        ## The loop
        Stress may make an outbreak more likely, and an outbreak causes more stress. Worry about herpes itself can keep the loop going.

        ## Other common triggers
        - Illness or fever.
        - Poor sleep or exhaustion.
        - Friction from sex or tight clothes.
        - Sunburn, for cold sores.
        - Hormonal changes such as the menstrual cycle.

        A simple diary can show which apply to you.

        ## Ways to break the cycle
        - **Have a plan.** Keep episodic medicine at home or talk to your doctor about [daily therapy](/suppressive-therapy). Knowing you can act quickly lowers the worry.
        - **Sleep and move.** Regular sleep and exercise help both mood and immunity.
        - **Talk to people who get it.** Members on ${n} and [local groups](/finding-herpes-support-groups) know exactly what it is like.
        - **Challenge the shame.** Herpes is common and manageable. See [Herpes stigma and your mental health](/herpes-stigma-and-mental-health).

        ## When to get help
        If worry about herpes is affecting your sleep, work or relationships for weeks, talk to a doctor or counselor. In the US you can call or text 988 at any time.
      `,
    }),
  ];
}
