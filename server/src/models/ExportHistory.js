import mongoose from 'mongoose';

const exportHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    format: {
      type: String,
      enum: ['csv', 'xlsx'],
      required: true
    },
    scope: {
      type: String,
      enum: ['all', 'selected', 'filtered', 'search_job'],
      required: true
    },
    recordCount: {
      type: Number,
      required: true,
      min: 0
    },
    columns: {
      type: [String],
      default: []
    },
    fileName: {
      type: String,
      required: true
    },
    filtersSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

exportHistorySchema.index({ userId: 1, createdAt: -1 });

const ExportHistory = mongoose.model('ExportHistory', exportHistorySchema);
export default ExportHistory;

