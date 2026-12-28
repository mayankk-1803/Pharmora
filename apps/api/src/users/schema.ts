import { Schema } from "mongoose";
export const user = new Schema(
  {
    fullName: { type: String, required: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },
    phoneNumber: String,
    passwordHash: { type: String, required: true, select: false },
    platformRole: {
      type: String,
      enum: ["USER", "SUPER_ADMIN"],
      default: "USER",
    },
    emailVerifiedAt: Date,
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" },
    onboardingStatus: {
      type: String,
      enum: ["PENDING", "COMPLETED"],
      default: "PENDING",
    },
    lastLoginAt: Date,
    passwordChangedAt: Date,
  },
  { timestamps: true },
);
