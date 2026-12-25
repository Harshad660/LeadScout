import Lead, { computeCompletenessScore } from '../../models/Lead.js';

const EARTH_RADIUS_METERS = 6371000;

export function distanceMeters(locA, locB) {
  if (
    !locA ||
    !locB ||
    locA.lat == null ||
    locA.lng == null ||
    locB.lat == null ||
    locB.lng == null
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(locB.lat - locA.lat);
  const dLng = toRad(locB.lng - locA.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(locA.lat)) *
      Math.cos(toRad(locB.lat)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
}

/**
 * Determine whether two cleaned leads represent the same physical business entity.
 * Prevents merging separate branches that happen to share a corporate website or phone number
 * by requiring name alignment AND location/address consistency when matching secondary fields.
 */
export function isSameBusinessEntity(a, b) {
  if (
    a.dataSource &&
    b.dataSource &&
    a.sourceBusinessId &&
    b.sourceBusinessId &&
    a.dataSource === b.dataSource &&
    a.sourceBusinessId === b.sourceBusinessId
  ) {
    return true;
  }

  const sameName = Boolean(a.normalizedName && b.normalizedName && a.normalizedName === b.normalizedName);
  if (!sameName) {
    return false;
  }

  const dist = distanceMeters(a.location, b.location);
  const closeCoords = dist !== null && dist <= 150;
  const sameAddress = Boolean(
    a.normalizedAddress &&
      b.normalizedAddress &&
      a.normalizedAddress === b.normalizedAddress
  );

  if (closeCoords || sameAddress) {
    return true;
  }

  // Same name + same city + same phone (when neither has conflicting distinct addresses)
  const sameCity = Boolean(
    a.city && b.city && a.city.toLowerCase() === b.city.toLowerCase()
  );
  const samePhone = Boolean(
    a.normalizedPhone && b.normalizedPhone && a.normalizedPhone === b.normalizedPhone
  );
  const conflictingAddress = Boolean(
    a.normalizedAddress &&
      b.normalizedAddress &&
      a.normalizedAddress !== b.normalizedAddress
  );
  const farApart = dist !== null && dist > 300;

  if (sameCity && samePhone && !conflictingAddress && !farApart) {
    return true;
  }

  return false;
}

export function mergeLeadData(existing, incoming) {
  const emailMap = new Map();
  for (const e of [...(existing.emails || []), ...(incoming.emails || [])]) {
    if (e?.address) {
      const addr = e.address.toLowerCase();
      if (!emailMap.has(addr)) {
        emailMap.set(addr, e);
      }
    }
  }
  const mergedEmails = Array.from(emailMap.values());

  const merged = {
    businessName: incoming.businessName || existing.businessName,
    normalizedName: incoming.normalizedName || existing.normalizedName,
    category: incoming.category || existing.category,
    fullAddress:
      incoming.fullAddress &&
      (!existing.fullAddress || incoming.fullAddress.length >= existing.fullAddress.length)
        ? incoming.fullAddress
        : existing.fullAddress,
    normalizedAddress:
      incoming.normalizedAddress || existing.normalizedAddress,
    city: incoming.city || existing.city,
    pincode: incoming.pincode || existing.pincode,
    phone: incoming.phone || existing.phone,
    normalizedPhone: incoming.normalizedPhone || existing.normalizedPhone,
    phoneSourceUrl: incoming.phoneSourceUrl || existing.phoneSourceUrl,
    website: incoming.website || existing.website,
    websiteDomain: incoming.websiteDomain || existing.websiteDomain,
    emails: mergedEmails,
    primaryEmail:
      incoming.primaryEmail || existing.primaryEmail || mergedEmails[0]?.address || null,
    socialLinks: {
      facebook: incoming.socialLinks?.facebook || existing.socialLinks?.facebook || null,
      instagram: incoming.socialLinks?.instagram || existing.socialLinks?.instagram || null,
      linkedin: incoming.socialLinks?.linkedin || existing.socialLinks?.linkedin || null,
      twitter: incoming.socialLinks?.twitter || existing.socialLinks?.twitter || null,
      sourceUrl: incoming.socialLinks?.sourceUrl || existing.socialLinks?.sourceUrl || null
    },
    rating: incoming.rating ?? existing.rating ?? null,
    reviewCount: incoming.reviewCount ?? existing.reviewCount ?? null,
    googleMapsUrl: incoming.googleMapsUrl || existing.googleMapsUrl || null,
    businessHours: incoming.businessHours || existing.businessHours || null,
    location: {
      lat: incoming.location?.lat ?? existing.location?.lat ?? null,
      lng: incoming.location?.lng ?? existing.location?.lng ?? null
    },
    enrichmentStatus:
      incoming.enrichmentStatus && incoming.enrichmentStatus !== 'not_applicable'
        ? incoming.enrichmentStatus
        : existing.enrichmentStatus,
    enrichmentNotes: incoming.enrichmentNotes || existing.enrichmentNotes,
    lastRefreshedAt: new Date()
  };

  merged.completenessScore = computeCompletenessScore(merged);
  return merged;
}

export function deduplicateBatch(cleanedLeads) {
  const unique = [];
  let duplicatesRemoved = 0;

  for (const candidate of cleanedLeads) {
    const matchIndex = unique.findIndex((item) => isSameBusinessEntity(item, candidate));
    if (matchIndex === -1) {
      unique.push(candidate);
    } else {
      duplicatesRemoved += 1;
      unique[matchIndex] = {
        ...unique[matchIndex],
        ...mergeLeadData(unique[matchIndex], candidate)
      };
    }
  }

  return { uniqueLeads: unique, duplicatesRemoved };
}

export async function upsertLeadsForUser(userId, searchJobId, uniqueLeads) {
  let saved = 0;
  let updated = 0;
  let duplicatesSkipped = 0;
  let failed = 0;
  const savedLeadDocs = [];

  for (const lead of uniqueLeads) {
    try {
      // 1. Check primary source key first
      let existing = await Lead.findOne({
        userId,
        dataSource: lead.dataSource,
        sourceBusinessId: lead.sourceBusinessId
      });

      // 2. Check secondary entity match (same normalizedName + city/phone/coords)
      if (!existing && lead.normalizedName) {
        const candidates = await Lead.find({
          userId,
          normalizedName: lead.normalizedName
        }).limit(10);
        existing = candidates.find((c) => isSameBusinessEntity(c, lead)) || null;
      }

      if (existing) {
        const merged = mergeLeadData(existing.toObject(), lead);
        const updatedDoc = await Lead.findOneAndUpdate(
          { _id: existing._id, userId },
          {
            $set: {
              ...merged,
              searchJobId: existing.searchJobId || searchJobId
            }
          },
          { new: true }
        );
        updated += 1;
        duplicatesSkipped += 1;
        if (updatedDoc) savedLeadDocs.push(updatedDoc);
      } else {
        // Atomic upsert guarded by unique index on (userId, dataSource, sourceBusinessId)
        const doc = await Lead.findOneAndUpdate(
          {
            userId,
            dataSource: lead.dataSource,
            sourceBusinessId: lead.sourceBusinessId
          },
          {
            $setOnInsert: {
              userId,
              searchJobId,
              collectedAt: new Date()
            },
            $set: {
              ...lead,
              lastRefreshedAt: new Date()
            }
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        saved += 1;
        if (doc) savedLeadDocs.push(doc);
      }
    } catch {
      failed += 1;
    }
  }

  return { saved, updated, duplicatesSkipped, failed, savedLeadDocs };
}

