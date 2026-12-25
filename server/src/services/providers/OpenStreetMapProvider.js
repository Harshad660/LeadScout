import axios from 'axios';
import env from '../../config/env.js';
import logger from '../../config/logger.js';
import { AppError } from '../../utils/AppError.js';
import { BaseProvider } from './BaseProvider.js';
import { mapKeywordToCategories } from './CategoryMapper.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const OVERPASS_ENDPOINTS = [
  () => env.overpassBaseUrl,
  () => 'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  () => 'https://overpass.private.coffee/api/interpreter'
];

export class OpenStreetMapProvider extends BaseProvider {
  constructor() {
    super();
    this.lastRequestAt = 0;
  }

  get id() {
    return 'openstreetmap';
  }

  get name() {
    return 'OpenStreetMap (Nominatim & Overpass API)';
  }

  get attribution() {
    return '© OpenStreetMap contributors (ODbL)';
  }

  get capabilities() {
    return {
      ratings: false,
      reviews: false,
      googleMapsUrl: false
    };
  }

  async enforceRateLimit(signal) {
    const elapsed = Date.now() - this.lastRequestAt;
    const waitMs = Math.max(0, env.providerRateLimitMs - elapsed);
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    if (signal?.aborted) {
      throw new AppError('Search cancelled by user', 499, 'SEARCH_CANCELLED');
    }
    this.lastRequestAt = Date.now();
  }

  async geocodeLocation(location, areaOrPincode = null, signal = null) {
    const queries = areaOrPincode
      ? [`${areaOrPincode}, ${location}`, location]
      : [location];

    for (const q of queries) {
      await this.enforceRateLimit(signal);
      try {
        const response = await axios.get(`${env.nominatimBaseUrl}/search`, {
          params: {
            q,
            format: 'jsonv2',
            addressdetails: 1,
            limit: 3
          },
          headers: {
            'User-Agent': env.osmUserAgent,
            Accept: 'application/json'
          },
          timeout: 12000,
          signal
        });

        const results = Array.isArray(response.data) ? response.data : [];
        if (results.length > 0) {
          // Prefer administrative boundaries / cities / suburbs over isolated buildings
          const preferred =
            results.find((r) =>
              ['boundary', 'place', 'highway'].includes(r.class)
            ) || results[0];

          const bbox = Array.isArray(preferred.boundingbox)
            ? preferred.boundingbox.map(Number)
            : [];

          return {
            displayName: preferred.display_name,
            lat: Number(preferred.lat),
            lon: Number(preferred.lon),
            boundingBox: bbox, // [south, north, west, east]
            osmType: preferred.osm_type || null,
            osmId: preferred.osm_id ? String(preferred.osm_id) : null,
            city:
              preferred.address?.city ||
              preferred.address?.town ||
              preferred.address?.village ||
              preferred.address?.state_district ||
              location,
            postcode: preferred.address?.postcode || null
          };
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
          throw new AppError('Search cancelled by user', 499, 'SEARCH_CANCELLED');
        }
        logger.warn('Nominatim geocoding attempt failed', { query: q, message: err.message });
      }
    }

    throw new AppError(
      `Could not resolve location "${areaOrPincode ? `${areaOrPincode}, ` : ''}${location}". Please verify the city or area name.`,
      404,
      'LOCATION_NOT_FOUND'
    );
  }

  buildOverpassQuery({ geocodedLocation, categoryMapping, maxLeads, broadArea = false }) {
    const { osmTags, namePattern } = categoryMapping;
    const limit = Math.min(Math.max(maxLeads * 2, 40), 400);

    // Compute spatial filter: prefer areaId for relation/way, or bounded box/radius
    let areaDecl = '';
    let spatialFilter = '';

    const canUseArea =
      geocodedLocation.osmType === 'relation' && geocodedLocation.osmId;

    if (canUseArea && !broadArea) {
      const areaId = 3600000000 + Number(geocodedLocation.osmId);
      areaDecl = `area(${areaId})->.searchArea;`;
      spatialFilter = '(area.searchArea)';
    } else if (
      geocodedLocation.boundingBox &&
      geocodedLocation.boundingBox.length === 4
    ) {
      const [south, north, west, east] = geocodedLocation.boundingBox;
      // Ensure bounding box is at least ~10km across when small (e.g. a pincode/neighborhood)
      const latSpan = Math.abs(north - south);
      const lonSpan = Math.abs(east - west);
      if (latSpan < 0.08 || lonSpan < 0.08) {
        const radiusMeters = broadArea ? 20000 : 10000;
        spatialFilter = `(around:${radiusMeters},${geocodedLocation.lat},${geocodedLocation.lon})`;
      } else {
        spatialFilter = `(${south},${west},${north},${east})`;
      }
    } else {
      const radiusMeters = broadArea ? 25000 : 15000;
      spatialFilter = `(around:${radiusMeters},${geocodedLocation.lat},${geocodedLocation.lon})`;
    }

    const clauses = [];
    for (const tag of osmTags) {
      const selector =
        tag.value === '*' ? `["${tag.key}"]` : `["${tag.key}"="${tag.value}"]`;
      clauses.push(`  nwr${selector}["name"]${spatialFilter};`);
    }

    // Add targeted name-regex fallback for custom keywords or sparse tag coverage
    if (namePattern && namePattern.length >= 3) {
      if (!categoryMapping.matchedFromDictionary) {
        clauses.push(
          `  nwr["name"~"${namePattern}",i]["amenity"]${spatialFilter};`,
          `  nwr["name"~"${namePattern}",i]["office"]${spatialFilter};`,
          `  nwr["name"~"${namePattern}",i]["shop"]${spatialFilter};`,
          `  nwr["name"~"${namePattern}",i]["craft"]${spatialFilter};`,
          `  nwr["name"~"${namePattern}",i]["industrial"]${spatialFilter};`,
          `  nwr["name"~"${namePattern}",i]["healthcare"]${spatialFilter};`
        );
      } else if (osmTags.some((t) => t.key === 'office' && t.value === 'company')) {
        // For broad office=company tags, also match keyword in name across offices
        clauses.push(
          `  nwr["name"~"${namePattern}",i]["office"]${spatialFilter};`
        );
      }
    }

    return `[out:json][timeout:20];
${areaDecl}
(
${clauses.join('\n')}
);
out center tags ${limit};`;
  }

  async executeOverpassQuery(query, signal) {
    let lastError = null;
    for (const getEndpoint of OVERPASS_ENDPOINTS) {
      const endpoint = getEndpoint();
      await this.enforceRateLimit(signal);
      try {
        const response = await axios.post(
          endpoint,
          `data=${encodeURIComponent(query)}`,
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
              'User-Agent': env.osmUserAgent,
              Accept: 'application/json'
            },
            timeout: 15000,
            signal
          }
        );

        if (response.data && Array.isArray(response.data.elements)) {
          return response.data.elements;
        }

        const snippet =
          typeof response.data === 'string'
            ? response.data.replace(/\s+/g, ' ').slice(0, 200)
            : 'Unexpected non-Overpass response body';
        const formatErr = new Error(`Non-JSON Overpass response: ${snippet}`);
        lastError = formatErr;
        logger.warn('Overpass returned non-JSON or error payload', {
          endpoint,
          status: response.status,
          contentType: response.headers?.['content-type'],
          snippet
        });
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
          throw new AppError('Search cancelled by user', 499, 'SEARCH_CANCELLED');
        }
        lastError = err;
        logger.warn('Overpass query attempt failed', {
          endpoint,
          status: err.response?.status,
          message: err.message
        });
      }
    }

    throw new AppError(
      'OpenStreetMap Overpass service is temporarily unavailable or rate-limited. Please try again shortly.',
      503,
      'PROVIDER_UNAVAILABLE',
      { reason: lastError?.message }
    );
  }

  getNominatimViewbox(geocodedLocation) {
    if (
      Array.isArray(geocodedLocation?.boundingBox) &&
      geocodedLocation.boundingBox.length === 4
    ) {
      const [south, north, west, east] = geocodedLocation.boundingBox;
      if ([south, north, west, east].every((n) => Number.isFinite(n))) {
        return `${west},${north},${east},${south}`;
      }
    }
    if (
      Number.isFinite(geocodedLocation?.lat) &&
      Number.isFinite(geocodedLocation?.lon)
    ) {
      const pad = 0.12;
      const { lat, lon } = geocodedLocation;
      return `${lon - pad},${lat + pad},${lon + pad},${lat - pad}`;
    }
    return null;
  }

  nominatimResultToOsmElement(item) {
    if (!item || !item.osm_type || !item.osm_id) return null;
    const addr = item.address || {};
    const extratags = item.extratags || {};
    const name = (
      item.name ||
      addr[item.type] ||
      addr[item.category] ||
      ''
    ).trim();
    if (!name) return null;

    // Skip generic landuse/construction/highway entries when searching businesses
    if (['highway', 'boundary', 'barrier', 'railway'].includes(item.category)) {
      return null;
    }
    if (
      item.category === 'landuse' &&
      !['industrial', 'commercial'].includes(item.type)
    ) {
      return null;
    }

    const tags = {
      ...extratags,
      name,
      ...(item.category && item.type ? { [item.category]: item.type } : {}),
      ...(addr.house_number ? { 'addr:housenumber': addr.house_number } : {}),
      ...(addr.road ? { 'addr:street': addr.road } : {}),
      ...(addr.suburb || addr.neighbourhood
        ? { 'addr:suburb': addr.suburb || addr.neighbourhood }
        : {}),
      ...(addr.city || addr.town || addr.village
        ? { 'addr:city': addr.city || addr.town || addr.village }
        : {}),
      ...(addr.state ? { 'addr:state': addr.state } : {}),
      ...(addr.postcode ? { 'addr:postcode': addr.postcode } : {})
    };

    return {
      type: item.osm_type,
      id: item.osm_id,
      lat: Number(item.lat),
      lon: Number(item.lon),
      tags
    };
  }

  async searchViaNominatimFallback({
    keyword,
    geocodedLocation,
    categoryMapping,
    maxLeads,
    signal
  }) {
    const viewbox = this.getNominatimViewbox(geocodedLocation);
    if (!viewbox) {
      throw new AppError(
        'OpenStreetMap Overpass service is temporarily unavailable and no bounding box is available for fallback search.',
        503,
        'PROVIDER_UNAVAILABLE'
      );
    }

    const queries = [];
    for (const tag of categoryMapping.osmTags || []) {
      if (tag.value && tag.value !== '*') {
        queries.push(`[${tag.key}=${tag.value}]`);
      }
    }
    if (queries.length === 0 && keyword) {
      queries.push(keyword);
    }

    const maxQueries = Math.min(queries.length, 4);
    const seen = new Set();
    const elements = [];

    for (let i = 0; i < maxQueries; i += 1) {
      const q = queries[i];
      await this.enforceRateLimit(signal);
      try {
        const remaining = Math.min(50, Math.max(10, maxLeads - elements.length + 10));
        const response = await axios.get(`${env.nominatimBaseUrl}/search`, {
          params: {
            q,
            format: 'jsonv2',
            addressdetails: 1,
            extratags: 1,
            limit: remaining,
            viewbox,
            bounded: 1
          },
          headers: {
            'User-Agent': env.osmUserAgent,
            Accept: 'application/json'
          },
          timeout: 12000,
          signal
        });

        const items = Array.isArray(response.data) ? response.data : [];
        for (const item of items) {
          const el = this.nominatimResultToOsmElement(item);
          if (!el) continue;
          const key = `${el.type}/${el.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          elements.push(el);
        }

        if (elements.length >= maxLeads) {
          break;
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
          throw new AppError('Search cancelled by user', 499, 'SEARCH_CANCELLED');
        }
        logger.warn('Nominatim fallback query attempt failed', {
          query: q,
          status: err.response?.status,
          message: err.message
        });
      }
    }

    return elements;
  }

  normalizeOsmElement(el, { canonicalCategory, geocodedLocation, keyword }) {
    const tags = el.tags || {};
    const businessName = (
      tags.name ||
      tags['name:en'] ||
      tags.brand ||
      tags.operator ||
      ''
    ).trim();

    if (!businessName) {
      return null;
    }

    // Filter out overly generic office=company hits if user searched specifically for software/IT
    // when name doesn't match and no specific software/it tag is set
    const isSpecificSoftwareSearch =
      canonicalCategory === 'Software / IT Company' &&
      tags.office === 'company' &&
      !String(tags.description || '').toLowerCase().includes('software') &&
      !String(tags.description || '').toLowerCase().includes('it') &&
      !businessName.toLowerCase().match(/soft|tech|it|info|cyber|cloud|data|digital|sys|web|app|code|ai|solut/);

    if (isSpecificSoftwareSearch) {
      return null;
    }

    const addressParts = [
      tags['addr:housenumber'],
      tags['addr:housename'],
      tags['addr:street'],
      tags['addr:suburb'] || tags['addr:neighbourhood'],
      tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
      tags['addr:state'],
      tags['addr:postcode']
    ]
      .map((part) => (part ? String(part).trim() : ''))
      .filter(Boolean);

    const fullAddress =
      (tags['addr:full'] && String(tags['addr:full']).trim()) ||
      (addressParts.length > 0 ? addressParts.join(', ') : null);

    const city =
      tags['addr:city'] ||
      tags['addr:town'] ||
      tags['addr:village'] ||
      geocodedLocation.city ||
      null;

    const pincode = tags['addr:postcode'] || geocodedLocation.postcode || null;

    const phone =
      tags.phone ||
      tags['contact:phone'] ||
      tags['contact:mobile'] ||
      tags.mobile ||
      null;

    const website =
      tags.website ||
      tags['contact:website'] ||
      tags['website:official'] ||
      tags.url ||
      null;

    const osmEmail = tags.email || tags['contact:email'] || null;
    const sourceUrl = `https://www.openstreetmap.org/${el.type}/${el.id}`;

    const emails = osmEmail
      ? osmEmail
          .split(/[;,]/)
          .map((e) => e.trim().toLowerCase())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
          .map((address) => ({ address, sourceUrl, extractedAt: new Date() }))
      : [];

    const socialLinks = {
      facebook: tags['contact:facebook'] || tags.facebook || null,
      instagram: tags['contact:instagram'] || tags.instagram || null,
      linkedin: tags['contact:linkedin'] || tags.linkedin || null,
      twitter: tags['contact:twitter'] || tags.twitter || null,
      sourceUrl:
        tags['contact:facebook'] ||
        tags['contact:instagram'] ||
        tags['contact:linkedin'] ||
        tags['contact:twitter']
          ? sourceUrl
          : null
    };

    const lat =
      el.lat !== undefined
        ? Number(el.lat)
        : el.center?.lat !== undefined
          ? Number(el.center.lat)
          : null;
    const lng =
      el.lon !== undefined
        ? Number(el.lon)
        : el.center?.lon !== undefined
          ? Number(el.center.lon)
          : null;

    const specificCategory =
      canonicalCategory ||
      tags.healthcare ||
      tags.office ||
      tags.amenity ||
      tags.shop ||
      tags.craft ||
      keyword;

    return {
      businessName,
      category: specificCategory,
      fullAddress,
      city,
      pincode,
      phone: phone ? String(phone).trim() : null,
      phoneSourceUrl: phone ? sourceUrl : null,
      website: website ? String(website).trim() : null,
      emails,
      primaryEmail: emails[0]?.address || null,
      socialLinks,
      rating: null,
      reviewCount: null,
      googleMapsUrl: null,
      businessHours: tags.opening_hours ? String(tags.opening_hours).trim() : null,
      location: { lat, lng },
      dataSource: this.id,
      sourceBusinessId: `${el.type}/${el.id}`,
      sourceUrl
    };
  }

  async searchBusinesses({
    keyword,
    geocodedLocation,
    maxLeads = 50,
    signal = null
  }) {
    const categoryMapping = mapKeywordToCategories(keyword);
    let elements = [];

    try {
      const query = this.buildOverpassQuery({
        geocodedLocation,
        categoryMapping,
        maxLeads,
        broadArea: false
      });

      elements = await this.executeOverpassQuery(query, signal);

      // If area-scoped query returned very few records, try broader radius fallback once
      if (elements.length < Math.min(5, maxLeads) && geocodedLocation.lat != null) {
        const broadQuery = this.buildOverpassQuery({
          geocodedLocation,
          categoryMapping,
          maxLeads,
          broadArea: true
        });
        try {
          const broadElements = await this.executeOverpassQuery(broadQuery, signal);
          if (broadElements.length > elements.length) {
            elements = broadElements;
          }
        } catch (broadErr) {
          if (broadErr.code === 'SEARCH_CANCELLED') {
            throw broadErr;
          }
          logger.warn('Broader Overpass retry failed; keeping initial results', {
            message: broadErr.message
          });
        }
      }
    } catch (overpassErr) {
      if (overpassErr.code === 'SEARCH_CANCELLED') {
        throw overpassErr;
      }

      logger.warn('All Overpass mirrors failed; falling back to Nominatim bounded POI search', {
        keyword,
        location: geocodedLocation?.displayName,
        reason: overpassErr.message
      });

      elements = await this.searchViaNominatimFallback({
        keyword,
        geocodedLocation,
        categoryMapping,
        maxLeads,
        signal
      });
    }

    const normalized = [];
    for (const el of elements) {
      if (signal?.aborted) {
        throw new AppError('Search cancelled by user', 499, 'SEARCH_CANCELLED');
      }
      const lead = this.normalizeOsmElement(el, {
        canonicalCategory: categoryMapping.canonicalCategory,
        geocodedLocation,
        keyword
      });
      if (lead) {
        normalized.push(lead);
      }
      if (normalized.length >= maxLeads) {
        break;
      }
    }

    return {
      leads: normalized,
      resolvedCategory: categoryMapping.canonicalCategory,
      totalRawElements: elements.length
    };
  }
}

