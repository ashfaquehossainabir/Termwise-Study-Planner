import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    theme: { type: String, enum: ['system', 'light', 'dark'], default: 'system' },
    weekStartsOn: { type: Number, default: 1 },
    weeklyGoalMinutes: { type: Number, default: 600 },
    dayStart: { type: Number, default: 8 * 60 },
    dayEnd: { type: Number, default: 21 * 60 },
    dailyMaxMinutes: { type: Number, default: 240 },
    studyDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    focusMinutes: { type: Number, default: 25 },
    shortBreakMinutes: { type: Number, default: 5 },
    longBreakMinutes: { type: Number, default: 15 },
    sound: { type: Boolean, default: true },
    reminders: { type: Boolean, default: true },
    reminderMinutes: { type: Number, default: 10 },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    avatar: { type: String, default: '' }, // A small image as a data URL.
    passwordHash: { type: String, required: true, select: false },
    tokenVersion: { type: Number, default: 0 },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    settings: { type: settingsSchema, default: () => ({}) },
  },
  { timestamps: true },
);

userSchema.methods.toPublic = function toPublic() {
  return { id: this.id, name: this.name, email: this.email, avatar: this.avatar, settings: this.settings, createdAt: this.createdAt };
};

export const User = mongoose.model('User', userSchema);
