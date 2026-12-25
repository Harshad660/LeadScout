import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address']
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user'
    },
    preferences: {
      defaultMaxLeads: { type: Number, default: 50, min: 5, max: 200 },
      defaultEnableEnrichment: { type: Boolean, default: true },
      scheduledRefreshEnabled: { type: Boolean, default: false }
    }
  },
  {
    timestamps: true
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    preferences: this.preferences,
    createdAt: this.createdAt
  };
};

const User = mongoose.model('User', userSchema);
export default User;

