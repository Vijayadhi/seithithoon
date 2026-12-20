import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import sharp from "sharp";
import jwt from "jsonwebtoken";
import { readFile } from "node:fs/promises";
import net from "node:net";
import http from "node:http";
import jsQR from "jsqr";
import { createApp } from "../server/app.js";
import { loadConfig } from "../server/config.js";
import {
  User,
  Session,
  ActionToken,
  MailJob,
  Settings,
  Asset,
  News,
  Subscription,
} from "../server/models.js";
import { passwordHash, decrypt, encrypt } from "../server/security.js";
import { processMail } from "../server/mail.js";
import { validAadhaar } from "../server/validation.js";
import { scan } from "../server/storage.js";

let mongo,
  app,
  config,
  admin,
  adminCsrf,
  member,
  memberCsrf,
  user,
  photo,
  cover,
  aadhaar;
const origin = "http://localhost:5173",
  adminPassword = "A very unique admin passphrase 42";
const data = {
  name: "Test Reporter",
  email: "reporter@example.test",
  phone: "9876543210",
  alternateMobile: "9123456789",
  bloodGroup: "O+",
  address: "Test street",
  city: "Cuddalore",
  state: "Tamil Nadu",
  pincode: "607302",
  desiredRole: "Reporter",
  consent: true,
};
const number = Array.from({ length: 10 }, (_, i) => `23456789012${i}`).find(
  validAadhaar,
);
const post = (agent, path, csrf) =>
  agent
    .post(path)
    .set("Origin", origin)
    .set("X-User-Activity", "1")
    .set("X-CSRF-Token", csrf || "");
async function login(agent, identifier, password) {
  const res = await post(agent, "/api/auth/login")
    .send({ identifier, password })
    .expect(200);
  return res.body.csrfToken;
}
async function mailPayload(kind, userId) {
  const job = await MailJob.findOne({ kind, userId })
    .sort({ createdAt: -1 })
    .select("+encryptedPayload");
  return JSON.parse(decrypt(job.encryptedPayload, config.encryptionKey));
}
before(
  async () => {
    mongo = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
      binary: { version: "8.3.16" },
    });
    config = loadConfig({
      NODE_ENV: "test",
      APP_ORIGIN: origin,
      MONGODB_URI: mongo.getUri(),
      JWT_SECRET: crypto.randomBytes(32).toString("hex"),
      DATA_ENCRYPTION_KEY: crypto.randomBytes(32).toString("hex"),
    });
    await mongoose.connect(config.mongoUri);
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    await Settings.create({
      _id: "site",
      roles: ["Reporter", "Photojournalist"],
    });
    await User.create({
      name: "Administrator",
      email: "admin@example.test",
      role: "admin",
      status: "active",
      passwordHash: await passwordHash(adminPassword),
    });
    app = createApp(config);
    admin = request.agent(app);
    adminCsrf = await login(admin, "admin@example.test", adminPassword);
    member = request.agent(app);
    photo = await sharp({
      create: { width: 300, height: 400, channels: 3, background: "#ad1224" },
    })
      .png()
      .toBuffer();
    cover = await sharp({
      create: { width: 1600, height: 900, channels: 3, background: "#ffdddd" },
    })
      .png()
      .toBuffer();
    aadhaar = await sharp({
      create: { width: 600, height: 350, channels: 3, background: "#eeeeee" },
    })
      .png()
      .toBuffer();
  },
  { timeout: 240000 },
);
after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

test("public application validates, prevents privilege injection, and atomically queues a confirmation", async () => {
  await post(request(app), "/api/applications")
    .send({ ...data, email: "invalid" })
    .expect(400);
  await post(request(app), "/api/applications")
    .send({ ...data, role: "admin", status: "active" })
    .expect(202);
  user = await User.findOne({ email: data.email });
  assert.equal(user.role, "member");
  assert.equal(user.status, "pending");
  assert.match(
    (await mailPayload("application", user._id)).text,
    /contact you back soon/,
  );
  await post(request(app), "/api/applications").send(data).expect(202);
  assert.equal(await User.countDocuments({ email: data.email }), 1);
  await request(app)
    .post("/api/applications")
    .set("Origin", "https://attacker.test")
    .send(data)
    .expect(403);
});
test("subscription requests are private, deduplicated, counted, and assignable by an admin", async () => {
  const subscription = {
    name: "Magazine Reader",
    email: "reader@example.test",
    phone: "9876501234",
    address: "12 Reader Street, Cuddalore, Tamil Nadu 607001",
  };
  await post(request(app), "/api/subscriptions")
    .send(subscription)
    .expect(202);
  await post(request(app), "/api/subscriptions")
    .send(subscription)
    .expect(202);
  assert.equal(await Subscription.countDocuments(), 1);
  await request(app).get("/api/admin/subscriptions").expect(401);
  const list = await admin.get("/api/admin/subscriptions").expect(200);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.items[0].email, subscription.email);
  await admin
    .patch(`/api/admin/subscriptions/${list.body.items[0]._id}`)
    .set("Origin", origin)
    .set("X-User-Activity", "1")
    .set("X-CSRF-Token", adminCsrf)
    .send({ type: "yearly" })
    .expect(200);
  assert.equal((await Subscription.findOne()).type, "yearly");
  const overview = await admin.get("/api/admin/overview").expect(200);
  assert.equal(overview.body.subscribers, 1);
});
test("robots and sitemap expose public discovery while excluding private areas", async () => {
  const robots = await request(app).get("/robots.txt").expect(200);
  assert.match(robots.text, /Disallow: \/admin/);
  assert.match(robots.text, /sitemap\.xml/);
  const sitemap = await request(app).get("/sitemap.xml").expect(200);
  assert.match(sitemap.text, /<loc>http:\/\/localhost:5173\/subscribe<\/loc>/);
  assert.doesNotMatch(sitemap.text, /\/admin/);
});
test("approval requires admin, CSRF, and a pending application; queues a setup link", async () => {
  await post(request(app), `/api/admin/users/${user._id}/approve`)
    .send({ designation: "Reporter" })
    .expect(401);
  await post(admin, `/api/admin/users/${user._id}/approve`)
    .send({ designation: "Reporter" })
    .expect(403);
  await post(admin, `/api/admin/users/${user._id}/approve`, adminCsrf)
    .send({ designation: "District Reporter" })
    .expect(200);
  user = await User.findById(user._id);
  assert.equal(user.status, "approved");
  assert.match(user.memberId, /^TNST\/\d{4}$/);
  await post(admin, `/api/admin/users/${user._id}/approve`, adminCsrf)
    .send({ designation: "Reporter" })
    .expect(409);
  const payload = await mailPayload("approval", user._id);
  assert.match(payload.text, /set-password#token=/);
});
test("setup token is single use; successful setup enables login but does not leak Aadhaar", async () => {
  const token = (await mailPayload("approval", user._id)).text.match(
    /token=([a-f0-9]{64})/,
  )[1];
  await post(request(app), "/api/auth/reset-password")
    .send({ token, password: "weak" })
    .expect(400);
  await post(request(app), "/api/auth/reset-password")
    .send({ token, password: "My distinctive member passphrase 42" })
    .expect(200);
  await post(request(app), "/api/auth/reset-password")
    .send({ token, password: "A second passphrase is different" })
    .expect(400);
  memberCsrf = await login(
    member,
    data.email,
    "My distinctive member passphrase 42",
  );
  await member.get("/api/admin/users").expect(403);
  const me = await member.get("/api/auth/me").expect(200);
  assert.equal(me.body.aadhaarNumber, undefined);
  assert.equal(me.body.passwordHash, undefined);
});
test("document limits, consent, dimensions and content are enforced before activation", async () => {
  const submit = () =>
    post(member, "/api/member/documents", memberCsrf)
      .field("aadhaarNumber", number)
      .field("documentConsent", "true");
  await submit()
    .attach("photo", Buffer.alloc(2 * 1024 * 1024 + 1), "photo.png")
    .attach("aadhaar", aadhaar, "identity.png")
    .expect(400);
  await submit()
    .attach("photo", photo, "photo.png")
    .attach("aadhaar", Buffer.alloc(1024 * 1024 + 1), "identity.png")
    .expect(400);
  await submit()
    .attach("photo", cover, "photo.png")
    .attach("aadhaar", aadhaar, "identity.png")
    .expect(400);
  await submit()
    .attach("photo", photo, "photo.png")
    .attach("aadhaar", Buffer.from("<script>alert(1)</script>"), "identity.pdf")
    .expect(400);
  const response = await submit()
    .attach("photo", photo, "photo.png")
    .attach("aadhaar", aadhaar, "identity.png")
    .expect(200);
  assert.equal(response.body.user.status, "active");
  assert.equal(response.body.user.aadhaarAdded, true);
  assert.equal(response.body.user.aadhaarNumber, undefined);
  user = await User.findById(user._id).select("+aadhaarEncrypted");
  assert.notEqual(user.aadhaarEncrypted, number);
  assert.equal(
    decrypt(user.aadhaarEncrypted, config.encryptionKey).toString(),
    number,
  );
  assert.equal(
    (await Asset.findById(user.aadhaarFile)).originalName,
    "identity-document",
  );
});
test("private Aadhaar is admin-only; public verification uses an explicit allowlist; QR encodes a live URL", async () => {
  const verification = await request(app)
    .get(`/api/public/verify/${user.verificationId}`)
    .expect(200);
  assert.deepEqual(
    Object.keys(verification.body).sort(),
    [
      "name",
      "designation",
      "bloodGroup",
      "phone",
      "memberId",
      "photoUrl",
      "verificationId",
      "qrUrl",
      "status",
    ].sort(),
  );
  assert.equal(verification.body.email, undefined);
  assert.equal(verification.body.aadhaarNumber, undefined);
  await request(app).get(`/api/assets/${user.aadhaarFile}`).expect(404);
  await member.get(`/api/admin/assets/${user.aadhaarFile}`).expect(403);
  await admin.get(`/api/admin/assets/${user.aadhaarFile}`).expect(200);
  const privateView = await admin
    .get(`/api/admin/users/${user._id}`)
    .expect(200);
  assert.equal(privateView.body.aadhaarNumber, number);
  assert.equal(privateView.body.adminQrUrl, `/api/admin/users/${user._id}/qr`);
  for (const qr of [
    await member.get("/api/member/qr").expect(200),
    await admin.get(privateView.body.adminQrUrl).expect(200),
    await request(app).get(verification.body.qrUrl).expect(200),
  ]) {
    const { data: pixels, info } = await sharp(qr.body)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    assert.equal(
      jsQR(new Uint8ClampedArray(pixels), info.width, info.height).data,
      `${origin}/verify/${user.verificationId}`,
    );
  }
});
test("hero selection is applied, and deactivation revokes sessions, public card and photo", async () => {
  await admin
    .patch(`/api/admin/users/${user._id}`)
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send({ showInHero: true })
    .expect(200);
  const team = await request(app).get("/api/public/team").expect(200);
  assert.equal(team.body.length, 1);
  await admin
    .patch(`/api/admin/users/${user._id}`)
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send({ status: "inactive" })
    .expect(200);
  await member.get("/api/auth/me").expect(401);
  await request(app)
    .get(`/api/public/verify/${user.verificationId}`)
    .expect(404);
  await request(app)
    .get(`/api/members/${user.verificationId}/photo`)
    .expect(404);
  await request(app)
    .get(`/api/public/verify/${user.verificationId}/qr`)
    .expect(404);
  assert.equal((await request(app).get("/api/public/team")).body.length, 0);
  await admin
    .patch(`/api/admin/users/${user._id}`)
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send({ status: "active" })
    .expect(200);
});
test("JWT and server sessions expire after fifteen minutes of inactivity", async () => {
  const loginResponse = await post(member, "/api/auth/login")
    .send({
      identifier: data.email,
      password: "My distinctive member passphrase 42",
    })
    .expect(200);
  memberCsrf = loginResponse.body.csrfToken;
  const cookie = loginResponse.headers["set-cookie"][0],
    token = cookie.match(/session=([^;]+)/)[1],
    payload = jwt.decode(token);
  assert.equal(payload.exp - payload.iat, 900);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Max-Age=900/);
  await Session.updateOne(
    { _id: payload.sid },
    { $set: { lastActivity: new Date(Date.now() - 901000) } },
  );
  await post(member, "/api/auth/activity", memberCsrf).expect(401);
  memberCsrf = await login(
    member,
    data.email,
    "My distinctive member passphrase 42",
  );
  await Session.updateOne(
    { userId: user._id },
    { $set: { lastActivity: new Date(Date.now() - 50000) } },
  );
  await post(member, "/api/auth/activity", memberCsrf).expect(200);
  assert.ok(
    Date.now() -
      +(await Session.findOne({ userId: user._id }).sort({ lastActivity: -1 }))
        .lastActivity <
      5000,
  );
  const renewed = await Session.findOne({ userId: user._id }).sort({
    lastActivity: -1,
  });
  assert.ok(+renewed.expiresAt - Date.now() > 895000);
});
test("admin-created member receives unique credentials and cannot bypass the first-login password change", async () => {
  let req = post(admin, "/api/admin/users", adminCsrf);
  for (const [key, value] of Object.entries({
    ...data,
    email: "admin-added@example.test",
    name: "Admin Added Member",
    designation: "Photographer",
    documentConsent: true,
    aadhaarNumber: number,
  }))
    req = req.field(key, String(value));
  const added = await req
    .attach("photo", photo, "photo.png")
    .attach("aadhaar", aadhaar, "identity.png")
    .expect(201);
  const welcome = await mailPayload("welcome", added.body.user.id),
    temporaryPassword = welcome.text.match(/Temporary password: (\w+)/)[1],
    agent = request.agent(app);
  const csrf = await login(agent, added.body.user.memberId, temporaryPassword);
  await agent.get("/api/member/qr").expect(403);
  await post(agent, "/api/auth/change-password", csrf)
    .send({
      currentPassword: temporaryPassword,
      password: "A completely new member passphrase 123",
    })
    .expect(200);
  await agent.get("/api/auth/me").expect(401);
  await login(
    agent,
    added.body.user.memberId,
    "A completely new member passphrase 123",
  );
  await agent.get("/api/member/qr").expect(200);
});
test("admin reset revokes sessions and expired action tokens fail", async () => {
  await post(
    admin,
    `/api/admin/users/${user._id}/reset-password`,
    adminCsrf,
  ).expect(200);
  await member.get("/api/auth/me").expect(401);
  const token = (await mailPayload("reset", user._id)).text.match(
    /token=([a-f0-9]{64})/,
  )[1];
  await ActionToken.updateMany(
    { userId: user._id },
    { $set: { expiresAt: new Date(Date.now() - 1000) } },
  );
  await post(request(app), "/api/auth/reset-password")
    .send({ token, password: "An expired reset must never work" })
    .expect(400);
});
test("news covers enforce 16:9; drafts and unpublished assets are private", async () => {
  const news = () =>
    post(admin, "/api/admin/news", adminCsrf)
      .field("title", "Test story")
      .field("excerpt", "An integration test story.")
      .field("category", "Community")
      .field("published", "false");
  await news().attach("cover", photo, "cover.png").expect(400);
  const result = await news().attach("cover", cover, "cover.png").expect(201);
  const item = result.body;
  await request(app).get(item.coverUrl).expect(404);
  assert.equal((await request(app).get("/api/public/news")).body.total, 0);
  await admin
    .patch(`/api/admin/news/${item.id}`)
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send({ published: true })
    .expect(200);
  await request(app).get(item.coverUrl).expect(200);
  assert.equal((await request(app).get("/api/public/news")).body.total, 1);
  await admin
    .delete(`/api/admin/news/${item.id}`)
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .expect(200);
  await request(app).get(item.coverUrl).expect(404);
  assert.equal(await News.countDocuments(), 0);
});
test("settings reject unsafe URLs and mass assignment; encrypted mail queue retries then removes sent content", async () => {
  const validSettings = {
    name: "Seithi Thoon",
    email: "press@example.test",
    phone: "",
    chiefEditor: "",
    registrationNumber: "TNTAM/26/A4282",
    officeLocation: "Cuddalore, Tamil Nadu",
    roles: ["Photojournalist", "News Producer"],
    governmentVerificationUrl: "",
    social: {
      whatsapp: "",
      facebook: "",
      instagram: "",
      youtube: "",
      threads: "",
    },
  };
  await admin
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send(validSettings)
    .expect(200);
  const publicSettings = await request(app)
    .get("/api/public/settings")
    .expect(200);
  assert.deepEqual(publicSettings.body.roles, [
    "Photojournalist",
    "News Producer",
  ]);
  await post(request(app), "/api/applications")
    .send({
      ...data,
      email: "removed-role@example.test",
      desiredRole: "Reporter",
    })
    .expect(400);
  await post(request(app), "/api/applications")
    .send({
      ...data,
      email: "configured-role@example.test",
      desiredRole: "News Producer",
    })
    .expect(202);
  await admin
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send({ ...validSettings, roles: ["Editor", "editor"] })
    .expect(400);
  await admin
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send({
      ...validSettings,
      governmentVerificationUrl: "javascript:alert(1)",
    })
    .expect(400);
  await admin
    .put("/api/admin/settings")
    .set("Origin", origin)
    .set("X-CSRF-Token", adminCsrf)
    .send({ governmentVerificationUrl: "javascript:alert(1)" })
    .expect(400);
  const job = await MailJob.findOne({ status: "queued" }).select(
    "+encryptedPayload",
  );
  assert.ok(!job.encryptedPayload.includes("@example.test"));
  await processMail(config, {
    sendMail: async () => {
      throw new Error("Test SMTP outage");
    },
  });
  const failed = await MailJob.findOne({ attempts: 1 });
  assert.equal(failed.status, "queued");
  assert.ok(+failed.nextAttempt > Date.now());
  let sent;
  await processMail(config, {
    sendMail: async (payload) => {
      sent = payload;
    },
  });
  assert.ok(sent.to.endsWith("@example.test"));
  const sentJob = await MailJob.findOne({ status: "sent" }).select(
    "+encryptedPayload",
  );
  assert.equal(sentJob.encryptedPayload, undefined);
  const encrypted = encrypt("secret", config.encryptionKey);
  encrypted[30] ^= 1;
  assert.throws(() => decrypt(encrypted, config.encryptionKey));
});
test("PDF editions preserve bytes and DOCX conversion removes active links", async () => {
  const publish = () =>
    post(admin, "/api/admin/news", adminCsrf)
      .field("title", "Format test")
      .field("excerpt", "An upload format test.")
      .field("category", "Culture")
      .field("published", "true")
      .attach("cover", cover, "cover.png");
  const pdfBytes = Buffer.from(
    "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n",
  );
  const pdf = await publish()
    .attach("document", pdfBytes, "edition.pdf")
    .expect(201);
  assert.equal(pdf.body.format, "pdf");
  const download = await request(app)
    .get(pdf.body.documentUrl)
    .buffer(true)
    .parse((res, callback) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => callback(null, Buffer.concat(chunks)));
    })
    .expect(200);
  assert.deepEqual(download.body, pdfBytes);
  const docxBytes = await readFile("tests/fixtures/article.docx");
  const docx = await publish()
    .attach("document", docxBytes, "article.docx")
    .expect(201);
  assert.equal(docx.body.format, "docx");
  assert.match(docx.body.html, /A community story/);
  assert.ok(!docx.body.html.includes("javascript:"));
  assert.equal(docx.body.documentUrl, null);
  await publish()
    .attach("document", Buffer.from("PK malformed archive"), "bad.docx")
    .expect(400);
});
test("antivirus INSTREAM integration fails closed on detected threats and missing production scanner", async () => {
  await assert.rejects(
    scan(Buffer.from("test"), { ...config, production: true, clamHost: null }),
    /unavailable/,
  );
  const scanner = net.createServer((socket) => {
    let input = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      input = Buffer.concat([input, chunk]);
      if (input.length >= 21)
        socket.end("stream: Eicar-Test-Signature FOUND\0");
    });
  });
  await new Promise((resolve) => scanner.listen(0, "127.0.0.1", resolve));
  try {
    await assert.rejects(
      scan(Buffer.from("test"), {
        ...config,
        clamHost: "127.0.0.1",
        clamPort: scanner.address().port,
      }),
      /failed the security scan/,
    );
  } finally {
    await new Promise((resolve) => scanner.close(resolve));
  }
});
test("antivirus HTTPS integration signs files and fails closed on threats", async () => {
  const scannerSecret = crypto.randomBytes(32).toString("hex");
  let receivedSignature = "";
  const scanner = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      const timestamp = req.headers["x-scan-timestamp"];
      const nonce = req.headers["x-scan-nonce"];
      const expectedAuthorization = crypto
        .createHmac("sha256", scannerSecret)
        .update(`auth.${timestamp}.${nonce}`)
        .digest("hex");
      assert.equal(
        req.headers["x-scan-authorization"],
        expectedAuthorization,
      );
      receivedSignature = crypto
        .createHmac("sha256", scannerSecret)
        .update(
          `${timestamp}.${nonce}.${crypto.createHash("sha256").update(body).digest("hex")}`,
        )
        .digest("hex");
      assert.equal(req.headers["x-scan-signature"], receivedSignature);
      res.writeHead(422, { "content-type": "application/json" });
      res.end(JSON.stringify({ clean: false }));
    });
  });
  await new Promise((resolve) => scanner.listen(0, "127.0.0.1", resolve));
  try {
    await assert.rejects(
      scan(Buffer.from("test"), {
        ...config,
        scannerUrl: `http://127.0.0.1:${scanner.address().port}`,
        scannerSecret,
      }),
      /failed the security scan/,
    );
    assert.equal(receivedSignature.length, 64);
  } finally {
    await new Promise((resolve) => scanner.close(resolve));
  }
});
