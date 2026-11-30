import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeLabel } from '../src/index';

test('place label shows city, state or region, and country', () => {
  assert.equal(placeLabel({ city: 'Bushnell', region: 'FL', country: 'US' }), 'Bushnell, FL, USA');
  assert.equal(placeLabel({ city: 'Berowra Heights', region: 'NSW', country: 'AU' }), 'Berowra Heights, NSW, Australia');
  assert.equal(placeLabel({ city: 'Leeds', region: 'ENG', country: 'GB' }), 'Leeds, ENG, UK');
  assert.equal(placeLabel({ city: 'Singapore', region: '', country: 'SG' }), 'Singapore', 'city-state not repeated');
  assert.equal(placeLabel({ city: 'Irving', region: 'TX', country: '' }), 'Irving, TX, USA', 'older records were all US');
  assert.equal(placeLabel({ city: '', region: '', country: 'CA' }), 'Canada');
});
