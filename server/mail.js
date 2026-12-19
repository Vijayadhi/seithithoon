import nodemailer from "nodemailer";
import { MailJob } from "./models.js";
import { encrypt, decrypt } from "./security.js";
export async function enqueueMail(config, user, kind, subject, text, session) {
  if (config.mailEnabled === false) return;
  const job = new MailJob({
    userId: user._id,
    kind,
    encryptedPayload: encrypt(
      JSON.stringify({ to: user.email, subject, text }),
      config.encryptionKey,
    ).toString("base64"),
    expiresAt: new Date(Date.now() + 30 * 86400000),
  });
  return job.save({ session });
}
export async function processMail(
  config,
  transport = nodemailer.createTransport(config.smtp),
) {
  const job = await MailJob.findOneAndUpdate(
    {
      $or: [
        { status: "queued", nextAttempt: { $lte: new Date() } },
        { status: "sending", lockedAt: { $lt: new Date(Date.now() - 120000) } },
      ],
    },
    { $set: { status: "sending", lockedAt: new Date() } },
    { returnDocument: "after" },
  ).select("+encryptedPayload");
  if (!job) return false;
  try {
    const payload = JSON.parse(
      decrypt(job.encryptedPayload, config.encryptionKey).toString(),
    );
    await transport.sendMail({
      from: config.smtpFrom,
      ...payload,
      messageId: `<${job._id}@seithithoon.local>`,
    });
    job.status = "sent";
    job.sentAt = new Date();
    job.encryptedPayload = undefined;
    job.lastError = undefined;
  } catch {
    job.attempts += 1;
    job.status = job.attempts >= 8 ? "failed" : "queued";
    job.lastError = "SMTP delivery failed";
    job.nextAttempt = new Date(
      Date.now() + Math.min(3600000, 30000 * 2 ** job.attempts),
    );
  }
  await job.save();
  return true;
}
export function startMailWorker(config) {
  const transport = nodemailer.createTransport({
    ...config.smtp,
    connectionTimeout: 10000,
    socketTimeout: 30000,
  });
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      for (let i = 0; i < 10 && (await processMail(config, transport)); i++);
    } catch {
      console.error("Mail worker unavailable; retrying.");
    } finally {
      running = false;
    }
  }, 5000);
  return () => {
    clearInterval(timer);
    transport.close();
  };
}
