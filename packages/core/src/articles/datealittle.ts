// DateALittle article library: public guides for little people, people with dwarfism and the people who date them,
// plus product and resource roundups. Respectful framing only: no novelty or fetish angle, no "m-word".
// Every company linked here was checked to exist on REVIEWED. WhatBox is not paid for any link yet.
import { article, type PageDraft } from '../content';
import type { Site } from '../types';

const REVIEWED = '2026-11-29';
const products = { notice: 'products' as const, reviewedAt: REVIEWED };
const health = { notice: 'medical' as const, reviewedAt: REVIEWED };

const LPA = { title: 'Little People of America', url: 'https://www.lpaonline.org' };
const LPUK = { title: 'Little People UK', url: 'https://littlepeopleuk.org' };

export function datealittleArticles(site: Site): PageDraft[] {
  const n = site.name;
  return [
    article({
      slug: 'types-of-dwarfism', category: 'Dwarfism basics', title: 'Types of dwarfism: a plain-language guide', ...health,
      summary: 'Achondroplasia is the most common, but there are hundreds of conditions that cause short stature.',
      seoTitle: 'Types of dwarfism: achondroplasia, SED, diastrophic and more',
      seoDescription: 'A plain-language guide to the most common types of dwarfism, how they differ, and why most little people are born to average-height parents.',
      sources: [LPA, LPUK, { title: 'Growing Stronger: achondroplasia research and family support', url: 'https://growingstronger.org' }],
      related: ['achondroplasia-genetics-and-family-planning', 'dwarfism-terminology', 'dwarfism-and-health'],
      body: `
        Dwarfism is not one condition. Hundreds of different genetic and medical conditions can cause short stature. Little People of America generally describes dwarfism as an adult height of 4 feet 10 inches (147 cm) or under resulting from a medical or genetic condition.

        ## Two broad groups
        **Disproportionate dwarfism** means some parts of the body are shorter than others, for example shorter arms and legs with an average-size torso. Most skeletal dysplasias are in this group.

        **Proportionate dwarfism** means the body is small overall, in proportion. It can be caused by conditions such as growth hormone deficiency or primordial dwarfism.

        ## Some of the more common types
        - **Achondroplasia** is the most common type of dwarfism. It affects how cartilage turns into bone, especially in the arms and legs.
        - **Hypochondroplasia** is related to achondroplasia but usually milder.
        - **Spondyloepiphyseal dysplasia (SED)** affects the spine and the ends of long bones, often giving a shorter trunk.
        - **Diastrophic dysplasia** affects cartilage and bone development, and often the joints.
        - **Pseudoachondroplasia** looks similar to achondroplasia in some ways but usually becomes noticeable in early childhood, with average facial features.
        - **Primordial dwarfism** is a group of rare conditions where growth is reduced from before birth.
        - **Growth hormone deficiency** causes proportionate short stature and can sometimes be treated in childhood.

        ## Born to average-height parents
        About 80% of people with achondroplasia are born to average-height parents, because of a new genetic change. Many little people are the only one in their family.

        ## Why it matters for dating
        On ${n}, you can choose to share your type of dwarfism or keep it private. It helps some members find people with similar experiences, but it is always optional, and it is never an appropriate first question to ask someone.
      `,
    }),
    article({
      slug: 'achondroplasia-genetics-and-family-planning', category: 'Dwarfism basics', title: 'Achondroplasia, genetics and family planning', ...health,
      summary: 'What the odds look like when one or both partners have achondroplasia, and who to talk to.',
      seoTitle: 'Achondroplasia and having children: genetics explained',
      seoDescription: 'How achondroplasia is inherited, the chances when one or both parents have it, pregnancy considerations and where to get genetic counseling.',
      sources: [LPA, { title: 'Growing Stronger', url: 'https://growingstronger.org' }],
      related: ['types-of-dwarfism', 'pregnancy-and-dwarfism', 'dating-across-heights'],
      body: `
        If you have achondroplasia, or are dating someone who does, questions about children come up sooner or later. Here is how inheritance works. A genetic counselor can give advice for your own situation.

        ## How it is inherited
        Achondroplasia is caused by a change in one copy of a gene called FGFR3. It is "dominant", which means one changed copy is enough to cause it.

        ## If one parent has achondroplasia
        Each pregnancy has a 50% chance of a child with achondroplasia and a 50% chance of an average-height child.

        ## If both parents have achondroplasia
        Each pregnancy has:
        - a 25% chance of an average-height child
        - a 50% chance of a child with achondroplasia
        - a 25% chance of a child who inherits two changed copies, a condition that is usually not survivable

        Couples in this situation often meet with a genetic counselor before trying to conceive, to talk about options including prenatal testing.

        ## Other types of dwarfism
        Inheritance varies a lot between conditions. Some types are recessive, which means two average-height carrier parents can have a child with dwarfism. A genetic counselor who knows skeletal dysplasias is the best person to ask.

        ## Treatment news
        A medicine called vosoritide is approved in a number of countries to increase growth in children with achondroplasia, and other treatments are in trials. Views on these treatments vary widely within the little people community. It is a personal family decision.

        ## Pregnancy
        If the person carrying the pregnancy has dwarfism, see [Pregnancy and dwarfism](/pregnancy-and-dwarfism).
      `,
    }),
    article({
      slug: 'pregnancy-and-dwarfism', category: 'Dwarfism basics', title: 'Pregnancy and dwarfism: questions to ask your doctor', ...health,
      summary: 'Many women with dwarfism have healthy pregnancies. Planning with the right team helps.',
      seoTitle: 'Pregnancy with dwarfism: what to plan and ask',
      seoDescription: 'What women with dwarfism should know about pregnancy: finding an experienced team, breathing and back changes, and planning for a cesarean birth.',
      sources: [LPA],
      related: ['achondroplasia-genetics-and-family-planning', 'dwarfism-and-health', 'types-of-dwarfism'],
      body: `
        Many women with dwarfism have healthy pregnancies and babies. Because of differences in body size and shape, planning ahead with an experienced team makes a big difference.

        ## Find the right team
        Look for an obstetrician who has cared for women with skeletal dysplasias, or who is willing to work with a specialist. Little People of America's medical resources can help you find experienced doctors.

        ## Common considerations
        - **Breathing.** A growing baby takes up a larger share of a smaller torso, so breathlessness can come earlier in pregnancy. Some women have their lung function checked.
        - **Back and spine.** Existing spinal conditions can be affected by pregnancy. Tell your team about any previous spinal surgery or narrowing.
        - **Delivery.** Women with disproportionate dwarfism usually give birth by planned cesarean, because of pelvis size.
        - **Anesthesia.** Ask early to meet an anesthesiologist, since spinal and general anesthesia can need special planning.

        ## Questions to ask
        - Have you cared for women with my type of dwarfism before?
        - Should my lung function or spine be checked?
        - What is the plan for delivery and anesthesia?
        - Should we see a genetic counselor? See [Achondroplasia, genetics and family planning](/achondroplasia-genetics-and-family-planning).

        ## Talk to other parents
        Parents in the little people community are generous with advice. Ask at a meetup, or on ${n}.
      `,
    }),
    article({
      slug: 'clothing-for-little-people', category: 'Products and resources', title: 'Clothing for little people: brands, tailoring and tips', ...products,
      summary: 'Adult clothes that fit, so you are not stuck in the kids\' section.',
      seoTitle: 'Clothes for little people and people with dwarfism: where to shop',
      seoDescription: 'Where adult little people find clothes that fit and look grown up: brands made for dwarfism, tailoring tips, petite ranges and shoes.',
      sources: [{ title: 'Little People UK: Where can I find clothes?', url: 'https://littlepeopleuk.org/where-can-i-find-clothes/' }],
      related: ['driving-with-pedal-extenders', 'home-and-kitchen-adaptations', 'first-date-ideas-for-little-people'],
      body: `
        Finding adult clothes that fit is one of the most common frustrations for little people. Kids' clothes can be the right length but rarely the right cut or style, and nobody wants to look like they are off to the first day of school.

        ## Made for little people
        - [Kathy D. Woods](https://www.kathydwoodsstore.com): ready-to-wear clothing designed for adult little people, started by a designer who is a little person herself.
        - [Dewey Clothing](https://www.deweyclothing.com): designer Chamiah Dewey's UK label, created to bring fashionable clothes cut for people of short stature.

        ## Tailoring
        A good tailor is the most useful shopping partner you can have.
        - Buy for your chest, waist or hips, then have sleeves and hems shortened.
        - Ask for the knee line or pocket position to be moved too, not just the hem, so trousers keep their shape.
        - Jackets can often have sleeves shortened from the shoulder for a cleaner look.

        ## Mainstream shopping tips
        - Petite ranges, short-leg sizes and cropped styles often need less altering.
        - Stretch fabrics, wrap dresses and knitwear are forgiving.
        - Little People UK suggests older kids' and teen ranges at mainstream stores for basics such as plain tees, jeans and school shoes, which are often adult in style.

        ## Shoes
        Many little people have wide, short feet. Wide-fit children's shoes and adaptive shoe brands are worth a look. Some adaptive brands sell single shoes or mixed sizes.

        ## Share your finds
        Found a brand that works? Tell us through the help link in the app and we will add it here.
      `,
    }),
    article({
      slug: 'driving-with-pedal-extenders', category: 'Products and resources', title: 'Driving as a little person: pedal extenders and car adaptations', ...products,
      summary: 'Pedal extenders, seat cushions and safe airbag distance: getting behind the wheel.',
      seoTitle: 'Pedal extenders and car adaptations for little people',
      seoDescription: 'How little people drive safely: pedal extenders, seat adjustments, airbag distance, and where to find a driver rehabilitation specialist.',
      sources: [
        { title: 'Little People UK: Can I learn to drive?', url: 'https://littlepeopleuk.org/can-i-learn-to-drive/' },
        { title: 'Job Accommodation Network: Pedal extenders', url: 'https://askjan.org/products/Pedal-Pal-Pedal-Extenders.cfm' },
      ],
      related: ['clothing-for-little-people', 'travel-tips-for-little-people', 'home-and-kitchen-adaptations'],
      body: `
        Lots of little people drive. With the right adaptations, most cars can be set up safely.

        ## Pedal extenders
        Pedal extenders bring the accelerator and brake closer, so you can sit at a safe distance from the steering wheel.
        - **Portable extenders** clamp onto existing pedals and can be moved between cars. [Easy Rider Pedal Extenders](https://www.pedalextenders.com) is one US maker.
        - **Professionally fitted systems** are installed by a mobility dealer and are often adjustable or fold away so others can drive the car too.

        Cheap universal extenders sold online vary a lot in quality. Pedals are safety-critical, so choose a product made for the purpose and have it checked by a professional.

        ## Sit at a safe distance from the airbag
        Safety experts recommend keeping your chest at least 10 inches (25 cm) from the steering wheel airbag. Pedal extenders make that possible. Do not move closer to reach.

        ## Other adaptations
        - A firm seat cushion or raised seat for visibility
        - A steering wheel that tilts and telescopes
        - Extended mirrors, and a reacher for ticket machines and drive-throughs

        ## Get assessed
        A driver rehabilitation specialist, often an occupational therapist, can recommend the right setup for your body and car, and work with your driving instructor. In the UK, Little People UK lists driving assessment centers and specialist instructors.

        ## Check the rules
        Licensing and insurance rules about vehicle adaptations vary by country and state. Tell your insurer about any changes.
      `,
    }),
    article({
      slug: 'home-and-kitchen-adaptations', category: 'Products and resources', title: 'Home and kitchen setups that make life easier', ...products,
      summary: 'Step stools, reachers and simple changes that make a home fit you.',
      seoTitle: 'Home and kitchen adaptations for little people',
      seoDescription: 'Practical home and kitchen setups for little people: step stools, reachers, lower counters, switches and storage that fits your height.',
      related: ['clothing-for-little-people', 'driving-with-pedal-extenders', 'dating-across-heights'],
      body: `
        Most homes are built for people around 5 feet 9 inches tall. A few changes make a big difference to everyday independence.

        ## Step stools
        You probably already own several. A few worth having:
        - a sturdy, wide kitchen step with a handrail for counters and cupboards
        - a light folding stool you can carry from room to room
        - a fixed step at the bathroom sink

        Look for a non-slip top and feet, and a weight rating well above your weight.

        ## Reachers and tools
        - Long-handled reachers or grabbers for high shelves and the back of the fridge
        - A long-handled sponge and dustpan
        - Light switch extenders, or smart switches and plugs you can control by voice or phone

        ## The kitchen
        - Keep everyday items on the lowest shelves and in drawers rather than wall cupboards.
        - A rolling cart works as a lower counter you can move to where you need it.
        - Front-control stoves and countertop appliances are easier to use safely than reaching over hot burners.
        - If you are renovating, consider a section of lower counter.

        ## Renting
        In many places, landlords must allow reasonable changes for disabled tenants. Simple removable fixes, like step stools and tension rods, usually need no permission at all.

        ## Living with an average-height partner
        Split the house: high shelves for them, low shelves for you, and a step stool in every room. See [Dating across heights](/dating-across-heights).
      `,
    }),
    article({
      slug: 'dwarfism-terminology', category: 'Respect', title: 'Little person, dwarf or person with dwarfism? Words that matter', reviewedAt: REVIEWED,
      summary: 'Which terms most people prefer, and the one word to never use.',
      seoTitle: 'Respectful language for little people and dwarfism',
      seoDescription: 'Which words most people with dwarfism prefer, why the m-word is a slur, and how to talk about height respectfully.',
      sources: [LPA, { title: 'Understanding Dwarfism', url: 'https://understandingdwarfism.com' }],
      related: ['handling-stares-and-comments', 'dating-someone-with-dwarfism', 'spotting-fetish-accounts'],
      body: `
        Words carry history. Here is a quick guide to the terms most people in the community prefer.

        ## Generally preferred
        - **Little person** or **LP**
        - **Person with dwarfism**
        - **Dwarf**, which many people use proudly, though some prefer not to
        - **Short stature** or **person of short stature**
        - The name of a specific condition, such as "has achondroplasia", if the person shares it

        People differ, so the best approach is to listen to how someone describes themselves and use the same words.

        ## Never use the m-word
        The m-word comes from a history of displaying little people as curiosities in "freak shows". Today it is widely considered a slur. Little People of America and many others have campaigned against it for years.

        ## Other things to avoid
        - Calling an adult "cute", "tiny" or "little one" in a way you would not with any other adult
        - Fantasy references: elves, Oompa Loompas, "Snow White" jokes
        - Picking people up, patting heads, or taking photos without permission

        ## On ${n}
        Slurs and novelty language break our [community guidelines](/community-guidelines). Report it, and our team will take a look.
      `,
    }),
    article({
      slug: 'lpa-and-community-organizations', category: 'Events', title: 'Little People of America and other community groups', reviewedAt: REVIEWED,
      summary: 'Conferences, regional chapters and organizations that bring the community together.',
      seoTitle: 'Little People of America, LPA conferences and dwarfism organizations',
      seoDescription: 'A guide to Little People of America, its national conference and districts, and other organizations for people with dwarfism and their families.',
      sources: [LPA, LPUK],
      related: ['meetups-and-conventions', 'first-date-ideas-for-little-people', 'dwarfism-terminology'],
      body: `
        For many little people, finding the community changes everything: friends, mentors, partners and people who simply get it.

        ## Little People of America
        [Little People of America](https://www.lpaonline.org) (LPA) is the largest US organization for people with dwarfism and their families. It offers:
        - a national conference each year, with workshops, sports, social events and a famously busy dance
        - regional districts and local chapters with meetups through the year
        - medical resources, scholarships and support for parents

        Many couples in the community met at an LPA conference or regional event.

        ## Outside the US
        - [Little People UK](https://littlepeopleuk.org) is a UK charity offering friendship, events and practical resources.
        - Many other countries have their own national associations. Search for "little people" or "restricted growth" plus your country.

        ## Research and family support
        - [Growing Stronger](https://growingstronger.org) funds achondroplasia research and runs parent support.
        - [Understanding Dwarfism](https://understandingdwarfism.com) shares education about dwarfism, identity and stereotypes.

        ## Sports
        Dwarf sports associations organize events where athletes compete against others of similar height, often alongside the big conferences.

        ## On ${n}
        Members post meetups and convention socials as events. See [Meeting members at meetups and conventions](/meetups-and-conventions).
      `,
    }),
    article({
      slug: 'dating-across-heights', category: 'Relationships', title: 'Dating across heights: little person and average-height couples', reviewedAt: REVIEWED,
      summary: 'Practical tips, other people\'s reactions, and what makes mixed-height couples work.',
      seoTitle: 'Little person and average-height couples: making it work',
      seoDescription: 'Advice for mixed-height couples where one partner is a little person: everyday practicalities, handling other people, and what really matters.',
      related: ['dating-someone-with-dwarfism', 'handling-stares-and-comments', 'home-and-kitchen-adaptations'],
      body: `
        Little person and average-height couples are common and can be wonderful. They also deal with a few things other couples do not.

        ## Everyday practicalities
        - Pick restaurants with booths or regular-height tables instead of high bar stools.
        - Walk at the shorter partner's pace.
        - At home, mix storage heights and keep step stools handy.
        - For photos, sit down together. It is a lot more flattering for both of you.

        ## Other people
        Strangers may stare, assume you are a parent and child or a caregiver, or make comments. Agree as a couple how you want to handle it: ignore, reply with a light line, or step away. See [Handling stares and comments](/handling-stares-and-comments).

        ## Fair questions to talk about
        - How do you each feel about attention in public?
        - What help is welcome, and what is not?
        - If you want children, have you talked about genetics? See [Achondroplasia, genetics and family planning](/achondroplasia-genetics-and-family-planning).

        ## What really matters
        The same things as any couple: respect, humor, shared values and treating each other as equals. If one partner is mostly interested in height, that is a red flag. See [Spotting fetish and novelty accounts](/spotting-fetish-accounts).
      `,
    }),
    article({
      slug: 'first-date-ideas-for-little-people', category: 'Relationships', title: 'First date ideas that work for little people', reviewedAt: REVIEWED,
      summary: 'Comfortable places to meet, where height is not the main event.',
      seoTitle: 'First date ideas for little people',
      seoDescription: 'First date ideas that work well for little people: comfortable seating, easy access, fewer crowds, and activities that keep the focus on each other.',
      related: ['meetups-and-conventions', 'dating-as-a-little-person', 'dating-across-heights'],
      body: `
        A great first date is one where you can relax. For little people, that often means fewer crowds, good seating and not having to climb.

        ## Easy wins
        - **A café with regular tables**, at a quiet time of day
        - **Brunch** in a booth
        - **A museum or gallery**, with plenty to talk about and benches when you need them
        - **A park walk** on a paved path
        - **A board game café**: the table is the center of attention, not you

        ## Places to think twice about
        - Packed bars with high stools and tall counters
        - Concerts where you will spend the night looking at backs
        - Crowded clubs, at least for date one

        ## A group first date
        Meeting at a meetup or a convention social takes the pressure off, and you will already be among friends. See [Meeting members at meetups and conventions](/meetups-and-conventions).

        ## Plan it yourself
        You know what works for you, so feel free to suggest the place. A good date will be glad you did.

        ## Safety
        Meet somewhere public, tell a friend where you will be, and arrange your own way home. More in our [safety tips](/safety-tips).
      `,
    }),
    article({
      slug: 'handling-stares-and-comments', category: 'Respect', title: 'Handling stares, photos and comments on a date', reviewedAt: REVIEWED,
      summary: 'Strangers can be rude. Here is how members keep the evening about each other.',
      seoTitle: 'How little people handle stares and comments in public',
      seoDescription: 'Ways little people and their partners handle stares, unwanted photos and comments in public, without letting it ruin the date.',
      related: ['dwarfism-terminology', 'dating-across-heights', 'confidence-and-self-image'],
      body: `
        Most little people have years of experience with stares, whispered comments and phones pointed their way. A date does not make strangers any better behaved.

        ## You do not owe anyone a reaction
        Ignoring it is a perfectly good choice. Keep talking to your date and carry on with your evening.

        ## If you want to respond
        - A calm look and "Can I help you?" stops most people.
        - A firm "Please don't take my photo" is enough. In many places, you can ask staff to step in.
        - Humor works for some people. Use it if it feels good, not because you think you have to.

        ## For average-height partners
        - Follow your date's lead. Do not start a confrontation they did not want.
        - Keep your attention on your date, not the strangers.
        - Afterwards, ask how they are, and listen.

        ## Kids are different
        Children are often just curious. Many little people are happy to answer a child's question simply: "I'm a grown-up, I'm just short." It is up to you.

        ## Online
        If someone on ${n} takes or shares photos of you without permission, report them. Sharing members' photos breaks our rules.
      `,
    }),
    article({
      slug: 'spotting-fetish-accounts', category: 'Safety', title: 'Spotting fetish and novelty accounts', reviewedAt: REVIEWED,
      summary: 'Bucket-list daters, gawkers and couples seeking a "third": the signs, and what to do.',
      seoTitle: 'Warning signs of fetish and novelty daters for little people',
      seoDescription: 'How little people can spot fetish and novelty accounts on dating sites: the warning signs, typical messages, and how to report them.',
      related: ['spotting-romance-scams', 'dwarfism-terminology', 'dating-someone-with-dwarfism'],
      body: `
        Most average-height people on ${n} are here for a real connection. A few are here for a novelty. Here is how to tell the difference.

        ## Warning signs
        - Early questions about your body, your size or what is "different"
        - Comments about wanting to "try" dating a little person, or a bucket list
        - Requests for full-length photos, measurements or specific poses
        - Couples looking for a little person as a "third"
        - Little interest in your job, friends or personality
        - Pushing quickly to move to another app

        ## Not every question is bad
        Someone who asks "Is there anything I should know when picking a place for our date?" is being thoughtful. Someone whose first message is about your height is not.

        ## What to do
        Stop replying and report the profile. Reports are private. Our team reviews accounts that look like fetish or novelty accounts, and removes them. See our [community guidelines](/community-guidelines).

        ## What ${n} does
        Profiles whose answers do not add up get a second look from our team, and members are reminded that treating stature as a fetish or a novelty gets an account removed.
      `,
    }),
    article({
      slug: 'travel-tips-for-little-people', category: 'Products and resources', title: 'Travel tips for little people', ...products,
      summary: 'Airports, hotel rooms and weekends away, sized right.',
      seoTitle: 'Travel tips for little people and people with dwarfism',
      seoDescription: 'Practical travel tips for little people: airport security and boarding, hotel rooms, packing a step stool, and taking a weekend away with a partner.',
      related: ['driving-with-pedal-extenders', 'home-and-kitchen-adaptations', 'lpa-and-community-organizations'],
      body: `
        Travel is built for average heights, from airport counters to hotel beds. A bit of planning helps.

        ## Pack these
        - A light folding step stool, for hotel beds, bathroom sinks and high closets
        - A reacher, if you use one at home
        - A small seat cushion for long car rides or planes

        ## Airports and flights
        - Ask for help reaching the overhead bin. Cabin crew do it all the time.
        - A footrest or a bag under your feet makes long flights more comfortable.
        - If you have a mobility condition, ask for airport assistance when you book.

        ## Hotels
        - Ask for a room with a lower bed if possible, or a step stool from housekeeping.
        - Accessible rooms often have lower rails, peepholes and sinks.
        - Ask where the light switches, safe and closet rail are, and whether staff can lower anything for you.

        ## Conferences
        The LPA national conference and other events are one of the easiest places to travel as a little person, as hotels and venues are set up with the community in mind. See [Little People of America and other community groups](/lpa-and-community-organizations).

        ## Weekends away with a partner
        Talk through what help you want and what you do not. Good travel partners ask before they lift, carry or reach for you.
      `,
    }),
    article({
      slug: 'dwarfism-and-health', category: 'Dwarfism basics', title: 'Staying healthy with dwarfism: joints, spine and fitness', ...health,
      summary: 'Common health considerations for adults with dwarfism, and low-impact ways to stay active.',
      seoTitle: 'Health and fitness for adults with dwarfism',
      seoDescription: 'Common health considerations for adults with dwarfism, from spinal stenosis to sleep apnea, and low-impact ways to stay strong and active.',
      sources: [LPA],
      related: ['types-of-dwarfism', 'pregnancy-and-dwarfism', 'confidence-and-self-image'],
      body: `
        Health needs vary a lot between types of dwarfism. These are some common considerations for adults. Your own doctor, ideally one familiar with skeletal dysplasias, should guide your care.

        ## Things to watch for
        - **Spinal stenosis.** Narrowing of the spinal canal is common in achondroplasia. Report numbness, tingling, weakness, or leg pain when walking, as early treatment matters.
        - **Joint pain and arthritis**, especially in the hips and knees in some types.
        - **Sleep apnea.** Snoring, gasping at night or daytime sleepiness are worth checking.
        - **Weight.** Small changes in weight put more strain on joints and the spine when you are smaller.
        - **Anesthesia.** If you need surgery, ask to meet the anesthesiologist beforehand.

        ## Staying active
        - Swimming and water exercise are easy on joints.
        - Cycling, on a bike that fits, or a stationary bike.
        - Strength training for the core and legs supports the back.
        - Adaptive sports programs, like those listed by [Move United](https://moveunitedsport.org), welcome all bodies.

        Talk with a physical therapist before high-impact sports or heavy lifting, especially if you have spinal concerns.

        ## Find experienced doctors
        Little People of America has medical resources and can help you find clinicians who know dwarfism.
      `,
    }),
    article({
      slug: 'confidence-and-self-image', category: 'Getting started', title: 'Dating confidence as a little person', reviewedAt: REVIEWED,
      summary: 'Owning your story, choosing great photos and knowing your worth.',
      seoTitle: 'Building dating confidence as a little person',
      seoDescription: 'How little people build confidence for dating: owning your story, great photos, handling rejection and knowing you deserve respect.',
      related: ['dating-as-a-little-person', 'handling-stares-and-comments', 'first-date-ideas-for-little-people'],
      body: `
        A lifetime of stares and comments can chip away at anyone. Confidence for dating is something you can build.

        ## Own your story
        Your height is part of you, and you get to decide how you talk about it. Many members find that a relaxed, matter-of-fact line in their profile works best.

        ## Photos that show you
        - A clear, smiling close-up
        - A full-length photo, so there are no surprises
        - Something you love doing: cooking, hiking, gaming, dancing at the LPA conference

        ## Rejection is not a verdict
        Everyone on every dating site gets ignored and turned down. It is not proof that nobody will want you. It just means that person was not your match.

        ## Know your worth
        You deserve someone who is attracted to you, not to your height, and who treats you as an equal. Anyone who treats you as a novelty is not worth your time. See [Spotting fetish and novelty accounts](/spotting-fetish-accounts).

        ## Lean on your people
        Friends from the community, a meetup group, or other members on ${n} can be great cheerleaders. Many of them have been exactly where you are.
      `,
    }),
  ];
}
