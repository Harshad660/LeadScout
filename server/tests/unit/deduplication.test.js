import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanLeadRecord,
  normalizeBusinessName,
  normalizePhoneNumber
} from '../../src/services/deduplication/normalizer.js';
import {
  deduplicateBatch,
  isSameBusinessEntity
} from '../../src/services/deduplication/deduplicator.js';

test('normalizes business names and Indian/international phone numbers', () => {
  assert.equal(normalizeBusinessName('Acme Tech Pvt. Ltd.'), 'acme tech');
  assert.equal(normalizeBusinessName('Smile & Care Dental'), 'smile and care dental');
  assert.equal(normalizePhoneNumber('+91 98220-01122'), '9822001122');
  assert.equal(normalizePhoneNumber('020-25551234'), '2025551234');
});

test('deduplicates same business entity while preserving distinct branches sharing phone/website', () => {
  const branchA = cleanLeadRecord({
    businessName: 'Apollo Dental Clinic',
    category: 'Dentist',
    fullAddress: '12 FC Road, Pune',
    city: 'Pune',
    phone: '+91 20 12345678',
    website: 'https://apollodental.in',
    location: { lat: 18.5204, lng: 73.8567 },
    dataSource: 'openstreetmap',
    sourceBusinessId: 'node/101'
  });

  const branchADuplicate = cleanLeadRecord({
    businessName: 'Apollo Dental Clinic',
    category: 'Dentist',
    fullAddress: '12 FC Road, Pune',
    city: 'Pune',
    phone: '020 12345678',
    website: 'https://apollodental.in',
    emails: [{ address: 'pune@apollodental.in', sourceUrl: 'https://apollodental.in/contact' }],
    location: { lat: 18.5205, lng: 73.8567 },
    dataSource: 'google_places',
    sourceBusinessId: 'gp/999'
  });

  const branchB = cleanLeadRecord({
    businessName: 'Apollo Dental Clinic',
    category: 'Dentist',
    fullAddress: '88 MG Road, Mumbai',
    city: 'Mumbai',
    phone: '+91 20 12345678', // Shared corporate helpline
    website: 'https://apollodental.in', // Shared corporate website
    location: { lat: 19.076, lng: 72.8777 },
    dataSource: 'openstreetmap',
    sourceBusinessId: 'node/202'
  });

  assert.equal(isSameBusinessEntity(branchA, branchADuplicate), true);
  assert.equal(isSameBusinessEntity(branchA, branchB), false);

  const { uniqueLeads, duplicatesRemoved } = deduplicateBatch([
    branchA,
    branchADuplicate,
    branchB
  ]);
  assert.equal(uniqueLeads.length, 2);
  assert.equal(duplicatesRemoved, 1);
  assert.equal(uniqueLeads[0].primaryEmail, 'pune@apollodental.in');
});

