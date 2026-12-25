import mongoose from 'mongoose';

const searchJobSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    keyword: {
      type: String,
      required: true,
      trim: true
    },
    resolvedCategories: {
      type: [String],
      default: []
    },
    location: {
      type: String,
      required: true,
      trim: true
    },
    areaOrPincode: {
      type: String,
      default: null,
      trim: true
    },
    geocodedLocation: {
      displayName: { type: String, default: null },
      lat: { type: Number, default: null },
      lon: { type: Number, default: null },
      boundingBox: { type: [Number], default: [] },
      osmType: { type: String, default: null },
      osmId: { type: String, default: null }
    },
    maxLeads: {
      type: Number,
      required: true,
      min: 1,
      max: 200,
      default: 50
    },
    enableEnrichment: {
      type: Boolean,
      default: true
    },
    provider: {
      type: String,
      default: 'openstreetmap'
    },
    status: {
      type: String,
      enum: [
        'queued',
        'searching',
        'collecting',
        'enriching',
        'cleaning',
        'deduplicating',
        'saving',
        'completed',
        'partial',
        'failed',
        'cancelled'
      ],
      default: 'queued',
      index: true
    },
    currentStage: {
      type: Number,
      min: 1,
      max: 7,
      default: 1
    },
    stageLabel: {
      type: String,
      default: 'Searching businesses'
    },
    progress: {
      totalFound: { type: Number, default: 0 },
      processed: { type: Number, default: 0 },
      enriched: { type: Number, default: 0 },
      enrichmentFailed: { type: Number, default: 0 },
      duplicatesRemoved: { type: Number, default: 0 },
      saved: { type: Number, default: 0 },
      updated: { type: Number, default: 0 },
      failed: { type: Number, default: 0 }
    },
    metrics: {
      coreCompleteCount: { type: Number, default: 0 }, // name + address + phone
      contactCompleteCount: { type: Number, default: 0 }, // email or website
      coreCompletePct: { type: Number, default: 0 },
      contactCompletePct: { type: Number, default: 0 },
      elapsedMs: { type: Number, default: 0 }
    },
    errorMessage: {
      type: String,
      default: null
    },
    cancelRequested: {
      type: Boolean,
      default: false
    },
    startedAt: {
      type: Date,
      default: Date.now
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

searchJobSchema.index({ userId: 1, createdAt: -1 });

const SearchJob = mongoose.model('SearchJob', searchJobSchema);
export default SearchJob;

