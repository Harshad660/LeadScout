export function formatDateTime(value) {
  if (!value) return 'Not Available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not Available';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

export function formatShortDate(value) {
  if (!value) return 'Not Available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not Available';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

export function formatDuration(ms) {
  if (ms == null || ms < 0) return '0s';
  if (ms < 1000) return `${ms}ms`;
  const totalSeconds = Math.round(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function formatSourceLabel(dataSource) {
  if (dataSource === 'openstreetmap') return 'OpenStreetMap';
  if (dataSource === 'google_places') return 'Google Places';
  return dataSource || 'Unknown';
}

export function getCompletenessTone(score) {
  if (score >= 70) return 'success';
  if (score >= 40) return 'warning';
  return 'neutral';
}

export const EXPORT_COLUMN_OPTIONS = [
  { key: 'businessName', label: 'Business Name', defaultSelected: true },
  { key: 'category', label: 'Industry / Category', defaultSelected: true },
  { key: 'fullAddress', label: 'Full Address', defaultSelected: true },
  { key: 'city', label: 'City', defaultSelected: true },
  { key: 'pincode', label: 'Pincode', defaultSelected: true },
  { key: 'phone', label: 'Phone Number', defaultSelected: true },
  { key: 'primaryEmail', label: 'Primary Email', defaultSelected: true },
  { key: 'allEmails', label: 'All Public Emails', defaultSelected: false },
  { key: 'website', label: 'Website URL', defaultSelected: true },
  { key: 'facebook', label: 'Facebook URL', defaultSelected: false },
  { key: 'instagram', label: 'Instagram URL', defaultSelected: false },
  { key: 'linkedin', label: 'LinkedIn URL', defaultSelected: false },
  { key: 'twitter', label: 'Twitter / X URL', defaultSelected: false },
  { key: 'rating', label: 'Rating', defaultSelected: false },
  { key: 'reviewCount', label: 'Review Count', defaultSelected: false },
  { key: 'googleMapsUrl', label: 'Google Maps Link', defaultSelected: false },
  { key: 'businessHours', label: 'Business Hours', defaultSelected: false },
  { key: 'latitude', label: 'Latitude', defaultSelected: false },
  { key: 'longitude', label: 'Longitude', defaultSelected: false },
  { key: 'dataSource', label: 'Data Source', defaultSelected: true },
  { key: 'sourceBusinessId', label: 'Source Business ID', defaultSelected: false },
  { key: 'sourceUrl', label: 'Source URL', defaultSelected: false },
  { key: 'completenessScore', label: 'Completeness (%)', defaultSelected: true },
  { key: 'collectedAt', label: 'Date Collected', defaultSelected: true },
  { key: 'updatedAt', label: 'Last Updated', defaultSelected: false }
];

