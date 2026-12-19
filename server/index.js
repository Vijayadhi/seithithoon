import mongoose from "mongoose";
import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { Settings } from "./models.js";
import { startMailWorker } from "./mail.js";
const config = loadConfig();
await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
await Settings.updateOne(
  { _id: "site" },
  { $setOnInsert: { name: "Seithi Thoon" } },
  { upsert: true },
);
const stopMail = config.mailEnabled ? startMailWorker(config) : undefined;
const server = createApp(config).listen(config.port, () =>
  console.log(`Seithi Thoon API ready on port ${config.port}`),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    stopMail?.();
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  });
