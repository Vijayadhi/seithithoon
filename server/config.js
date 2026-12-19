import "dotenv/config";
export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === "production";
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 64)
    throw new Error("JWT_SECRET must contain at least 64 characters.");
  if (!/^[a-f\d]{64}$/i.test(env.DATA_ENCRYPTION_KEY || ""))
    throw new Error(
      "DATA_ENCRYPTION_KEY must be 32 bytes encoded as 64 hex characters.",
    );
  const origin = new URL(env.APP_ORIGIN || "http://localhost:5173").origin;
  if (production && !origin.startsWith("https://"))
    throw new Error("Production requires an HTTPS APP_ORIGIN.");
  if (production && (!env.SMTP_HOST || !env.CLAMAV_HOST))
    throw new Error("Production requires SMTP_HOST and CLAMAV_HOST.");
  return {
    production,
    port: Number(env.PORT || 4000),
    origin,
    mongoUri: env.MONGODB_URI || "mongodb://127.0.0.1:27017/seithithoon",
    jwtSecret: env.JWT_SECRET,
    encryptionKey: Buffer.from(env.DATA_ENCRYPTION_KEY, "hex"),
    trustProxy: Number(env.TRUST_PROXY || 0),
    smtp: {
      host: env.SMTP_HOST || "127.0.0.1",
      port: Number(env.SMTP_PORT || 1025),
      secure: env.SMTP_SECURE === "true",
      ...(env.SMTP_USER
        ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }
        : {}),
    },
    smtpFrom: env.SMTP_FROM || "Seithi Thoon <noreply@example.com>",
    clamHost: env.CLAMAV_HOST,
    clamPort: Number(env.CLAMAV_PORT || 3310),
  };
}
