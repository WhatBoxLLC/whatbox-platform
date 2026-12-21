import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullName, nameHints, oldName, riskConfidence, riskFlags } from '../src/index';

const full = (n: string) => { const f = fullName(n); return f ? `${f.first} ${f.last}` : null; };

test('full first and last names, however they are typed', () => {
  assert.equal(full('Mary Johnson'), 'mary johnson');
  assert.equal(full('mary johnson'), 'mary johnson');
  assert.equal(full('MARY JOHNSON'), 'mary johnson');
  assert.equal(full('MaryJohnson'), 'mary johnson');
  assert.equal(full('MaryJohnson72'), 'mary johnson');
  assert.equal(full('mary_johnson'), 'mary johnson');
  assert.equal(full('mary.johnson'), 'mary johnson');
  assert.equal(full('maryjohnson'), 'mary johnson', 'run together with a common surname');
  assert.equal(full('Mary J. Johnson'), 'mary johnson', 'middle initial');
  assert.equal(full('Linda Kowalczyk'), 'linda kowalczyk', 'with a space, an uncommon surname counts');
  assert.equal(full('Mary Thomas'), 'mary thomas', 'a common surname that is also a first name');
  assert.equal(full('SusanHendrickson'), 'susan hendrickson', 'surname-shaped ending');
});

test('handles that start with a first name are not full names', () => {
  for (const n of ['Mary', 'Mary1965', 'Mary Ann', 'Lisa Marie', 'MaryLovesDogs', 'SweetMary', 'TexasMike', 'Kate Sweet', 'John Texas',
    'KateDances', 'mike_rides', 'BigJohn', 'Heafreak69', 'jo', 'xkqzjwp', 'DFWlady', 'Mike 4 U', 'happyguy', 'maryk', 'Brandy Girl', 'Johnny Cowboy']) {
    assert.equal(full(n), null, n);
  }
});

test('old-fashioned scammer first names', () => {
  assert.equal(oldName('Mary'), 'mary');
  assert.equal(oldName('mary1965'), 'mary');
  assert.equal(oldName('Agnes_K'), 'agnes');
  assert.equal(oldName('MildredSmith'), 'mildred');
  assert.equal(oldName('Maryland'), null, 'not a name');
  assert.equal(oldName('Ashley'), null);
  assert.equal(oldName('SweetMary'), null, 'only the first word');
});

test("a full name on a woman's profile goes to review on its own; elsewhere it needs another hint", () => {
  const woman = riskFlags({ country: 'US', displayName: 'Linda Carter', gender: 'woman' });
  assert.deepEqual(woman.map((f) => f.code), ['full_name']);
  assert.equal(woman[0].review, true);
  assert.equal(riskConfidence(woman), 'low');
  assert.match(woman[0].text, /Real women almost never put their full name/);

  const man = riskFlags({ country: 'US', displayName: 'David Carter', gender: 'man' });
  assert.deepEqual(man.map((f) => f.code), ['full_name_note']);
  assert.equal(man[0].review, false);

  // a man's full name plus scam wording: two notes make a low-confidence review
  const both = riskFlags({ country: 'US', displayName: 'David Carter', gender: 'man', about: 'I am a God fearing man looking for love.' });
  assert.equal(both.every((f) => f.review), true);
});

test('an old-fashioned name is only a note, and adds to other hints', () => {
  const alone = riskFlags({ country: 'US', displayName: 'Mary1965', gender: 'woman' });
  assert.deepEqual(alone.map((f) => f.code), ['old_name']);
  assert.equal(alone[0].review, false);

  const fullOld = riskFlags({ country: 'US', displayName: 'Mary Johnson', gender: 'woman' });
  assert.deepEqual(fullOld.map((f) => f.code).sort(), ['full_name', 'old_name']);
  assert.equal(riskConfidence(fullOld), 'medium');

  const withWording = riskFlags({ country: 'US', displayName: 'Agnes', gender: 'woman', about: 'Hello dear, kindly message me.' });
  assert.equal(withWording.every((f) => f.review), true);
});

test('ordinary handles get no name hints', () => {
  for (const displayName of ['DFWlady', 'TexasMike', 'SweetPea72', 'Ashley', 'Kate Sweet']) {
    assert.deepEqual(nameHints({ displayName, gender: 'woman' }), [], displayName);
  }
});
