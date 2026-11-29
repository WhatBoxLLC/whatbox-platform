// Player2Dating article library: public, crawlable guides for gamers who date (SEO).
// Generic about games on purpose: genres and platforms, no game logos, art or characters, and no product or affiliate links.
// Safety pieces repeat one rule members need: gamer tags are contact details, so they stay off profiles until you trust someone.
import { article, type PageDraft } from '../content';
import type { Site } from '../types';

const REVIEWED = '2026-11-29';

export function player2datingArticles(site: Site): PageDraft[] {
  const n = site.name;
  return [
    // ---------- Getting started ----------
    article({
      slug: 'dating-as-a-gamer', category: 'Getting started', title: 'Dating as a gamer: why it is easier when you both play', reviewedAt: REVIEWED,
      summary: 'Shared hobbies, built-in date nights and fewer awkward silences.',
      seoTitle: 'Gamer dating: why dating someone who games just works',
      seoDescription: 'Why so many gamers want a partner who plays too, what to look for, and how a gamer dating site helps you meet your player 2.',
      related: ['writing-a-gamer-dating-profile', 'first-message-ideas-for-gamers', 'dating-a-non-gamer'],
      body: `
        Ask any gamer who has dated someone who rolled their eyes at a headset, and you will hear the same thing: it is easier when they get it.

        ## A hobby you can share, not just explain
        When your partner plays too, a free evening is not a negotiation. You can team up, play side by side, or happily do your own thing on the same couch.

        ## Conversation starters built in
        Favorite genres, the game that got you through a hard year, the boss you still refuse to talk about. You already have a dozen first-date topics.

        ## It is about more than games
        The best gamer couples share more than a library. Look for someone whose sense of humor, values and plans fit yours. Games are the way in, not the whole story.

        ## Why a gamer dating site
        On general apps, "I game a lot" can be a red flag to some people. On ${n}, it is the point. Everyone here plays something, so you can skip the explaining.
      `,
    }),
    article({
      slug: 'writing-a-gamer-dating-profile', category: 'Getting started', title: 'How to write a gamer dating profile that gets replies', reviewedAt: REVIEWED,
      summary: 'Show your personality, not just your library.',
      seoTitle: 'Gamer dating profile tips: what to write and what to skip',
      seoDescription: 'How to write a dating profile as a gamer: show what you love about games, add a clear photo, and give people an easy opening line.',
      related: ['dating-profile-photos-for-gamers', 'first-message-ideas-for-gamers', 'why-we-hide-gamer-tags'],
      body: `
        A good profile does one job: it makes the right person want to say hello. Here is how to do it as a gamer.

        ## Lead with what you love, not a list
        "Long RPGs where I get lost in the side quests" says more than ten game titles. Pick two or three favorites and say why you love them.

        ## Fill in where and how you play
        Your platforms, genres and play style help people find you in search. Someone who plays most nights and someone who plays on rainy Sundays can both be great matches, as long as you know.

        ## Show life outside games
        Mention your job, your pets, the food you cook, the place you want to travel. It shows you are a whole person and gives people more to ask about.

        ## Give them an easy opening
        End with a question: "Tell me the game you would take to a desert island." Easy openers get more messages.

        ## Leave your gamer tag out
        Profiles are for getting to know each other here. Gamer tags, usernames and links are removed from profiles, and in messages they stay hidden until you both choose to share.
      `,
    }),
    article({
      slug: 'dating-profile-photos-for-gamers', category: 'Getting started', title: 'Profile photos for gamers: what works', reviewedAt: REVIEWED,
      summary: 'Your setup is cool. Your face is what people want to see.',
      seoTitle: 'Dating profile photos for gamers: what to post',
      seoDescription: 'Simple tips for gamer dating profile photos: a clear main photo, one shot that shows your hobby, and what to avoid.',
      related: ['writing-a-gamer-dating-profile', 'why-we-hide-gamer-tags', 'online-dating-safety-for-gamers'],
      body: `
        ## Start with a clear main photo
        Natural light, your face clearly visible, no sunglasses or heavy filters. A photo that looks like you today gets more replies than an old flattering one.

        ## One hobby shot is plenty
        A picture at your desk or on the couch with a controller is a nice touch. One is enough. The rest should show you outside, with friends, or doing other things you love.

        ## Avoid screenshots of your profile or stats
        Screenshots of a game profile or stream usually show your gamer tag. Photos with tags, usernames, QR codes or links are not allowed, and our team removes them.

        ## No avatars as your main photo
        Your in-game character might be great, but people want to know who they are talking to. Avatars are fine as an extra photo.
      `,
    }),
    article({
      slug: 'first-message-ideas-for-gamers', category: 'Getting started', title: 'First message ideas for gamers', reviewedAt: REVIEWED,
      summary: 'Better openers than "hey", pulled straight from their profile.',
      seoTitle: 'First message ideas for gamer dating (that actually get replies)',
      seoDescription: 'Opening lines for gamers on dating sites: questions about favorite games, play styles and co-op that start a real conversation.',
      related: ['writing-a-gamer-dating-profile', 'first-date-ideas-for-gamers', 'dating-as-a-gamer'],
      body: `
        "Hey" is the tutorial level nobody wants to replay. Use their profile and ask something only they can answer.

        ## Openers that work
        - "Your profile says cozy games and horror. How do those two live together?"
        - "What game would you replay for the first time if you could forget it?"
        - "Couch co-op or online squad? Asking for a very important reason."
        - "Which character would you trust to plan our first date?"

        ## Keep it short and specific
        One or two lines about something they wrote is plenty. Save your full origin story for the second message.

        ## Keep chatting here at first
        Moving straight to voice chat on another platform feels fun, but it skips the safety checks that protect you here. Get to know each other on ${n} first.
      `,
    }),

    // ---------- Date ideas ----------
    article({
      slug: 'first-date-ideas-for-gamers', category: 'Date ideas', title: 'First date ideas for gamers', reviewedAt: REVIEWED,
      summary: 'Barcades, board game cafés and more, for a first meeting that is easy to enjoy.',
      seoTitle: 'First date ideas for gamers: fun, low-pressure and public',
      seoDescription: 'Fun first date ideas for gamers: barcades, board game cafés, escape rooms, conventions and more. Public, relaxed and easy to talk at.',
      related: ['online-date-ideas-for-gamers', 'meeting-at-gaming-conventions', 'online-dating-safety-for-gamers'],
      body: `
        A good first date gives you something to do and room to talk. Gamers have great options.

        ## Arcade bars
        Classic cabinets, a drink, and a little friendly competition. The noise level is low enough to talk between rounds.

        ## Board game cafés
        Pick a quick cooperative game you both know, or let the staff teach you a new one. You learn a lot about someone by how they handle a loss.

        ## Escape rooms
        A puzzle you solve as a team is a good test of how you work together, and it gives you plenty to laugh about afterward.

        ## Mini golf, bowling or go-karts
        Not video games, but the same spirit. Easy to enjoy even if one of you is terrible at it.

        ## Keep it public and keep it short
        Meet somewhere public, arrange your own way there and home, and plan for an hour or two. If it goes well, you can always plan a longer second date.
      `,
    }),
    article({
      slug: 'online-date-ideas-for-gamers', category: 'Date ideas', title: 'Online date ideas for gamers', reviewedAt: REVIEWED,
      summary: 'Co-op nights, watch parties and other ways to date before you meet.',
      seoTitle: 'Online date ideas for gamers: co-op, puzzles and watch parties',
      seoDescription: 'Online date ideas for gamers who are getting to know someone: co-op games, puzzle games, watch parties and quiz nights.',
      related: ['co-op-games-for-couples', 'long-distance-gamer-relationships', 'why-we-hide-gamer-tags'],
      body: `
        Playing together online is a great way to see how you click, once you know each other well enough to share a gamer tag.

        ## A co-op night
        Pick a game built for two where you have to talk and plan. Communication games show you a lot about patience and humor.

        ## A relaxed builder or farming game
        Low stakes, lots of time to chat. Great for people who are nervous on voice.

        ## Trivia and party games
        Many party games run in a browser or on a phone, so neither of you needs the same console.

        ## Watch party
        Watch a speedrun, a tournament or a favorite let's-play together and talk about it as it happens.

        ## Before you share a tag
        A gamer tag opens a door to your friends list, your activity and sometimes your real name. Share it only when you trust someone, and use the share option in messages so it is mutual.
      `,
    }),
    article({
      slug: 'co-op-games-for-couples', category: 'Date ideas', title: 'What makes a great co-op game for couples', reviewedAt: REVIEWED,
      summary: 'How to pick games you will both enjoy, whatever your skill levels.',
      seoTitle: 'Co-op games for couples: how to choose the right one',
      seoDescription: 'How gamer couples pick co-op games: matching skill levels, genres you both enjoy, and games that build teamwork instead of arguments.',
      related: ['online-date-ideas-for-gamers', 'gaming-together-when-skills-differ', 'dating-a-non-gamer'],
      body: `
        The right co-op game makes you feel like a team. The wrong one ends with two people silently glaring at a screen.

        ## Match the genre, not just the hype
        If one of you loves cozy games and the other loves shooters, look for the overlap: a puzzle adventure, a survival game with building, or a party game.

        ## Look for real teamwork
        The best couple games give each player a different job, so you have to talk. Games where you just play side by side are fine, but they do less for connection.

        ## Mind the difficulty
        Pick something the less experienced player can enjoy on day one. You can always move to harder games together.

        ## Short sessions help
        Games you can play in 30 minute chunks fit busy weeks better than ones that need a whole evening.
      `,
    }),
    article({
      slug: 'meeting-at-gaming-conventions', category: 'Date ideas', title: 'Meeting someone at gaming conventions and LAN events', reviewedAt: REVIEWED,
      summary: 'How to make the most of a con, and stay safe while you do.',
      seoTitle: 'Gaming conventions and LAN parties: meeting people and dating',
      seoDescription: 'Gaming conventions, LAN parties and local game nights are great places to meet people. How to make it fun, friendly and safe.',
      related: ['first-date-ideas-for-gamers', 'online-dating-safety-for-gamers', 'dating-as-a-gamer'],
      body: `
        Conventions, LAN parties and local game nights put you in a room full of people who love what you love. They are great for meeting someone.

        ## Say hello before the event
        If a match is going too, a quick message beforehand means a familiar face when you arrive.

        ## Make a plan to meet in a busy spot
        A food court, a free-play area or a panel you both want to see. Somewhere with people around.

        ## Respect cosplay and personal space
        Ask before photos, compliment the craft, and never touch a costume or a person without asking.

        ## Keep your own way home
        Cons run late and hotels are busy. Know how you are getting back, and let a friend know where you are.
      `,
    }),

    // ---------- Gaming and relationships ----------
    article({
      slug: 'dating-a-non-gamer', category: 'Gaming and relationships', title: 'Dating someone who does not game', reviewedAt: REVIEWED,
      summary: 'It can work great. Here is how to make room for both of you.',
      seoTitle: 'Dating a non-gamer: how gamers and non-gamers make it work',
      seoDescription: 'Can a gamer date a non-gamer? Yes. How to share your hobby without pushing, make time for each other, and find games you both enjoy.',
      related: ['balancing-gaming-and-a-relationship', 'co-op-games-for-couples', 'gaming-together-when-skills-differ'],
      body: `
        Not everyone on ${n} needs a partner who plays. Plenty of happy couples have one gamer and one person who simply likes that the gamer is happy.

        ## Share, do not recruit
        Show them what you love about a game, invite them to watch or try, and let it go if it is not their thing.

        ## Find the bridge games
        Party games, puzzle games, board games and story games you can play together on one screen are often a great start.

        ## Make time for their world too
        If you ask them to sit through a raid night, join them for their hobby too. Fair trades keep things balanced.

        ## Set it in your profile
        Use "My player 2" on your profile to say whether you want a partner who plays, or are happy either way.
      `,
    }),
    article({
      slug: 'balancing-gaming-and-a-relationship', category: 'Gaming and relationships', title: 'Balancing gaming and a relationship', reviewedAt: REVIEWED,
      summary: 'Raid nights, ranked seasons and date nights can all fit.',
      seoTitle: 'How to balance gaming and a relationship',
      seoDescription: 'Practical ways gamers balance play time and a relationship: talking about schedules, protecting date nights and spotting when it is too much.',
      related: ['dating-a-non-gamer', 'gaming-together-when-skills-differ', 'long-distance-gamer-relationships'],
      body: `
        Gaming is a great hobby to bring into a relationship. Like any hobby, it works best with a little planning.

        ## Talk about schedules early
        If Tuesday is raid night or you play in a weekly league, say so. Predictable time is much easier to work around than surprises.

        ## Protect date nights
        Pick a night that is just for the two of you. Offline, or playing something together, as long as it is shared.

        ## Pause means pause
        If your partner needs you, finishing the match is fine. Starting another one is not. Many couples agree on a "one more game" rule and stick to it.

        ## Notice when it is too much
        If gaming starts to replace sleep, work or time with people you love, it is worth a kind, honest conversation. If it feels hard to cut back, talking to a professional can help.
      `,
    }),
    article({
      slug: 'gaming-together-when-skills-differ', category: 'Gaming and relationships', title: 'Gaming together when your skill levels are different', reviewedAt: REVIEWED,
      summary: 'How to keep it fun for the pro and the beginner.',
      seoTitle: 'Gaming with your partner when one of you is better',
      seoDescription: 'Tips for couples who game at different skill levels: choosing the right games, coaching without lecturing, and keeping it fun.',
      related: ['co-op-games-for-couples', 'dating-a-non-gamer', 'balancing-gaming-and-a-relationship'],
      body: `
        One of you has thousands of hours in competitive games, the other just learned which stick moves the camera. That is fine.

        ## Choose games with roles
        Games where one player supports and the other leads let you both contribute without frustration.

        ## Coach only when asked
        Unrequested tips during a tense moment feel like criticism. Save them for after, or wait to be asked.

        ## Celebrate their wins
        Their first clean run or first win matters more than your ranking. Make a big deal of it.

        ## Take turns picking
        Alternate who chooses the game. You will both find new favorites.
      `,
    }),
    article({
      slug: 'long-distance-gamer-relationships', category: 'Gaming and relationships', title: 'Long-distance relationships for gamers', reviewedAt: REVIEWED,
      summary: 'Gaming makes distance easier. Here is how to keep it real.',
      seoTitle: 'Long-distance gamer relationships: how to make them work',
      seoDescription: 'Long-distance relationships are easier when you both game. Tips for playing together, staying connected and making real plans to meet.',
      related: ['online-date-ideas-for-gamers', 'online-dating-safety-for-gamers', 'balancing-gaming-and-a-relationship'],
      body: `
        Gamers have an advantage in long-distance dating: you can spend real time together, not just text.

        ## Make playing together a ritual
        A regular night for your co-op game gives you something to look forward to every week.

        ## Do non-game things too
        Watch a movie in sync, cook the same recipe on a video call, or just talk. The relationship needs more than a shared quest.

        ## Make real plans to meet
        Distance works best with an end in sight. Talk about when and where you will meet, and plan your first meeting somewhere public.

        ## Be careful with money requests
        Someone you have never met in person who needs money for a ticket, a bill or a new graphics card is the classic romance scam. Never send money to someone you met online.
      `,
    }),
    article({
      slug: 'dating-a-streamer', category: 'Gaming and relationships', title: 'Dating a streamer or content creator', reviewedAt: REVIEWED,
      summary: 'Late nights, a public life and a few boundaries worth talking about.',
      seoTitle: 'Dating a streamer: what to know and what to talk about',
      seoDescription: 'Dating a streamer or gaming content creator: schedules, privacy on stream, fans and the boundaries couples agree on.',
      related: ['balancing-gaming-and-a-relationship', 'online-dating-safety-for-gamers', 'why-we-hide-gamer-tags'],
      body: `
        Streaming is part hobby, part job, and it comes with a few things couples should talk about early.

        ## Schedules
        Streams often run late and at set times. Knowing the schedule makes it easier to plan time together.

        ## Privacy on stream
        Agree on whether your partner appears on stream, is mentioned by name, or stays completely off camera. Either way is fine. Ask first.

        ## Fans and chat
        Friendly chat is part of the job. Talk about what feels comfortable, and what does not.

        ## On ${n}
        Profiles are for meeting people, not for growing a channel. Channel names and links are removed from profiles, and in messages they stay hidden until you both choose to share.
      `,
    }),
    article({
      slug: 'gamer-dating-glossary', category: 'Gaming and relationships', title: 'Gamer dating glossary: from player 2 to GG', reviewedAt: REVIEWED,
      summary: 'Gaming words that show up in dating profiles, explained.',
      seoTitle: 'Gamer dating terms explained: player 2, co-op, GG and more',
      seoDescription: 'A friendly glossary of gaming words you will see in dating profiles and messages, for gamers and the people who date them.',
      related: ['dating-a-non-gamer', 'first-message-ideas-for-gamers', 'writing-a-gamer-dating-profile'],
      body: `
        New to gaming slang, or dating someone who is? Here are the words you will see most.

        Player 2
        The second player in a two-player game, and on dating profiles, the partner someone hopes to find.

        Co-op
        Short for cooperative: players working together instead of against each other.

        Couch co-op
        Playing together on one screen in the same room.

        GG
        "Good game". Said at the end of a match, win or lose. Being a good sport counts on dates too.

        Main
        The character or role someone plays most. "I main support" means they like helping the team.

        Grinding
        Repeating something to level up or earn rewards. Also a fair description of the first week on any dating site.

        AFK
        "Away from keyboard". Away for a bit, back soon.
      `,
    }),

    // ---------- Safety ----------
    article({
      slug: 'why-we-hide-gamer-tags', category: 'Safety', title: 'Why gamer tags stay off profiles', reviewedAt: REVIEWED,
      summary: 'Your gamer tag can reveal more than you think. Here is how sharing works.',
      seoTitle: 'Gamer tags and dating safety: why we keep them private',
      seoDescription: 'Why gamer tags, Discord names and stream links are kept off dating profiles, what they can reveal, and how to share yours safely.',
      related: ['online-dating-safety-for-gamers', 'writing-a-gamer-dating-profile', 'spotting-romance-scams'],
      body: `
        On most gaming platforms, a gamer tag is a key to your friends list, your activity, your other accounts and sometimes your real name. That is why ${n} treats gamer tags like phone numbers.

        ## What we keep private
        Gamer tags, platform IDs, friend codes, voice chat usernames, stream channels and invite links.

        ## How it works
        - Profiles: tags and links can't be saved in short answers like Favorite games. In About me or a photo, our team reviews them and removes just the tag.
        - Messages: if you send a tag, it stays hidden until you both choose to share contact details.
        - No account is suspended automatically: a person reviews anything flagged.

        ## When to share
        Once you have chatted for a while and feel you know each other, share using the option in messages, so it is mutual. If someone pushes you to move to another app straight away, be careful.
      `,
    }),
    article({
      slug: 'online-dating-safety-for-gamers', category: 'Safety', title: 'Online dating safety for gamers', reviewedAt: REVIEWED,
      summary: 'Voice chat, friend requests and meeting up: simple habits that keep you safe.',
      seoTitle: 'Online dating safety tips for gamers',
      seoDescription: 'Safety tips for gamers dating online: protecting your gamer tag and accounts, voice chat, spotting scams and meeting in person safely.',
      related: ['why-we-hide-gamer-tags', 'spotting-romance-scams', 'first-date-ideas-for-gamers'],
      body: `
        Gamers already know a lot about online safety. Dating adds a few things worth keeping in mind.

        ## Protect your accounts
        Never share passwords, sign-in codes or account recovery details, even with someone you trust. Nobody genuine will ask for them.

        ## Watch out for gift card and item scams
        Asking for gift cards, game currency, rare items or account "verification" is a common scam pattern. Report it.

        ## Check your platform privacy settings
        Before you share a gamer tag, check what your profile shows: real name, location, friends, other linked accounts.

        ## Meet in public
        For a first meeting, pick a public place, arrange your own transport and tell a friend where you will be.

        ## Report anything that feels off
        Report a member from their profile or a message. Reports are private.
      `,
    }),
    article({
      slug: 'gaming-scams-to-know', category: 'Safety', title: 'Scams that target gamers on dating sites', reviewedAt: REVIEWED,
      summary: 'Fake giveaways, "help me unlock my account" and other tricks to recognize.',
      seoTitle: 'Scams that target gamers on dating sites and how to spot them',
      seoDescription: 'The scams aimed at gamers on dating sites: fake giveaways, account takeovers, item and gift card requests, and pushes to other apps.',
      related: ['spotting-romance-scams', 'online-dating-safety-for-gamers', 'why-we-hide-gamer-tags'],
      body: `
        Scammers know gamers spend money online, so they tailor their scripts.

        Fake giveaways and skins
        "Click this link to claim free items" leads to a fake sign-in page that steals your account.

        "Can you verify my account?"
        Any request for a code sent to your phone or email is an attempt to take over your account.

        Gift cards and game currency
        A new match who needs a gift card, game currency or a "loan" for a new console is running a scam, however real the story sounds.

        Moving fast to another app
        "I never check this site, add me on voice chat" moves you somewhere without our scam screening.

        What to do
        Stop replying and report the member. On ${n}, messages that ask for money or gift cards are held for review before they reach anyone.
      `,
    }),
  ];
}
