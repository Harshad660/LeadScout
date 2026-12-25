import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { OpenStreetMapProvider } from '../../src/services/providers/OpenStreetMapProvider.js';

test('OpenStreetMapProvider normalizes OSM element and leaves Google fields unavailable', () => {
  const provider = new OpenStreetMapProvider();
  const lead = provider.normalizeOsmElement(
    {
      type: 'node',
      id: 987654,
      lat: 18.5204,
      lon: 73.8567,
      tags: {
        name: 'Bright Smile Dental',
        amenity: 'dentist',
        'addr:street': 'FC Road',
        'addr:city': 'Pune',
        'addr:postcode': '411004',
        phone: '+91 20 25530000',
        website: 'https://brightsmile.in'
      }
    },
    {
      canonicalCategory: 'Dentist',
      geocodedLocation: { city: 'Pune', postcode: null },
      keyword: 'Dentists'
    }
  );

  assert.equal(lead.businessName, 'Bright Smile Dental');
  assert.equal(lead.dataSource, 'openstreetmap');
  assert.equal(lead.sourceBusinessId, 'node/987654');
  assert.equal(lead.sourceUrl, 'https://www.openstreetmap.org/node/987654');
  assert.equal(lead.rating, null);
  assert.equal(lead.reviewCount, null);
  assert.equal(lead.googleMapsUrl, null);
});

test('OpenStreetMapProvider throws clean AppError when external provider fails', async () => {
  const originalGet = axios.get;
  axios.get = async () => {
    throw new Error('Network unreachable');
  };

  try {
    const provider = new OpenStreetMapProvider();
    await assert.rejects(
      () => provider.geocodeLocation('Pune'),
      (err) => err.statusCode === 404 && err.code === 'LOCATION_NOT_FOUND'
    );
  } finally {
    axios.get = originalGet;
  }
});

test('OpenStreetMapProvider falls back to Nominatim bounded search when Overpass fails or returns HTML', async () => {
  const originalPost = axios.post;
  const originalGet = axios.get;

  axios.post = async () => ({
    status: 200,
    headers: { 'content-type': 'text/html' },
    data: '<html><body>Error: runtime error: Unix_Socket::7</body></html>'
  });

  axios.get = async (_url, config) => {
    assert.equal(config.params.bounded, 1);
    assert.equal(config.params.extratags, 1);
    return {
      data: [
        {
          osm_type: 'node',
          osm_id: 14340249166,
          lat: '12.9042562',
          lon: '77.5733092',
          category: 'office',
          type: 'it',
          name: 'Webshark Web Services',
          address: {
            road: 'Kanakapura Road',
            city: 'Bengaluru',
            postcode: '560078'
          },
          extratags: {
            email: 'sales@webshark.tech',
            phone: '+91 76203 61284',
            website: 'https://www.webshark.tech/'
          }
        }
      ]
    };
  };

  try {
    const provider = new OpenStreetMapProvider();
    provider.enforceRateLimit = async () => {};

    const result = await provider.searchBusinesses({
      keyword: 'Software Companies',
      geocodedLocation: {
        displayName: 'Bengaluru, Karnataka, India',
        lat: 12.9767936,
        lon: 77.590082,
        boundingBox: [12.8334905, 13.1426196, 77.4598797, 77.7840639],
        osmType: 'relation',
        osmId: '7902476',
        city: 'Bengaluru',
        postcode: null
      },
      maxLeads: 10
    });

    assert.equal(result.leads.length, 1);
    assert.equal(result.leads[0].businessName, 'Webshark Web Services');
    assert.equal(result.leads[0].primaryEmail, 'sales@webshark.tech');
    assert.equal(result.leads[0].phone, '+91 76203 61284');
    assert.equal(result.leads[0].website, 'https://www.webshark.tech/');
    assert.equal(result.leads[0].dataSource, 'openstreetmap');
    assert.equal(result.leads[0].rating, null);
  } finally {
    axios.post = originalPost;
    axios.get = originalGet;
  }
});

