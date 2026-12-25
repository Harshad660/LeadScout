import mongoose from 'mongoose';

const emailRecordSchema = new mongoose.Schema(
  {
    address: { type: String, required: true, lowercase: true, trim: true },
    sourceUrl: { type: String, default: null },
    extractedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const leadSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    searchJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SearchJob',
      default: null,
      index: true
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    normalizedName: {
      type: String,
      default: '',
      index: true
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    fullAddress: {
      type: String,
      default: null,
      trim: true
    },
    normalizedAddress: {
      type: String,
      default: null
    },
    city: {
      type: String,
      default: null,
      trim: true,
      index: true
    },
    pincode: {
      type: String,
      default: null,
      trim: true
    },
    phone: {
      type: String,
      default: null,
      trim: true
    },
    normalizedPhone: {
      type: String,
      default: null,
      index: true
    },
    phoneSourceUrl: {
      type: String,
      default: null
    },
    website: {
      type: String,
      default: null,
      trim: true
    },
    websiteDomain: {
      type: String,
      default: null,
      index: true
    },
    emails: {
      type: [emailRecordSchema],
      default: []
    },
    primaryEmail: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
      index: true
    },
    socialLinks: {
      facebook: { type: String, default: null },
      instagram: { type: String, default: null },
      linkedin: { type: String, default: null },
      twitter: { type: String, default: null },
      sourceUrl: { type: String, default: null }
    },
    rating: {
      type: Number,
      default: null,
      min: 0,
      max: 5
    },
    reviewCount: {
      type: Number,
      default: null,
      min: 0
    },
    googleMapsUrl: {
      type: String,
      default: null
    },
    businessHours: {
      type: String,
      default: null
    },
    location: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null }
    },
    dataSource: {
      type: String,
      required: true,
      enum: ['openstreetmap', 'google_places'],
      default: 'openstreetmap'
    },
    sourceBusinessId: {
      type: String,
      required: true
    },
    sourceUrl: {
      type: String,
      default: null
    },
    enrichmentStatus: {
      type: String,
      enum: ['pending', 'completed', 'partial', 'skipped', 'failed', 'not_applicable'],
      default: 'not_applicable'
    },
    enrichmentNotes: {
      type: String,
      default: null
    },
    completenessScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    collectedAt: {
      type: Date,
      default: Date.now
    },
    lastRefreshedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Primary deduplication index: user + source provider + source-specific ID
leadSchema.index(
  { userId: 1, dataSource: 1, sourceBusinessId: 1 },
  { unique: true }
);
leadSchema.index({ userId: 1, city: 1, category: 1 });
leadSchema.index({ userId: 1, websiteDomain: 1, normalizedName: 1 });
leadSchema.index({ userId: 1, createdAt: -1 });
leadSchema.index({ userId: 1, primaryEmail: 1 });

export function computeCompletenessScore(lead) {
  const checks = [
    Boolean(lead.businessName),
    Boolean(lead.category),
    Boolean(lead.fullAddress),
    Boolean(lead.city),
    Boolean(lead.phone),
    Boolean(lead.website),
    Boolean(lead.primaryEmail || (lead.emails && lead.emails.length > 0)),
    Boolean(
      lead.socialLinks &&
        (lead.socialLinks.facebook ||
          lead.socialLinks.instagram ||
          lead.socialLinks.linkedin ||
          lead.socialLinks.twitter)
    ),
    Boolean(lead.businessHours),
    Boolean(lead.location && lead.location.lat != null && lead.location.lng != null)
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

leadSchema.pre('save', function updateDerivedFields(next) {
  if (!this.primaryEmail && Array.isArray(this.emails) && this.emails.length > 0) {
    this.primaryEmail = this.emails[0].address;
  }
  this.completenessScore = computeCompletenessScore(this);
  next();
});

const Lead = mongoose.model('Lead', leadSchema);
export default Lead;

