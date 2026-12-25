import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSupportedCategories,
  mapKeywordToCategories
} from '../../src/services/providers/CategoryMapper.js';

test('maps common industry keywords to OSM tags', () => {
  const dentist = mapKeywordToCategories('Dentists');
  assert.equal(dentist.canonicalCategory, 'Dentist');
  assert.equal(dentist.matchedFromDictionary, true);
  assert.ok(dentist.osmTags.some((t) => t.key === 'amenity' && t.value === 'dentist'));

  const ca = mapKeywordToCategories('Chartered Accountants');
  assert.equal(ca.canonicalCategory, 'Chartered Accountant');
  assert.ok(ca.osmTags.some((t) => t.key === 'office' && t.value === 'accountant'));

  const mfg = mapKeywordToCategories('Manufacturers');
  assert.equal(mfg.canonicalCategory, 'Manufacturer');
  assert.ok(mfg.osmTags.some((t) => t.key === 'man_made' && t.value === 'works'));
});

test('falls back safely for custom unmapped keywords', () => {
  const custom = mapKeywordToCategories('solar panel installer!');
  assert.equal(custom.matchedFromDictionary, false);
  assert.equal(custom.canonicalCategory, 'Solar Panel Installer');
  assert.equal(custom.namePattern, 'solar');
  assert.deepEqual(custom.osmTags, []);
});

test('exposes supported category catalog', () => {
  const list = getSupportedCategories();
  assert.ok(Array.isArray(list) && list.length >= 10);
});
