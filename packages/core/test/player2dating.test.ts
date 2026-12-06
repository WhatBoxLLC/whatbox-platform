import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, findContactInfo, landingStyle,
  maskContactInfo, seedSites, starterPages,
} from '../src/index';

type MP = Awaited<ReturnType<typeof createMemoryPlatform>>;
const year = new Date().getUTCFullYear();
const flagged = (t: string) => findContactInfo(t).length > 0;

async function member(mp: MP, email: string) {
  const m = createLocalMemberApi(mp.platform, 'player2dating', 'web');
  const st = await m.startVerification('email', email);
  m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
  await m.updateMe({
    about: "Easygoing, kind and always up for a good chat.",
    displayName: email.split('@')[0], birthYear: year - 29, gender: 'woman', seeking: ['man'], location: { country: 'US', postal: '80202' },
    fields: { gaming_platforms: ['PC', 'Nintendo Switch'], game_genres: ['RPGs', 'Cozy and farming'] },
  });
  return m;
}

test('gamer tags are found as contact info', () => {
  const tags = [
    'my gamertag is NightOwl', 'Gamer tag: NightOwl', 'PSN ID: nightowl', 'psn name is owl', 'Steam ID - owlplays',
    'xbox: Night_Owl87', 'psn owl_99', 'add me on xbox NightOwl', 'find me on twitch as owlplays', 'hit me up on discord owl',
    'battletag Owl#1234', 'Owl#11234 on battle.net', 'riot id is Owl#NA1', 'add my friend code SW-1234-5678-9012',
    'IGN: OwlBear', 'add me on xbox, same name', 'my gamertag is the same as here', 'same username as on here',
    'follow @owl_87', 'join discord.gg/abc123', 'twitch.tv/owlplays', 'steam: owl.plays',
  ];
  for (const t of tags) assert.ok(flagged(t), `should flag: ${t}`);
  // it shows only the tag as hidden in a message, and keeps the rest
  assert.equal(maskContactInfo('gg! my gamertag is NightOwl'), 'gg! my [hidden until you both share contact info]');
});

test('ordinary talk about games is not a gamer tag', () => {
  const clean = [
    'I play on Xbox and Steam, mostly RPGs', 'PS5 and Switch', 'Xbox: mostly racing games', 'Xbox Series X and a PC',
    'Halo 3 forever. Overwatch 2 sometimes', 'Steam Deck on the couch', 'Xbox Game Pass is the best deal', 'Nintendo Switch',
    'I am the #1 fan of cozy games', 'Minecraft 1.20 builds', 'I read the IGN review first', 'Love a steam room after the gym',
    'add me on xbox if you want to play later', 'xbox 360 was my first console', 'playstation 2 classics', 'Xbox: StarCraft, DotA',
    'Stardew Valley, Zelda, Mario Kart 8', 'switch to the same one', 'we play the same games as here', 'TikTok 100k views lol',
  ];
  for (const t of clean) assert.ok(!flagged(t), `should not flag: ${t} -> ${JSON.stringify(findContactInfo(t))}`);
});

test('Player2Dating: its own look, gamer profile fields, and an article library', () => {
  const site = seedSites(new Date()).find((s) => s.slug === 'player2dating')!;
  assert.ok(site, 'site exists');
  assert.deepEqual(site.domains.filter((d) => !d.endsWith('.localhost')), ['player2dating.com']);
  assert.equal(site.settings.mode, 'standard');
  assert.equal(landingStyle(site), 'arcade');
  for (const k of ['gaming_platforms', 'game_genres', 'favorite_games', 'play_style', 'partner_gaming']) assert.ok(site.fields.some((f) => f.key === k), k);
  const pages = starterPages(site, new Date());
  const guides = pages.filter((p) => p.placement === 'guides');
  assert.ok(guides.length >= 15, `${guides.length} guides`);
  for (const slug of ['home', 'about', 'faq', 'privacy', 'terms', 'safety-tips', 'community-guidelines']) assert.ok(pages.some((p) => p.slug === slug), slug);
  // public pages tell members gamer tags stay off profiles
  assert.match(pages.find((p) => p.slug === 'community-guidelines')!.body, /gamer tag/i);
  for (const p of pages) assert.ok(p.seoTitle && p.seoDescription, `${p.slug} has SEO text`);
  for (const p of pages) for (const r of p.related ?? []) assert.ok(pages.some((q) => q.slug === r), `${p.slug} links to missing ${r}`);
});

test('favorite games can\'t carry a gamer tag; About me with a tag goes to the moderation queue; messages hide it', async () => {
  const mp = await createMemoryPlatform();
  const a = await member(mp, 'ana@example.com');
  const me = await a.updateMe({ fields: { favorite_games: 'Long RPGs, cozy farming games, Halo 3' } });
  assert.equal(me.member.fields.favorite_games, 'Long RPGs, cozy farming games, Halo 3');
  await assert.rejects(a.updateMe({ fields: { favorite_games: 'RPGs. Add me on xbox: Night_Owl87' } }), (e: ApiError) => e.code === 'contact_in_field');
  await assert.rejects(a.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Owl#1234' }), (e: ApiError) => e.code === 'bad_name');

  await a.updateMe({ about: 'Looking for my player 2. My gamertag is NightOwl if you want to squad up.' });
  const adm = createLocalAdminApi(mp.platform);
  const st = await adm.start(DEMO_OWNER_EMAIL);
  adm.setToken((await adm.verify(st.challengeId, st.devCode!)).token);
  const q = await adm.moderation('site_player2dating', 'pending');
  const item = q.find((i) => i.kind === 'profile' && i.reasons.includes('contact info in profile'));
  assert.ok(item, 'About me with a gamer tag is flagged for review');
  assert.ok((item as any).contactMatches?.length, 'the queue highlights the tag');
});
