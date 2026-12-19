import mongoose from "mongoose";
const { Schema, model } = mongoose;
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: String,
    alternateMobile: String,
    bloodGroup: String,
    address: String,
    city: String,
    state: String,
    pincode: String,
    desiredRole: String,
    designation: String,
    role: { type: String, enum: ["member", "admin"], default: "member" },
    status: {
      type: String,
      enum: ["pending", "approved", "active", "inactive", "rejected"],
      default: "pending",
      index: true,
    },
    memberId: { type: String, unique: true, sparse: true },
    passwordHash: { type: String, select: false },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    showInHero: { type: Boolean, default: false },
    consentAt: Date,
    aadhaarEncrypted: { type: String, select: false },
    aadhaarFile: Schema.Types.ObjectId,
    photoFile: Schema.Types.ObjectId,
    verificationId: { type: String, unique: true, sparse: true },
    documentsSubmittedAt: Date,
  },
  { timestamps: true, optimisticConcurrency: true },
);
userSchema.index({ createdAt: -1 });
export const User = model("User", userSchema);
export const Session = model(
  "Session",
  new Schema({
    _id: String,
    userId: { type: Schema.Types.ObjectId, index: true },
    lastActivity: Date,
    expiresAt: { type: Date, expires: 0 },
    csrfHash: String,
    version: Number,
  }),
);
export const ActionToken = model(
  "ActionToken",
  new Schema({
    hash: { type: String, unique: true },
    userId: Schema.Types.ObjectId,
    purpose: String,
    version: Number,
    expiresAt: { type: Date, expires: 0 },
  }),
);
export const Counter = model(
  "Counter",
  new Schema({ _id: String, sequence: Number }),
);
export const Asset = model(
  "Asset",
  new Schema({
    kind: String,
    owner: Schema.Types.ObjectId,
    mime: String,
    encrypted: Boolean,
    originalName: String,
    createdAt: { type: Date, default: Date.now },
  }),
);
export const News = model(
  "News",
  new Schema(
    {
      title: String,
      excerpt: String,
      category: String,
      cover: Schema.Types.ObjectId,
      document: Schema.Types.ObjectId,
      format: String,
      html: String,
      published: { type: Boolean, default: false, index: true },
      publishedAt: Date,
    },
    { timestamps: true },
  ),
);
export const Subscription = model(
  "Subscription",
  new Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      type: {
        type: String,
        enum: ["unassigned", "monthly", "yearly"],
        default: "unassigned",
        index: true,
      },
    },
    { timestamps: true },
  ),
);
Subscription.schema.index({ createdAt: -1 });
export const Settings = model(
  "Settings",
  new Schema({
    _id: { type: String, default: "site" },
    name: { type: String, default: "Seithi Thoon" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    chiefEditor: { type: String, default: "" },
    registrationNumber: { type: String, default: "TNTAM/26/A4282" },
    officeLocation: {
      type: String,
      default:
        "No.25, Anandha Vinayagar Koil Street, SKS Nagar, Kurinjipadi, Cuddalore, Tamil Nadu – 607302",
    },
    roles: { type: [String], default: [] },
    logo: Schema.Types.ObjectId,
    governmentQr: Schema.Types.ObjectId,
    governmentVerificationUrl: {
      type: String,
      default:
        "https://prgi.gov.in/registration-title-details-data/5b562aa0-6226-4022-b453-361f17c909e0",
    },
    social: {
      whatsapp: String,
      facebook: String,
      instagram: String,
      youtube: String,
      threads: String,
    },
  }),
);
export const MailJob = model(
  "MailJob",
  new Schema(
    {
      encryptedPayload: { type: String, select: false },
      status: { type: String, default: "queued", index: true },
      attempts: { type: Number, default: 0 },
      nextAttempt: { type: Date, default: Date.now },
      lockedAt: Date,
      sentAt: Date,
      lastError: String,
      kind: String,
      userId: Schema.Types.ObjectId,
      expiresAt: { type: Date, expires: 0 },
    },
    { timestamps: true },
  ),
);
export const Audit = model(
  "Audit",
  new Schema({
    actor: Schema.Types.ObjectId,
    action: String,
    target: String,
    createdAt: { type: Date, default: Date.now, expires: 15552000 },
  }),
);
