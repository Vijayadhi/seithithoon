import { readFile, writeFile } from "node:fs/promises";
import crypto from "node:crypto";
let template = await readFile(".env.example", "utf8");
template = template
  .replace(
    /^JWT_SECRET=$/m,
    `JWT_SECRET=${crypto.randomBytes(32).toString("hex")}`,
  )
  .replace(
    /^DATA_ENCRYPTION_KEY=$/m,
    `DATA_ENCRYPTION_KEY=${crypto.randomBytes(32).toString("hex")}`,
  );
try {
  await writeFile(".env", template, { flag: "wx", mode: 0o600 });
  console.log(
    ".env created with unique local secrets. Configure MongoDB, SMTP, and your administrator before starting.",
  );
} catch (e) {
  if (e.code === "EEXIST") console.log(".env already exists; no changes made.");
  else throw e;
}
