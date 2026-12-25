import { Parser } from 'json2csv';
import { sanitizeSpreadsheetCell } from './formulaSanitizer.js';

export const COLUMN_DEFINITIONS = {
  businessName: { label: 'Business Name', get: (l) => l.businessName },
  category: { label: 'Industry / Category', get: (l) => l.category },
  fullAddress: { label: 'Full Address', get: (l) => l.fullAddress || 'Not Available' },
  city: { label: 'City', get: (l) => l.city || 'Not Available' },
  pincode: { label: 'Pincode', get: (l) => l.pincode || 'Not Available' },
  phone: { label: 'Phone Number', get: (l) => l.phone || 'Not Available' },
  primaryEmail: { label: 'Primary Email', get: (l) => l.primaryEmail || 'Not Available' },
  allEmails: {
    label: 'All Public Emails',
    get: (l) =>
      Array.isArray(l.emails) && l.emails.length > 0
        ? l.emails.map((e) => e.address).join('; ')
        : 'Not Available'
  },
  website: { label: 'Website URL', get: (l) => l.website || 'Not Available' },
  facebook: { label: 'Facebook URL', get: (l) => l.socialLinks?.facebook || 'Not Available' },
  instagram: { label: 'Instagram URL', get: (l) => l.socialLinks?.instagram || 'Not Available' },
  linkedin: { label: 'LinkedIn URL', get: (l) => l.socialLinks?.linkedin || 'Not Available' },
  twitter: { label: 'Twitter / X URL', get: (l) => l.socialLinks?.twitter || 'Not Available' },
  rating: { label: 'Rating', get: (l) => (l.rating != null ? l.rating : 'Not Available') },
  reviewCount: {
    label: 'Review Count',
    get: (l) => (l.reviewCount != null ? l.reviewCount : 'Not Available')
  },
  googleMapsUrl: {
    label: 'Google Maps Link',
    get: (l) => l.googleMapsUrl || 'Not Available'
  },
  businessHours: { label: 'Business Hours', get: (l) => l.businessHours || 'Not Available' },
  latitude: { label: 'Latitude', get: (l) => l.location?.lat ?? 'Not Available' },
  longitude: { label: 'Longitude', get: (l) => l.location?.lng ?? 'Not Available' },
  dataSource: { label: 'Data Source', get: (l) => l.dataSource },
  sourceBusinessId: { label: 'Source Business ID', get: (l) => l.sourceBusinessId },
  sourceUrl: { label: 'Source URL', get: (l) => l.sourceUrl || 'Not Available' },
  completenessScore: {
    label: 'Completeness (%)',
    get: (l) => `${l.completenessScore ?? 0}%`
  },
  collectedAt: {
    label: 'Date Collected',
    get: (l) => (l.collectedAt ? new Date(l.collectedAt).toISOString() : '')
  },
  updatedAt: {
    label: 'Last Updated',
    get: (l) => (l.updatedAt ? new Date(l.updatedAt).toISOString() : '')
  }
};

export function mapLeadToExportRow(lead, columns) {
  const row = {};
  for (const colKey of columns) {
    const def = COLUMN_DEFINITIONS[colKey];
    if (!def) continue;
    const rawVal = def.get(lead);
    row[def.label] =
      typeof rawVal === 'number' ? rawVal : sanitizeSpreadsheetCell(rawVal);
  }
  return row;
}

export function generateCsvBuffer(leads, columns) {
  const fields = columns
    .filter((c) => COLUMN_DEFINITIONS[c])
    .map((c) => ({
      label: COLUMN_DEFINITIONS[c].label,
      value: COLUMN_DEFINITIONS[c].label
    }));

  const rows = leads.map((lead) => mapLeadToExportRow(lead, columns));
  const parser = new Parser({ fields });
  const csv = rows.length > 0 ? parser.parse(rows) : fields.map((f) => `"${f.label}"`).join(',');
  return Buffer.from(`\uFEFF${csv}`, 'utf8');
}

