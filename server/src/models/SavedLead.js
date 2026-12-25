import mongoose from 'mongoose';

const savedLeadSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: true
    },
    notes: {
      type: String,
      default: '',
      maxlength: 1000
    }
  },
  {
    timestamps: true
  }
);

savedLeadSchema.index({ userId: 1, leadId: 1 }, { unique: true });

const SavedLead = mongoose.model('SavedLead', savedLeadSchema);
export default SavedLead;

