import assert from 'node:assert/strict';
import { test } from 'node:test';
import { examplesPrompt } from '../src/engines';
import { cleanExamples } from '../src/server';

test('moderator examples: trimmed, capped at 8, quoted into the text-check prompt', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ text: ` example ${i} `, label: 'sexual', note: 'n' }));
  const ex = cleanExamples([...many, { text: '' }, null, 'x']);
  assert.equal(ex.length, 8);
  assert.equal(ex[0].text, 'example 0');
  assert.deepEqual(cleanExamples('nope'), []);
  assert.equal(examplesPrompt([]), '', 'no examples: the prompt is unchanged');
  const p = examplesPrompt([{ text: 'hey u "dtf"?', label: 'sexual', note: 'Hookup code' }]);
  assert.match(p, /"hey u \\"dtf\\"\?" \[sexual\]\. Moderator's note: Hookup code/);
});
