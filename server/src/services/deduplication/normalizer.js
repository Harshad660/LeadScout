import { extractDomain, normalizeWebsiteUrl } from '../enrichment/urlValidator.js';
import { computeCompletenessScore } from '../../models/Lead.js';

export function normalizeBusinessName(name) {
  if (!name || typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(pvt|private|ltd|limited|llp|inc|llc|co|corp|corporation)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePhoneNumber(phone) {
  if (!phone || typeof phone !== 'string') return null;
  // Take first phone if semicolon/comma separated
  const first = phone.split(/[;/,]/)[0].trim();
  const digits = first.replace(/\D/g, '');
  if (digits.length < 7) return null;

  // Strip leading country code 91 or leading 0 for 10+ digit Indian/local comparison
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function normalizeAddress(address) {
  if (!address || typeof address !== 'string') return null;
  const cleaned = address
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || null;
}

export function cleanLeadRecord(raw) {
  const website = normalizeWebsiteUrl(raw.website);
  const websiteDomain = extractDomain(website);
  const emails = Array.isArray(raw.emails)
    ? raw.emails
        .filter((e) => e && e.address)
        .map((e) => ({
          address: String(e.address).trim().toLowerCase(),
          sourceUrl: e.sourceUrl || null,
          extractedAt: e.extractedAt || new Date()
        }))
    : [];

  const dedupedEmails = Array.from(
    new Map(emails.map((e) => [e.address, e])).values()
  );

  const primaryEmail =
    (raw.primaryEmail && String(raw.primaryEmail).trim().toLowerCase()) ||
    dedupedEmails[0]?.address ||
    null;

  const cleaned = {
    ...raw,
    businessName: String(raw.businessName || '').trim(),
    normalizedName: normalizeBusinessName(raw.businessName),
    category: String(raw.category || 'Business').trim(),
    fullAddress: raw.fullAddress ? String(raw.fullAddress).trim() : null,
    normalizedAddress: normalizeAddress(raw.fullAddress),
    city: raw.city ? String(raw.city).trim() : null,
    pincode: raw.pincode ? String(raw.pincode).trim() : null,
    phone: raw.phone ? String(raw.phone).split(/[;/]/)[0].trim() : null,
    normalizedPhone: normalizePhoneNumber(raw.phone),
    website,
    websiteDomain,
    emails: dedupedEmails,
    primaryEmail,
    socialLinks: {
      facebook: raw.socialLinks?.facebook || null,
      instagram: raw.socialLinks?.instagram || null,
      linkedin: raw.socialLinks?.linkedin || null,
      twitter: raw.socialLinks?.twitter || null,
      sourceUrl: raw.socialLinks?.sourceUrl || null
    }
  };

  cleaned.completenessScore = computeCompletenessScore(cleaned);
  return cleaned;
}

