const CATEGORY_MAP = [
  {
    canonical: 'Dentist',
    keywords: ['dentist', 'dentists', 'dental', 'dental clinic', 'orthodontist', 'endodontist'],
    osmTags: [
      { key: 'amenity', value: 'dentist' },
      { key: 'healthcare', value: 'dentist' }
    ]
  },
  {
    canonical: 'Doctor / Clinic',
    keywords: ['doctor', 'doctors', 'clinic', 'clinics', 'physician', 'medical', 'hospital', 'hospitals'],
    osmTags: [
      { key: 'amenity', value: 'doctors' },
      { key: 'amenity', value: 'clinic' },
      { key: 'amenity', value: 'hospital' },
      { key: 'healthcare', value: 'doctor' },
      { key: 'healthcare', value: 'clinic' }
    ]
  },
  {
    canonical: 'Chartered Accountant',
    keywords: [
      'accountant',
      'accountants',
      'chartered accountant',
      'chartered accountants',
      'ca',
      'tax consultant',
      'accounting',
      'auditor'
    ],
    osmTags: [
      { key: 'office', value: 'accountant' },
      { key: 'office', value: 'tax_advisor' },
      { key: 'office', value: 'financial' }
    ]
  },
  {
    canonical: 'Software / IT Company',
    keywords: [
      'software',
      'software company',
      'software companies',
      'it company',
      'it companies',
      'tech company',
      'technology',
      'web development',
      'app development',
      'saas'
    ],
    osmTags: [
      { key: 'office', value: 'it' },
      { key: 'office', value: 'software' },
      { key: 'office', value: 'telecommunication' },
      { key: 'office', value: 'research' }
    ]
  },
  {
    canonical: 'Manufacturer',
    keywords: [
      'manufacturer',
      'manufacturers',
      'manufacturing',
      'factory',
      'factories',
      'industrial',
      'plant',
      'textile',
      'engineering works'
    ],
    osmTags: [
      { key: 'man_made', value: 'works' },
      { key: 'industrial', value: '*' },
      { key: 'craft', value: '*' },
      { key: 'landuse', value: 'industrial' }
    ]
  },
  {
    canonical: 'Real Estate Agency',
    keywords: [
      'real estate',
      'real estate agent',
      'real estate agents',
      'real estate agency',
      'property',
      'property dealer',
      'realtor',
      'broker'
    ],
    osmTags: [
      { key: 'office', value: 'estate_agent' },
      { key: 'office', value: 'property_management' }
    ]
  },
  {
    canonical: 'Restaurant / Cafe',
    keywords: ['restaurant', 'restaurants', 'cafe', 'cafes', 'food', 'dining', 'bakery', 'bakeries'],
    osmTags: [
      { key: 'amenity', value: 'restaurant' },
      { key: 'amenity', value: 'cafe' },
      { key: 'shop', value: 'bakery' }
    ]
  },
  {
    canonical: 'Hotel / Lodging',
    keywords: ['hotel', 'hotels', 'resort', 'resorts', 'lodging', 'guest house', 'hostel'],
    osmTags: [
      { key: 'tourism', value: 'hotel' },
      { key: 'tourism', value: 'guest_house' },
      { key: 'tourism', value: 'hostel' }
    ]
  },
  {
    canonical: 'Law Firm / Lawyer',
    keywords: ['lawyer', 'lawyers', 'advocate', 'law firm', 'legal', 'attorney'],
    osmTags: [
      { key: 'office', value: 'lawyer' },
      { key: 'office', value: 'notary' }
    ]
  },
  {
    canonical: 'Pharmacy',
    keywords: ['pharmacy', 'pharmacies', 'chemist', 'medical store', 'drugstore'],
    osmTags: [
      { key: 'amenity', value: 'pharmacy' },
      { key: 'healthcare', value: 'pharmacy' }
    ]
  },
  {
    canonical: 'Architecture / Construction',
    keywords: ['architect', 'architects', 'architecture', 'construction', 'builder', 'builders', 'interior designer'],
    osmTags: [
      { key: 'office', value: 'architect' },
      { key: 'office', value: 'construction_company' },
      { key: 'office', value: 'engineer' }
    ]
  },
  {
    canonical: 'Education / Training',
    keywords: ['school', 'schools', 'college', 'coaching', 'training', 'academy', 'institute'],
    osmTags: [
      { key: 'amenity', value: 'school' },
      { key: 'amenity', value: 'college' },
      { key: 'amenity', value: 'training' }
    ]
  },
  {
    canonical: 'Fitness / Gym',
    keywords: ['gym', 'gyms', 'fitness', 'yoga', 'fitness center'],
    osmTags: [
      { key: 'leisure', value: 'fitness_centre' },
      { key: 'leisure', value: 'sports_centre' }
    ]
  },
  {
    canonical: 'Consulting / Business Services',
    keywords: ['consultant', 'consultants', 'consulting', 'agency', 'marketing', 'advertising', 'insurance'],
    osmTags: [
      { key: 'office', value: 'consulting' },
      { key: 'office', value: 'advertising_agency' },
      { key: 'office', value: 'insurance' },
      { key: 'office', value: 'company' }
    ]
  },
  {
    canonical: 'Salon / Spa',
    keywords: ['salon', 'salons', 'beauty', 'parlour', 'spa', 'hairdresser'],
    osmTags: [
      { key: 'shop', value: 'beauty' },
      { key: 'shop', value: 'hairdresser' }
    ]
  },
  {
    canonical: 'Automobile / Garage',
    keywords: ['garage', 'car repair', 'auto repair', 'car dealer', 'service center', 'mechanic'],
    osmTags: [
      { key: 'shop', value: 'car_repair' },
      { key: 'shop', value: 'car' },
      { key: 'craft', value: 'car_repair' }
    ]
  }
];

function sanitizeOverpassRegex(input) {
  return String(input || '')
    .trim()
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

function singularizeToken(word) {
  if (word.endsWith('ies') && word.length > 4) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  return word;
}

export function mapKeywordToCategories(keyword) {
  const normalized = String(keyword || '').trim().toLowerCase();
  const singular = normalized
    .split(/\s+/)
    .map(singularizeToken)
    .join(' ');

  const exactMatch = CATEGORY_MAP.find((entry) =>
    entry.keywords.some((k) => k === normalized || k === singular)
  );

  if (exactMatch) {
    return {
      canonicalCategory: exactMatch.canonical,
      osmTags: exactMatch.osmTags,
      namePattern: sanitizeOverpassRegex(singular.split(/\s+/)[0] || normalized),
      matchedFromDictionary: true
    };
  }

  const partialMatches = CATEGORY_MAP.filter((entry) =>
    entry.keywords.some(
      (k) =>
        normalized.includes(k) ||
        k.includes(normalized) ||
        singular.includes(k) ||
        k.includes(singular)
    )
  );

  if (partialMatches.length > 0) {
    const dedupedTags = [];
    const seen = new Set();
    for (const match of partialMatches) {
      for (const tag of match.osmTags) {
        const sig = `${tag.key}=${tag.value}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          dedupedTags.push(tag);
        }
      }
    }
    return {
      canonicalCategory: partialMatches[0].canonical,
      osmTags: dedupedTags,
      namePattern: sanitizeOverpassRegex(singular.split(/\s+/)[0] || normalized),
      matchedFromDictionary: true
    };
  }

  const firstToken = sanitizeOverpassRegex(singular.split(/\s+/)[0] || singular);
  const titleCased = sanitizeOverpassRegex(keyword || 'Business')
    .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Business';

  return {
    canonicalCategory: titleCased,
    osmTags: [],
    namePattern: firstToken,
    matchedFromDictionary: false
  };
}

export function getSupportedCategories() {
  return CATEGORY_MAP.map((item) => ({
    category: item.canonical,
    examples: item.keywords.slice(0, 3)
  }));
}
