import mongoose, { model, Schema } from "mongoose";

export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface UserShape {
  name: string;
  email: string;
  passwordHash?: string;
  googleId?: string;
  role: UserRole;
  emailVerified: boolean;
  isDisabled: boolean;
}

const userSchema = new Schema<UserShape>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
    },
    passwordHash: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true, select: false },
    role: { type: String, enum: USER_ROLES, default: "user" },
    emailVerified: { type: Boolean, default: false },
    isDisabled: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, revokedAt: 1 });

const passwordResetSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const UserModel = model<UserShape>("User", userSchema);
const SessionModel = model("Session", sessionSchema);
const PasswordResetModel = model("PasswordReset", passwordResetSchema);

export const User = (mongoose.models.User as unknown as typeof UserModel) ?? UserModel;
export const Session = (mongoose.models.Session as unknown as typeof SessionModel) ?? SessionModel;
export const PasswordReset =
  (mongoose.models.PasswordReset as unknown as typeof PasswordResetModel) ?? PasswordResetModel;
