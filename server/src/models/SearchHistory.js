import mongoose from 'mongoose';

const searchHistorySchema = new mongoose.Schema(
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
      required: true,
      index: true
    },
    keyword: { type: String, required: true },
    location: { type: String, required: true },
    areaOrPincode: { type: String, default: null },
    provider: { type: String, default: 'openstreetmap' },
    resultsCount: { type: Number, default: 0 },
    duplicatesSkipped: { type: Number, default: 0 },
    enrichedCount: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['completed', 'partial', 'failed', 'cancelled'],
      required: true
    }
  },
  {
    timestamps: true
  }
);

searchHistorySchema.index({ userId: 1, createdAt: -1 });

const SearchHistory = mongoose.model('SearchHistory', searchHistorySchema);
export default SearchHistory;

