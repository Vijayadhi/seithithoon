import mongoose from "mongoose";
import { loadConfig } from "./config.js";
import { User, Settings } from "./models.js";
import { passwordHash } from "./security.js";
import { passwordSchema } from "./validation.js";
import { z } from "zod";
const config = loadConfig();
const email = z.string().email().parse(process.env.ADMIN_EMAIL).toLowerCase();
const password = passwordSchema.parse(process.env.ADMIN_PASSWORD);
await mongoose.connect(config.mongoUri);
try {
  if (await User.exists({ role: "admin" })) {
    console.log("Administrator already exists; bootstrap made no changes.");
  } else {
    await User.create({
      name: process.env.ADMIN_NAME || "Administrator",
      email,
      passwordHash: await passwordHash(password),
      role: "admin",
      status: "active",
    });
    console.log("Administrator created.");
  }
  await Settings.updateOne(
    { _id: "site" },
    { $setOnInsert: { name: "Seithi Thoon" } },
    { upsert: true },
  );
} finally {
  await mongoose.disconnect();
}
