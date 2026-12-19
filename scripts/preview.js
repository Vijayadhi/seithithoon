// Isolated, ephemeral local preview. Never use for production or real documents.
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import crypto from "node:crypto";
import { writeFile, mkdir } from "node:fs/promises";
import sharp from "sharp";
import { createApp } from "../server/app.js";
import { loadConfig } from "../server/config.js";
import { User, Settings } from "../server/models.js";
import { passwordHash, encrypt } from "../server/security.js";
import { passwordSchema, validAadhaar } from "../server/validation.js";
import { saveAsset } from "../server/storage.js";
import { z } from "zod";
const mongo = await MongoMemoryReplSet.create({
  replSet: { count: 1 },
  binary: { version: "8.3.16" },
});
const port = Number(process.env.PREVIEW_PORT || 4173);
const config = loadConfig({
  NODE_ENV: "test",
  APP_ORIGIN: `http://127.0.0.1:${port}`,
  MONGODB_URI: mongo.getUri(),
  JWT_SECRET: crypto.randomBytes(32).toString("hex"),
  DATA_ENCRYPTION_KEY: crypto.randomBytes(32).toString("hex"),
});
await mongoose.connect(config.mongoUri);
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
const previewEmail = z
  .string()
  .email()
  .parse(process.env.ADMIN_EMAIL || "admin@preview.test")
  .toLowerCase();
const previewPassword = passwordSchema.parse(
  process.env.ADMIN_PASSWORD || crypto.randomBytes(16).toString("base64url"),
);
await User.create({
  name: process.env.ADMIN_NAME || "Preview Administrator",
  email: previewEmail,
  passwordHash: await passwordHash(previewPassword),
  role: "admin",
  status: "active",
});
const memberEmail = z
  .string()
  .email()
  .parse(process.env.DEMO_MEMBER_EMAIL || "member@preview.test")
  .toLowerCase();
const memberPassword = passwordSchema.parse(
  process.env.DEMO_MEMBER_PASSWORD || "PreviewMember@2026Demo!",
);
const memberName = process.env.DEMO_MEMBER_NAME || "Preview Demo Member";
const verificationId = crypto
  .createHash("sha256")
  .update(`preview-member:${memberEmail}`)
  .digest("hex");
const demoMember = await User.create({
  name: memberName,
  email: memberEmail,
  phone: "9876543210",
  alternateMobile: "9123456789",
  bloodGroup: "O+",
  address: "25 Demo Press Road",
  city: "Cuddalore",
  state: "Tamil Nadu",
  pincode: "607302",
  desiredRole: "Reporter",
  designation: "Demo Reporter",
  role: "member",
  status: "active",
  memberId: "TNST/DEMO",
  passwordHash: await passwordHash(memberPassword),
  mustChangePassword: false,
  showInHero: true,
  consentAt: new Date(),
  verificationId,
  documentsSubmittedAt: new Date(),
});
const portrait = await sharp({
  create: {
    width: 600,
    height: 800,
    channels: 3,
    background: "#eeeeef",
  },
})
  .composite([
    {
      input: Buffer.from(
        `<svg width="600" height="800" xmlns="http://www.w3.org/2000/svg"><circle cx="300" cy="300" r="150" fill="#b70d21"/><text x="300" y="330" text-anchor="middle" font-family="Arial" font-weight="700" font-size="105" fill="white">ST</text><text x="300" y="570" text-anchor="middle" font-family="Arial" font-weight="700" font-size="35" fill="#27272c">DEMO MEMBER</text><text x="300" y="625" text-anchor="middle" font-family="Arial" font-size="25" fill="#666971">SYNTHETIC PROFILE</text></svg>`,
      ),
    },
  ])
  .webp({ quality: 88 })
  .toBuffer();
const syntheticIdentity = await sharp({
  create: {
    width: 900,
    height: 540,
    channels: 3,
    background: "#f3f3f4",
  },
})
  .composite([
    {
      input: Buffer.from(
        `<svg width="900" height="540" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="30" width="840" height="480" rx="25" fill="white" stroke="#b70d21" stroke-width="8"/><text x="450" y="210" text-anchor="middle" font-family="Arial" font-weight="700" font-size="54" fill="#b70d21">SYNTHETIC DEMO</text><text x="450" y="290" text-anchor="middle" font-family="Arial" font-weight="700" font-size="44" fill="#27272c">NOT AN IDENTITY DOCUMENT</text><text x="450" y="370" text-anchor="middle" font-family="Arial" font-size="28" fill="#666971">For local product demonstration only</text></svg>`,
      ),
    },
  ])
  .png()
  .toBuffer();
demoMember.photoFile = await saveAsset(
  {
    buffer: portrait,
    mime: "image/webp",
    originalName: "synthetic-demo-portrait.webp",
  },
  "photo",
  demoMember._id,
  config,
);
demoMember.aadhaarFile = await saveAsset(
  {
    buffer: syntheticIdentity,
    mime: "image/png",
    originalName: "synthetic-demo-document.png",
  },
  "aadhaar",
  demoMember._id,
  config,
);
const demoAadhaarNumber = Array.from(
  { length: 10 },
  (_, index) => `23456789012${index}`,
).find(validAadhaar);
demoMember.aadhaarEncrypted = encrypt(
  demoAadhaarNumber,
  config.encryptionKey,
).toString("base64");
await demoMember.save();
await Settings.create({
  _id: "site",
  roles: ["Reporter", "Photojournalist"],
});
await mkdir(".work", { recursive: true });
await writeFile(
  ".work/preview.json",
  JSON.stringify({
    origin: config.origin,
    email: previewEmail,
    password: previewPassword,
    memberEmail,
    memberPassword,
    memberId: demoMember.memberId,
  }),
);
const server = createApp(config).listen(port, "127.0.0.1", () =>
  console.log(
    `Isolated preview: ${config.origin}\nDemo credentials loaded from .env and saved to .work/preview.json. Data resets when stopped. Email is queued but not delivered.`,
  ),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(async () => {
      await mongoose.disconnect();
      await mongo.stop();
      process.exit(0);
    }),
  );
