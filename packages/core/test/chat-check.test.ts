import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chatContentHits, foldLookalikes, maskContactInfo, seedSites } from '../src/index';

const sites = seedSites(new Date());
const afterh = sites.find((s) => s.slug === 'afterh')!;
const codes = (text: string, site = afterh) => chatContentHits(site, text).map((h) => h.code);

test('emoji and lookalike digits fold to plain digits for the contact check', () => {
  assert.equal(foldLookalikes('2️⃣1️⃣4️⃣'), '214');
  assert.equal(foldLookalikes('①②③ ２１４ 𝟐𝟏𝟒 ❶❷'), '123 214 214 12');
  assert.equal(foldLookalikes('🔟'), '10');
  assert.equal(foldLookalikes('Hi 😊❤️'), 'Hi 😊❤');
  assert.deepEqual(codes('call 2️⃣1️⃣4️⃣-5️⃣5️⃣5️⃣-0️⃣1️⃣9️⃣9️⃣'), ['contact']);
  assert.deepEqual(codes('text ②①④ ⑤⑤⑤ ⓪①⑨⑨'), ['contact']);
  // private messages: emoji-digit numbers are masked too
  assert.match(maskContactInfo('my cell 2️⃣1️⃣4️⃣5️⃣5️⃣5️⃣0️⃣1️⃣9️⃣9️⃣'), /hidden until you both share/);
  assert.equal(maskContactInfo('see you at 7 😊'), 'see you at 7 😊');
});

test('chat rules: same as profiles, plus slurs and threats; ordinary talk stays clean', () => {
  for (const ok of [
    'Great meetup last night! 🎉🎉',
    'Not looking for hookups, just friends to grab coffee with ☕',
    'Let’s hook up with the Austin group for dinner and build friendships',
    'Anyone tried the new cocktail bar on Main? 🍸',
    'Dick’s Sporting Goods has a sale',
    'Living with HSV-2 for 10 years, happy to talk about outbreaks and disclosure',
    'I could kill for a margarita right now 😂',
  ]) assert.deepEqual(codes(ok), [], ok);
  assert.deepEqual(codes('who is DTF tonight'), ['sexual']);
  assert.deepEqual(codes('nice tits'), ['explicit']);
  assert.deepEqual(codes('tonight? 🍆'), ['explicit']);
  assert.deepEqual(codes('🍑💦'), ['explicit']);
  assert.deepEqual(codes('Peach cobbler at the potluck 🍑'), []);
  assert.deepEqual(codes('kys loser'), ['abuse']);
  assert.deepEqual(codes('I will find you'), ['abuse']);
  assert.deepEqual(codes('Send me an Apple gift card please'), ['scam']);
  assert.deepEqual(codes('add me on snap: jojo_22'), ['contact']);
});

test('adult sites allow sexual wording in chat, never contact details', () => {
  const adult = { ...afterh, settings: { ...afterh.settings, mode: 'adult' as const } };
  assert.deepEqual(codes('who is DTF tonight', adult), []);
  assert.deepEqual(codes('email me jo@example.com', adult), ['contact']);
});
