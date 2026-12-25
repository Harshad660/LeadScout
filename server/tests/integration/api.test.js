process.env.NODE_ENV = 'test';

import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import ExcelJS from 'exceljs';
import app from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import Lead from '../../src/models/Lead.js';
import providerRegistry from '../../src/services/providers/ProviderRegistry.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/leadscout_test';

function extractCookieValue(setCookieHeaders = [], name) {
  for (const header of setCookieHeaders) {
    const match = header.match(new RegExp(`^${name}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

before(async () => {
  await connectDatabase(TEST_DB_URI);
  await mongoose.connection.db.dropDatabase();
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.db.dropDatabase();
  }
  await disconnectDatabase();
});

test('full authenticated API lifecycle, isolation, search job, filtering, and exports', async () => {
  const agentA = request.agent(app);
  const agentB = request.agent(app);

  // 1. Unauthorized check
  const unauthRes = await request(app).get('/api/leads');
  assert.equal(unauthRes.status, 401);

  // 2. Register User A
  const regA = await agentA.post('/api/auth/register').send({
    name: 'Alice Admin',
    email: 'alice@leadscout.test',
    password: 'Password123!'
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.body.data.user.email, 'alice@leadscout.test');
  const csrfA = extractCookieValue(regA.headers['set-cookie'], 'XSRF-TOKEN');
  assert.ok(csrfA);

  // 3. Verify CSRF protection blocks cookie-authenticated mutation without X-CSRF-Token
  const missingCsrfRes = await agentA.post('/api/search').send({
    keyword: 'Dentists',
    location: 'Pune',
    maxLeads: 10
  });
  assert.equal(missingCsrfRes.status, 403);

  // 4. Register User B
  const regB = await agentB.post('/api/auth/register').send({
    name: 'Bob User',
    email: 'bob@leadscout.test',
    password: 'Password123!'
  });
  assert.equal(regB.status, 201);
  const csrfB = extractCookieValue(regB.headers['set-cookie'], 'XSRF-TOKEN');

  // 5. Validation check on /api/search
  const badSearch = await agentA
    .post('/api/search')
    .set('X-CSRF-Token', csrfA)
    .send({ keyword: 'a', location: 'Pune', maxLeads: 500 });
  assert.equal(badSearch.status, 400);

  // 6. Mock OpenStreetMapProvider for deterministic background SearchJob test
  const osmProvider = providerRegistry.getProvider('openstreetmap');
  const origGeocode = osmProvider.geocodeLocation.bind(osmProvider);
  const origSearch = osmProvider.searchBusinesses.bind(osmProvider);

  osmProvider.geocodeLocation = async (location) => ({
    displayName: `${location}, Maharashtra, India`,
    lat: 18.5204,
    lon: 73.8567,
    boundingBox: [18.4, 18.6, 73.7, 73.9],
    osmType: 'relation',
    osmId: '12345',
    city: location,
    postcode: '411001'
  });

  osmProvider.searchBusinesses = async () => ({
    resolvedCategory: 'Dentist',
    totalRawElements: 3,
    leads: [
      {
        businessName: 'Pune Dental Care',
        category: 'Dentist',
        fullAddress: '101 FC Road, Pune',
        city: 'Pune',
        pincode: '411004',
        phone: '+91 20 25551111',
        website: null,
        emails: [{ address: 'care@punedental.test', sourceUrl: 'https://www.openstreetmap.org/node/1001' }],
        primaryEmail: 'care@punedental.test',
        socialLinks: { facebook: null, instagram: null, linkedin: null, twitter: null, sourceUrl: null },
        rating: null,
        reviewCount: null,
        googleMapsUrl: null,
        businessHours: 'Mo-Sa 09:00-20:00',
        location: { lat: 18.5204, lng: 73.8567 },
        dataSource: 'openstreetmap',
        sourceBusinessId: 'node/1001',
        sourceUrl: 'https://www.openstreetmap.org/node/1001'
      },
      {
        businessName: 'Pune Dental Care', // Intentional duplicate with same coords
        category: 'Dentist',
        fullAddress: '101 FC Road, Pune',
        city: 'Pune',
        pincode: '411004',
        phone: '020 25551111',
        website: null,
        emails: [],
        primaryEmail: null,
        socialLinks: { facebook: null, instagram: null, linkedin: null, twitter: null, sourceUrl: null },
        rating: null,
        reviewCount: null,
        googleMapsUrl: null,
        businessHours: null,
        location: { lat: 18.52041, lng: 73.85671 },
        dataSource: 'openstreetmap',
        sourceBusinessId: 'node/1002',
        sourceUrl: 'https://www.openstreetmap.org/node/1002'
      },
      {
        businessName: '=SmileClinic', // Formula injection test payload
        category: 'Dentist',
        fullAddress: '202 Koregaon Park, Pune',
        city: 'Pune',
        pincode: '411001',
        phone: null,
        website: null,
        emails: [],
        primaryEmail: null,
        socialLinks: { facebook: null, instagram: null, linkedin: null, twitter: null, sourceUrl: null },
        rating: null,
        reviewCount: null,
        googleMapsUrl: null,
        businessHours: null,
        location: { lat: 18.5362, lng: 73.8939 },
        dataSource: 'openstreetmap',
        sourceBusinessId: 'node/1003',
        sourceUrl: 'https://www.openstreetmap.org/node/1003'
      }
    ]
  });

  let jobId;
  try {
    const startRes = await agentA
      .post('/api/search')
      .set('X-CSRF-Token', csrfA)
      .send({
        keyword: 'Dentists',
        location: 'Pune',
        maxLeads: 20,
        enableEnrichment: false
      });

    assert.equal(startRes.status, 202);
    jobId = startRes.body.data.job._id;

    // Poll until job reaches terminal state
    let jobStatus = null;
    for (let i = 0; i < 30; i += 1) {
      const statusRes = await agentA.get(`/api/search/${jobId}/status`);
      assert.equal(statusRes.status, 200);
      jobStatus = statusRes.body.data.job;
      if (['completed', 'partial', 'failed', 'cancelled'].includes(jobStatus.status)) {
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }

    assert.equal(jobStatus.status, 'completed');
    assert.equal(jobStatus.progress.totalFound, 3);
    assert.equal(jobStatus.progress.duplicatesRemoved, 1);
    assert.equal(jobStatus.progress.saved, 2);
  } finally {
    osmProvider.geocodeLocation = origGeocode;
    osmProvider.searchBusinesses = origSearch;
  }

  // 7. Verify Search History logged
  const historyRes = await agentA.get('/api/search/history');
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.body.data.items.length, 1);
  assert.equal(historyRes.body.data.items[0].resultsCount, 2);

  // 8. Verify Leads listing, filtering, pagination
  const leadsRes = await agentA.get('/api/leads?hasEmail=true');
  assert.equal(leadsRes.status, 200);
  assert.equal(leadsRes.body.data.leads.length, 1);
  assert.equal(leadsRes.body.data.leads[0].businessName, 'Pune Dental Care');

  const leadId = leadsRes.body.data.leads[0]._id;

  // 9. Verify Cross-User Isolation (User B cannot access User A's lead or job)
  const crossLeadRes = await agentB.get(`/api/leads/${leadId}`);
  assert.equal(crossLeadRes.status, 404);

  const crossJobRes = await agentB.get(`/api/search/${jobId}/status`);
  assert.equal(crossJobRes.status, 404);

  const bobLeadsRes = await agentB.get('/api/leads');
  assert.equal(bobLeadsRes.status, 200);
  assert.equal(bobLeadsRes.body.data.leads.length, 0);

  // 10. Save/Unsave & Patch Lead
  const saveRes = await agentA
    .post(`/api/leads/${leadId}/save`)
    .set('X-CSRF-Token', csrfA)
    .send({ notes: 'Follow up Monday' });
  assert.equal(saveRes.status, 200);
  assert.equal(saveRes.body.data.isSaved, true);

  const savedListRes = await agentA.get('/api/leads?savedOnly=true');
  assert.equal(savedListRes.status, 200);
  assert.equal(savedListRes.body.data.leads.length, 1);

  const patchRes = await agentA
    .patch(`/api/leads/${leadId}`)
    .set('X-CSRF-Token', csrfA)
    .send({ city: 'Pune Metro' });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.lead.city, 'Pune Metro');

  // 11. Dashboard stats reflect actual MongoDB state
  const statsRes = await agentA.get('/api/dashboard/stats');
  assert.equal(statsRes.status, 200);
  assert.equal(statsRes.body.data.kpis.totalLeads, 2);
  assert.equal(statsRes.body.data.kpis.leadsWithEmail, 1);
  assert.equal(statsRes.body.data.kpis.leadsWithPhone, 1);
  assert.equal(statsRes.body.data.kpis.savedLeadsCount, 1);

  // 12. CSV & Excel exports + formula sanitization + Export History
  const csvRes = await agentA
    .post('/api/export/csv')
    .set('X-CSRF-Token', csrfA)
    .send({ scope: 'all', columns: ['businessName', 'city', 'primaryEmail'] });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.text.includes("'=SmileClinic"));

  const xlsxRes = await agentA
    .post('/api/export/excel')
    .set('X-CSRF-Token', csrfA)
    .buffer(true)
    .parse((res, cb) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    })
    .send({ scope: 'all', columns: ['businessName', 'city'] });
  assert.equal(xlsxRes.status, 200);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsxRes.body);
  const ws = wb.getWorksheet('Leads');
  assert.ok(ws);

  const exportHistRes = await agentA.get('/api/export/history');
  assert.equal(exportHistRes.status, 200);
  assert.equal(exportHistRes.body.data.items.length, 2);

  // 13. Bulk delete & verify cleanup
  const allDocs = await Lead.find({}).lean();
  const deleteIds = allDocs.map((d) => d._id.toString());
  const bulkDelRes = await agentA
    .post('/api/leads/bulk-delete')
    .set('X-CSRF-Token', csrfA)
    .send({ ids: deleteIds });
  assert.equal(bulkDelRes.status, 200);
  assert.equal(bulkDelRes.body.data.deletedCount, 2);

  // 14. Logout & verify cookie cleared
  const logoutRes = await agentA.post('/api/auth/logout').set('X-CSRF-Token', csrfA);
  assert.equal(logoutRes.status, 200);
  const meAfterLogout = await agentA.get('/api/auth/me');
  assert.equal(meAfterLogout.status, 401);

  // Keep csrfB referenced cleanly
  assert.ok(csrfB);
});
