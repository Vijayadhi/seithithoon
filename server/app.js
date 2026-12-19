import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
import multer from "multer";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import QRCode from "qrcode";
import path from "node:path";
import { existsSync } from "node:fs";
import {
  User,
  Session,
  ActionToken,
  Counter,
  Settings,
  News,
  Asset,
  MailJob,
  Audit,
  Subscription,
} from "./models.js";
import {
  authTools,
  memberView,
  passwordHash,
  fail,
  hash,
  randomToken,
  encrypt,
  decrypt,
  audit,
} from "./security.js";
import {
  applicationSchema,
  loginSchema,
  resetSchema,
  passwordSchema,
  updateUserSchema,
  settingsSchema,
  newsSchema,
  validAadhaar,
  bloodGroups,
  subscriptionSchema,
  subscriptionTypeSchema,
} from "./validation.js";
import { prepareUpload, saveAsset, readAsset, removeAsset } from "./storage.js";
import { enqueueMail } from "./mail.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 3,
    fields: 25,
    fieldSize: 16000,
  },
});
const documentFields = upload.fields([
  { name: "photo", maxCount: 1 },
  { name: "aadhaar", maxCount: 1 },
]);
const objectId = (value) => {
  if (!mongoose.isValidObjectId(value)) throw fail(404, "Record not found.");
  return value;
};
const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const paging = (query) => ({
  page: Math.max(1, Math.min(10000, parseInt(query.page) || 1)),
  limit: 20,
});
async function requireConfiguredRole(desiredRole) {
  const settings = await Settings.findById("site").select("roles").lean();
  if (!settings?.roles?.includes(desiredRole))
    throw fail(400, "Select one of the roles currently available.");
}
async function memberQr(verificationId, config) {
  return QRCode.toBuffer(`${config.origin}/verify/${verificationId}`, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: "M",
  });
}
async function allocateId(session) {
  const counter = await Counter.findOneAndUpdate(
    { _id: "member" },
    { $inc: { sequence: 1 } },
    { upsert: true, returnDocument: "after", session },
  );
  return `TNST/${String(counter.sequence).padStart(4, "0")}`;
}
async function actionLink(config, user, purpose, session) {
  await ActionToken.deleteMany({ userId: user._id }, { session });
  const token = randomToken();
  await new ActionToken({
    hash: hash(token),
    userId: user._id,
    purpose,
    version: user.tokenVersion,
    expiresAt: new Date(Date.now() + (purpose === "setup" ? 24 : 1) * 3600000),
  }).save({ session });
  // Fragment keeps the secret out of HTTP access logs and referrers.
  return `${config.origin}/set-password#token=${token}`;
}

export function createApp(config) {
  const app = express(),
    auth = authTools(config);
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "blob:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameSrc: ["'self'"],
          frameAncestors: ["'self'"],
          upgradeInsecureRequests: config.production ? [] : null,
        },
      },
      referrerPolicy: { policy: "no-referrer" },
      hsts: config.production,
    }),
  );
  app.use(express.json({ limit: "32kb" }), cookieParser());
  const limiter = (windowMs, limit) =>
    rateLimit({
      windowMs,
      limit,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "Too many requests. Please try again later." },
    });
  app.use("/api", limiter(60000, 240), (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.get("Origin") !== config.origin
    )
      return next(fail(403, "Request origin is not allowed."));
    next();
  });
  const loginLimit = limiter(15 * 60000, 20),
    formLimit = limiter(60 * 60000, 10);
  app.get("/api/health", (req, res) =>
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      status: mongoose.connection.readyState === 1 ? "ok" : "unavailable",
    }),
  );
  app.get("/api/public/settings", async (req, res) => {
    const settings = await Settings.findById("site").lean();
    res.json({
      ...settings,
      social: settings?.social || {},
      roles: settings?.roles || [],
      bloodGroups,
      logoUrl: settings?.logo
        ? `/api/assets/${settings.logo}`
        : "/brand-logo.jpg",
      governmentQrUrl: settings?.governmentQr
        ? `/api/assets/${settings.governmentQr}`
        : "/registration-qr.png",
    });
  });
  app.get("/api/public/team", async (req, res) => {
    const users = await User.find({
      status: "active",
      role: "member",
      showInHero: true,
      photoFile: { $exists: true },
      documentsSubmittedAt: { $exists: true },
    })
      .sort({ createdAt: 1 })
      .limit(24);
    res.json(
      users.map((u) => ({
        name: u.name,
        designation: u.designation,
        photoUrl: `/api/members/${u.verificationId}/photo`,
      })),
    );
  });
  app.post("/api/subscriptions", formLimit, async (req, res) => {
    const data = subscriptionSchema.parse(req.body);
    try {
      await Subscription.create(data);
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    res.status(202).json({
      message:
        "Thank you for subscribing. Our circulation team will contact you with the available plan and delivery details.",
    });
  });
  app.post("/api/applications", formLimit, async (req, res) => {
    const data = applicationSchema.parse(req.body);
    await requireConfiguredRole(data.desiredRole);
    // Uniform response prevents discovering whether an email already has an account.
    if (!(await User.exists({ email: data.email }))) {
      try {
        await mongoose.connection.transaction(async (session) => {
          const user = new User({ ...data, consentAt: new Date() });
          await user.save({ session });
          await enqueueMail(
            config,
            user,
            "application",
            "Thank you for your interest in Seithi Thoon",
            `Dear ${user.name},\n\nThank you for your interest in joining Seithi Thoon. We have received your application for ${user.desiredRole}. We will review your profile and contact you back soon.\n\nThe Seithi Thoon team`,
            session,
          );
        });
      } catch (e) {
        if (e.code !== 11000) throw e;
      }
    }
    res.status(202).json({
      message:
        config.mailEnabled === false
          ? "Thank you for your interest. Our team will review your application."
          : "Thank you for your interest. If this is a new application, a confirmation email will be sent shortly. We will contact you back soon.",
    });
  });
  app.post("/api/auth/login", loginLimit, async (req, res) => {
    const { identifier, password } = loginSchema.parse(req.body);
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { memberId: identifier.toUpperCase() },
      ],
    }).select("+passwordHash");
    const valid = await bcrypt.compare(
      password,
      user?.passwordHash ||
        "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW",
    );
    if (!user || !valid || !["active", "approved"].includes(user.status))
      throw fail(401, "Invalid credentials or an unavailable account.");
    const csrfToken = await auth.createSession(res, user);
    await audit(user._id, "login", user._id);
    res.json({ user: memberView(user), csrfToken });
  });
  app.post("/api/auth/forgot-password", loginLimit, async (req, res) => {
    if (config.mailEnabled === false)
      throw fail(503, "Email delivery is currently unavailable.");
    const identifier = String(req.body.identifier || "")
      .trim()
      .slice(0, 254);
    await mongoose.connection.transaction(async (session) => {
      const user = await User.findOne({
        $or: [
          { email: identifier.toLowerCase() },
          { memberId: identifier.toUpperCase() },
        ],
        status: { $in: ["approved", "active"] },
      }).session(session);
      if (user) {
        const link = await actionLink(config, user, "reset", session);
        await enqueueMail(
          config,
          user,
          "reset",
          "Reset your Seithi Thoon password",
          `Dear ${user.name},\n\nSet a new password using this link (valid for 1 hour):\n${link}\n\nIf you did not request this, you can ignore this email.`,
          session,
        );
      }
    });
    res.json({
      message:
        "If an eligible account exists, a password reset link will be emailed shortly.",
    });
  });
  app.post("/api/auth/reset-password", loginLimit, async (req, res) => {
    const { token, password } = resetSchema.parse(req.body),
      newHash = await passwordHash(password);
    await mongoose.connection.transaction(async (session) => {
      const action = await ActionToken.findOneAndDelete(
        { hash: hash(token), expiresAt: { $gt: new Date() } },
        { session },
      );
      if (!action)
        throw fail(
          400,
          "This link is invalid or expired. Request a new password reset link.",
        );
      const user = await User.findOneAndUpdate(
        {
          _id: action.userId,
          tokenVersion: action.version,
          status: { $in: ["approved", "active"] },
        },
        {
          $set: { passwordHash: newHash, mustChangePassword: false },
          $inc: { tokenVersion: 1 },
        },
        { session, returnDocument: "after" },
      );
      if (!user) throw fail(400, "This link is no longer valid.");
      await Session.deleteMany({ userId: user._id }, { session });
      await ActionToken.deleteMany({ userId: user._id }, { session });
      await enqueueMail(
        config,
        user,
        "password-changed",
        "Your password has been changed",
        `Dear ${user.name},\n\nYour Seithi Thoon password has been changed. If this was not you, contact the press office immediately.`,
        session,
      );
    });
    auth.clear(res);
    res.json({ message: "Password saved. Sign in to continue." });
  });
  app.get("/api/auth/me", auth.authenticate, (req, res) =>
    res.json(memberView(req.user)),
  );
  app.get("/api/auth/csrf", auth.authenticate, (req, res) =>
    res.json({ csrfToken: auth.csrfFor(req.session._id) }),
  );
  app.post("/api/auth/activity", auth.authenticate, (req, res) =>
    res.json({ ok: true }),
  );
  app.post("/api/auth/logout", auth.authenticate, async (req, res) => {
    await Session.deleteOne({ _id: req.session._id });
    auth.clear(res);
    res.json({ ok: true });
  });
  app.post("/api/auth/change-password", auth.authenticate, async (req, res) => {
    const password = passwordSchema.parse(req.body.password);
    const user = await User.findById(req.user._id).select("+passwordHash");
    if (
      !(await bcrypt.compare(
        String(req.body.currentPassword || ""),
        user.passwordHash,
      ))
    )
      throw fail(400, "The current password is incorrect.");
    if (await bcrypt.compare(password, user.passwordHash))
      throw fail(400, "Choose a different password.");
    user.passwordHash = await passwordHash(password);
    user.mustChangePassword = false;
    user.tokenVersion += 1;
    await user.save();
    await Session.deleteMany({ userId: user._id });
    await ActionToken.deleteMany({ userId: user._id });
    auth.clear(res);
    await audit(user._id, "password.changed", user._id);
    res.json({ message: "Password changed. Please sign in again." });
  });

  async function storeDocuments(req, user, adminAdded = false) {
    const number = String(req.body.aadhaarNumber || "").replace(/\s/g, "");
    if (!validAadhaar(number))
      throw fail(400, "Enter a valid 12-digit Aadhaar number.");
    if (req.body.documentConsent !== "true")
      throw fail(
        400,
        "Consent is required to store identity documents and show the stated public card details.",
      );
    const photo = await prepareUpload(req.files?.photo?.[0], "photo", config);
    const aadhaar = await prepareUpload(
      req.files?.aadhaar?.[0],
      "aadhaar",
      config,
    );
    const created = [];
    try {
      const photoFile = await saveAsset(photo, "photo", user._id, config);
      created.push(photoFile);
      const aadhaarFile = await saveAsset(aadhaar, "aadhaar", user._id, config);
      created.push(aadhaarFile);
      const oldPhoto = user.photoFile,
        oldAadhaar = user.aadhaarFile;
      user.photoFile = photoFile;
      user.aadhaarFile = aadhaarFile;
      user.aadhaarEncrypted = encrypt(number, config.encryptionKey).toString(
        "base64",
      );
      user.documentsSubmittedAt = new Date();
      user.consentAt = new Date();
      if (!adminAdded) {
        const updated = await User.findOneAndUpdate(
          {
            _id: user._id,
            __v: user.__v,
            tokenVersion: user.tokenVersion,
            status: { $in: ["active", "approved"] },
          },
          {
            $set: {
              photoFile,
              aadhaarFile,
              aadhaarEncrypted: user.aadhaarEncrypted,
              documentsSubmittedAt: user.documentsSubmittedAt,
              consentAt: user.consentAt,
              status: "active",
            },
            $inc: { __v: 1 },
          },
          { returnDocument: "after" },
        );
        if (!updated)
          throw fail(
            409,
            "Your profile changed during the upload. Please sign in again and retry.",
          );
        Object.assign(user, updated.toObject());
        await removeAsset(oldPhoto);
        await removeAsset(oldAadhaar);
      }
      return created;
    } catch (e) {
      await Promise.all(created.map(removeAsset));
      throw e;
    }
  }
  app.post(
    "/api/member/documents",
    auth.authenticate,
    documentFields,
    async (req, res) => {
      if (req.user.role !== "member")
        throw fail(403, "This action is for members.");
      await storeDocuments(req, req.user);
      await audit(req.user._id, "documents.submitted", req.user._id);
      res.json({
        user: memberView(req.user),
        message: "Documents saved. Your press profile is ready.",
      });
    },
  );
  app.get("/api/member/qr", auth.authenticate, async (req, res) => {
    if (!req.user.verificationId || req.user.status !== "active")
      throw fail(400, "Complete your profile to generate a QR code.");
    res.type("png").send(await memberQr(req.user.verificationId, config));
  });
  app.get("/api/public/verify/:token", async (req, res) => {
    const user = await User.findOne({
      verificationId: req.params.token,
      status: "active",
      documentsSubmittedAt: { $exists: true },
      role: "member",
    });
    if (!user)
      throw fail(
        404,
        "This press identity is not active or could not be found. Please contact the press office.",
      );
    res.set("X-Robots-Tag", "noindex, nofollow");
    res.json({
      name: user.name,
      designation: user.designation,
      bloodGroup: user.bloodGroup,
      phone: user.phone,
      memberId: user.memberId,
      photoUrl: `/api/members/${user.verificationId}/photo`,
      verificationId: user.verificationId,
      qrUrl: `/api/public/verify/${user.verificationId}/qr`,
      status: "active",
    });
  });
  app.get("/api/public/verify/:token/qr", async (req, res) => {
    const user = await User.findOne({
      verificationId: req.params.token,
      status: "active",
      documentsSubmittedAt: { $exists: true },
      role: "member",
    }).select("verificationId");
    if (!user) throw fail(404, "Active press identity not found.");
    res.type("png").send(await memberQr(user.verificationId, config));
  });
  app.get("/api/members/:token/photo", async (req, res) => {
    const user = await User.findOne({
      verificationId: req.params.token,
      status: "active",
      photoFile: { $exists: true },
    });
    if (!user) throw fail(404, "Photo not found.");
    const asset = await Asset.findById(user.photoFile);
    if (!asset) throw fail(404, "Photo not found.");
    res.type(asset.mime).send(await readAsset(asset, config));
  });

  const newsView = (n) => ({
    id: String(n._id),
    title: n.title,
    excerpt: n.excerpt,
    category: n.category,
    format: n.format,
    coverUrl: `/api/assets/${n.cover}`,
    documentUrl: n.document ? `/api/assets/${n.document}` : null,
    published: n.published,
    publishedAt: n.publishedAt,
    html: n.html,
  });
  app.get("/api/public/news", async (req, res) => {
    const { page, limit } = paging(req.query);
    const filter = { published: true };
    if (req.query.category)
      filter.category = String(req.query.category).slice(0, 50);
    const [items, total] = await Promise.all([
      News.find(filter)
        .sort({ publishedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      News.countDocuments(filter),
    ]);
    res.json({ items: items.map(newsView), total, page });
  });
  app.get("/api/public/news/:id", async (req, res) => {
    const item = await News.findOne({
      _id: objectId(req.params.id),
      published: true,
    });
    if (!item) throw fail(404, "Article not found.");
    res.json(newsView(item));
  });
  app.get("/api/assets/:id", async (req, res) => {
    const id = objectId(req.params.id),
      asset = await Asset.findById(id);
    if (!asset || ["photo", "aadhaar"].includes(asset.kind))
      throw fail(404, "File not found.");
    const linked = ["logo", "governmentQr"].includes(asset.kind)
      ? await Settings.exists({
          _id: "site",
          $or: [{ logo: id }, { governmentQr: id }],
        })
      : await News.exists({
          published: true,
          $or: [{ cover: id }, { document: id }],
        });
    if (!linked) throw fail(404, "File not found.");
    res
      .set(
        "Content-Disposition",
        `inline; filename="document.${asset.mime === "application/pdf" ? "pdf" : "webp"}"`,
      )
      .type(asset.mime)
      .send(await readAsset(asset, config));
  });

  app.use("/api/admin", auth.authenticate, auth.admin);
  app.get("/api/admin/overview", async (req, res) => {
    const [pending, active, members, articles, failedMail, subscribers] =
      await Promise.all([
      User.countDocuments({ status: "pending", role: "member" }),
      User.countDocuments({ status: "active", role: "member" }),
      User.countDocuments({ role: "member" }),
      News.countDocuments({ published: true }),
      MailJob.countDocuments({ status: "failed" }),
      Subscription.countDocuments({ type: { $in: ["monthly", "yearly"] } }),
    ]);
    res.json({ pending, active, members, articles, failedMail, subscribers });
  });
  app.get("/api/admin/subscriptions", async (req, res) => {
    const { page, limit } = paging(req.query),
      filter = {};
    if (req.query.type) filter.type = String(req.query.type);
    if (req.query.q) {
      const q = new RegExp(escaped(String(req.query.q).slice(0, 100)), "i");
      filter.$or = [{ name: q }, { email: q }, { phone: q }];
    }
    const [items, total] = await Promise.all([
      Subscription.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Subscription.countDocuments(filter),
    ]);
    res.json({ items, total, page });
  });
  app.patch("/api/admin/subscriptions/:id", async (req, res) => {
    const data = subscriptionTypeSchema.parse(req.body),
      item = await Subscription.findByIdAndUpdate(
        objectId(req.params.id),
        { $set: data },
        { returnDocument: "after", runValidators: true },
      );
    if (!item) throw fail(404, "Subscription request not found.");
    await audit(req.user._id, "subscription.updated", item._id);
    res.json(item);
  });
  app.get("/api/admin/users", async (req, res) => {
    const { page, limit } = paging(req.query),
      filter = { role: "member" };
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.role) filter.desiredRole = String(req.query.role);
    if (req.query.city)
      filter.city = new RegExp(
        escaped(String(req.query.city).slice(0, 80)),
        "i",
      );
    if (req.query.q) {
      const q = new RegExp(escaped(String(req.query.q).slice(0, 100)), "i");
      filter.$or = [{ name: q }, { email: q }, { memberId: q }];
    }
    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({ items: users.map(memberView), total, page });
  });
  app.get("/api/admin/users/:id", async (req, res) => {
    const user = await User.findById(objectId(req.params.id)).select(
      "+aadhaarEncrypted",
    );
    if (!user) throw fail(404, "Member not found.");
    await audit(req.user._id, "member.private-view", user._id);
    res.json({
      ...memberView(user),
      aadhaarNumber: user.aadhaarEncrypted
        ? decrypt(user.aadhaarEncrypted, config.encryptionKey).toString()
        : null,
      aadhaarUrl: user.aadhaarFile
        ? `/api/admin/assets/${user.aadhaarFile}`
        : null,
      adminPhotoUrl: user.photoFile
        ? `/api/admin/assets/${user.photoFile}`
        : null,
      adminQrUrl: user.verificationId
        ? `/api/admin/users/${user._id}/qr`
        : null,
    });
  });
  app.get("/api/admin/users/:id/qr", async (req, res) => {
    const user = await User.findOne({
      _id: objectId(req.params.id),
      role: "member",
      verificationId: { $exists: true },
    }).select("verificationId");
    if (!user) throw fail(404, "This member does not have a QR code yet.");
    await audit(req.user._id, "member.qr-view", user._id);
    res.type("png").send(await memberQr(user.verificationId, config));
  });
  app.post("/api/admin/users/:id/approve", async (req, res) => {
    if (config.mailEnabled === false)
      throw fail(503, "Email delivery is currently unavailable.");
    const designation = String(req.body.designation || "").trim();
    if (!designation || designation.length > 100)
      throw fail(400, "Enter a designation.");
    await mongoose.connection.transaction(async (session) => {
      const user = await User.findOneAndUpdate(
        { _id: objectId(req.params.id), status: "pending", role: "member" },
        {
          $set: {
            status: "approved",
            designation,
            verificationId: randomToken(),
          },
        },
        { returnDocument: "after", session },
      );
      if (!user) throw fail(409, "This application has already been reviewed.");
      user.memberId = await allocateId(session);
      await user.save({ session });
      const link = await actionLink(config, user, "setup", session);
      await enqueueMail(
        config,
        user,
        "approval",
        "Your Seithi Thoon profile has been approved",
        `Dear ${user.name},\n\nYour profile has been approved as ${designation}. Your user ID is ${user.memberId}. Kindly set your password and submit your documents using this link (valid for 24 hours):\n${link}\n\nAfter signing in, upload your passport-size photo (up to 2 MB) and Aadhaar copy (up to 1 MB).\n\nWelcome to Seithi Thoon.`,
        session,
      );
    });
    await audit(req.user._id, "application.approved", req.params.id);
    res.json({
      message: "Application approved. A password setup email has been queued.",
    });
  });
  app.patch("/api/admin/users/:id", async (req, res) => {
    const data = updateUserSchema.parse(req.body),
      user = await User.findOne({
        _id: objectId(req.params.id),
        role: "member",
      });
    if (!user) throw fail(404, "Member not found.");
    if (
      data.status === "active" &&
      (!user.documentsSubmittedAt || !user.memberId)
    )
      throw fail(
        400,
        "Approve the application and complete documents before activation.",
      );
    if (data.status === "rejected" && user.status !== "pending")
      throw fail(400, "Only pending applications can be rejected.");
    if (data.showInHero && (user.status !== "active" || !user.photoFile))
      throw fail(
        400,
        "Only active members with a photograph can appear on the home page.",
      );
    Object.assign(user, data);
    if (["inactive", "rejected"].includes(data.status)) {
      user.tokenVersion += 1;
      user.showInHero = false;
      await Session.deleteMany({ userId: user._id });
    }
    await user.save();
    await audit(req.user._id, "member.updated", user._id);
    res.json(memberView(user));
  });
  app.post("/api/admin/users/:id/reset-password", async (req, res) => {
    if (config.mailEnabled === false)
      throw fail(503, "Email delivery is currently unavailable.");
    await mongoose.connection.transaction(async (session) => {
      const user = await User.findOne({
        _id: objectId(req.params.id),
        status: { $in: ["approved", "active"] },
        role: "member",
      }).session(session);
      if (!user) throw fail(400, "This member must be approved and enabled.");
      user.tokenVersion += 1;
      await user.save({ session });
      await Session.deleteMany({ userId: user._id }, { session });
      const link = await actionLink(config, user, "reset", session);
      await enqueueMail(
        config,
        user,
        "reset",
        "Reset your Seithi Thoon password",
        `Dear ${user.name},\n\nAn administrator has requested a password reset for your account. Use this link within 1 hour:\n${link}`,
        session,
      );
    });
    await audit(req.user._id, "member.password-reset", req.params.id);
    res.json({
      message: "Existing sessions revoked. Password reset email queued.",
    });
  });
  app.post("/api/admin/users", documentFields, async (req, res) => {
    if (config.mailEnabled === false)
      throw fail(503, "Email delivery is currently unavailable.");
    const data = applicationSchema.parse({
      ...req.body,
      consent: req.body.consent === "true",
    });
    await requireConfiguredRole(data.desiredRole);
    const designation = String(req.body.designation || data.desiredRole)
      .trim()
      .slice(0, 100);
    const temporaryPassword = randomToken().slice(0, 20),
      user = new User({
        ...data,
        designation,
        status: "active",
        mustChangePassword: true,
        passwordHash: await passwordHash(temporaryPassword),
        verificationId: randomToken(),
      });
    const created = await storeDocuments(req, user, true);
    try {
      await mongoose.connection.transaction(async (session) => {
        user.memberId = await allocateId(session);
        await user.save({ session });
        await enqueueMail(
          config,
          user,
          "welcome",
          "Welcome to Seithi Thoon",
          `Dear ${user.name},\n\nWelcome to Seithi Thoon as ${designation}.\nUser ID: ${user.memberId}\nTemporary password: ${temporaryPassword}\nSign in at ${config.origin}/login\n\nYou must change this temporary password on your first sign-in before accessing your account.`,
          session,
        );
      });
    } catch (e) {
      await Promise.all(created.map(removeAsset));
      throw e;
    }
    await audit(req.user._id, "member.created", user._id);
    res.status(201).json({
      user: memberView(user),
      message:
        "Member created. Welcome credentials have been queued for email.",
    });
  });
  app.get("/api/admin/assets/:id", async (req, res) => {
    const asset = await Asset.findById(objectId(req.params.id));
    if (!asset) throw fail(404, "File not found.");
    await audit(req.user._id, "document.viewed", asset._id);
    res
      .set(
        "Content-Disposition",
        `inline; filename="${asset.kind}.${asset.mime === "application/pdf" ? "pdf" : "webp"}"`,
      )
      .type(asset.mime)
      .send(await readAsset(asset, config));
  });
  app.put("/api/admin/settings", async (req, res) => {
    const data = settingsSchema.parse(req.body);
    await Settings.findByIdAndUpdate(
      "site",
      { $set: data },
      { upsert: true, runValidators: true },
    );
    await audit(req.user._id, "settings.updated", "site");
    res.json({ message: "Publication details saved." });
  });
  app.post(
    "/api/admin/settings/:kind",
    upload.single("file"),
    async (req, res) => {
      const { kind } = req.params;
      if (!["logo", "governmentQr"].includes(kind))
        throw fail(400, "Unsupported asset.");
      const prepared = await prepareUpload(req.file, kind, config),
        id = await saveAsset(prepared, kind, req.user._id, config);
      const previous = await Settings.findByIdAndUpdate(
        "site",
        { $set: { [kind]: id } },
        { upsert: true },
      );
      await removeAsset(previous?.[kind]);
      await audit(req.user._id, "settings.asset-updated", kind);
      res.json({ message: "Image updated." });
    },
  );
  app.get("/api/admin/news", async (req, res) => {
    const { page, limit } = paging(req.query);
    const items = await News.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    res.json({
      items: items.map((n) => ({
        ...newsView(n),
        coverUrl: `/api/admin/assets/${n.cover}`,
      })),
      total: await News.countDocuments(),
      page,
    });
  });
  app.post(
    "/api/admin/news",
    upload.fields([
      { name: "cover", maxCount: 1 },
      { name: "document", maxCount: 1 },
    ]),
    async (req, res) => {
      const data = newsSchema.parse(req.body),
        cover = await prepareUpload(req.files?.cover?.[0], "cover", config);
      const doc = req.files?.document?.[0]
        ? await prepareUpload(req.files.document[0], "news", config)
        : null;
      const ids = [];
      try {
        const coverId = await saveAsset(cover, "cover", req.user._id, config);
        ids.push(coverId);
        let document;
        if (doc && !doc.html) {
          document = await saveAsset(doc, "news", req.user._id, config);
          ids.push(document);
        }
        const news = await News.create({
          ...data,
          cover: coverId,
          document,
          html: doc?.html,
          format: !doc
            ? "image"
            : doc.html
              ? "docx"
              : doc.mime === "application/pdf"
                ? "pdf"
                : "image",
          publishedAt: data.published ? new Date() : null,
        });
        await audit(req.user._id, "news.created", news._id);
        res.status(201).json(newsView(news));
      } catch (e) {
        await Promise.all(ids.map(removeAsset));
        throw e;
      }
    },
  );
  app.patch("/api/admin/news/:id", async (req, res) => {
    if (typeof req.body.published !== "boolean")
      throw fail(400, "Choose a publication status.");
    const news = await News.findById(objectId(req.params.id));
    if (!news) throw fail(404, "Article not found.");
    news.published = req.body.published;
    if (news.published && !news.publishedAt) news.publishedAt = new Date();
    await news.save();
    await audit(req.user._id, "news.visibility", news._id);
    res.json(newsView(news));
  });
  app.delete("/api/admin/news/:id", async (req, res) => {
    const news = await News.findByIdAndDelete(objectId(req.params.id));
    if (!news) throw fail(404, "Article not found.");
    await removeAsset(news.cover);
    await removeAsset(news.document);
    await audit(req.user._id, "news.deleted", news._id);
    res.json({ message: "Article deleted." });
  });
  app.get("/api/admin/mail", async (req, res) => {
    res.json(
      await MailJob.find()
        .select("-encryptedPayload")
        .sort({ createdAt: -1 })
        .limit(50),
    );
  });
  app.post("/api/admin/mail/:id/retry", async (req, res) => {
    if (config.mailEnabled === false)
      throw fail(503, "Email delivery is currently unavailable.");
    const job = await MailJob.findOneAndUpdate(
      { _id: objectId(req.params.id), status: "failed" },
      { $set: { status: "queued", attempts: 0, nextAttempt: new Date() } },
    );
    if (!job) throw fail(400, "Only failed emails can be retried.");
    res.json({
      message:
        "Email queued again. For expired setup links, use Reset password on the member.",
    });
  });
  app.get("/api/admin/audit", async (req, res) =>
    res.json(
      await Audit.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("actor", "name"),
    ),
  );
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Endpoint not found." }),
  );
  app.get("/robots.txt", (req, res) =>
    res
      .type("text/plain")
      .send(
        `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /member\nDisallow: /login\nDisallow: /set-password\nDisallow: /forgot-password\nDisallow: /change-password\nSitemap: ${config.origin}/sitemap.xml\n`,
      ),
  );
  app.get("/sitemap.xml", async (req, res) => {
    const articles = await News.find({ published: true })
      .select("_id updatedAt")
      .sort({ updatedAt: -1 })
      .limit(1000)
      .lean();
    const paths = ["", "/about", "/join", "/join/careers", "/contact", "/subscribe"];
    const urls = [
      ...paths.map((url) => ({ url, updatedAt: null })),
      ...articles.map((article) => ({
        url: `/news/${article._id}`,
        updatedAt: article.updatedAt,
      })),
    ];
    const escapeXml = (value) =>
      String(value).replace(/[<>&'\"]/g, (character) =>
        ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '\"': "&quot;" })[character],
      );
    res
      .type("application/xml")
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls
          .map(
            ({ url, updatedAt }) =>
              `<url><loc>${escapeXml(`${config.origin}${url}`)}</loc>${updatedAt ? `<lastmod>${new Date(updatedAt).toISOString()}</lastmod>` : ""}</url>`,
          )
          .join("")}</urlset>`,
      );
  });
  const dist = path.resolve("dist");
  if (existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: "1h" }));
    app.get("/{*path}", (req, res) => {
      if (
        req.path.startsWith("/verify/") ||
        req.path.startsWith("/set-password") ||
        req.path.startsWith("/admin") ||
        req.path.startsWith("/member") ||
        req.path.startsWith("/login") ||
        req.path.startsWith("/forgot-password") ||
        req.path.startsWith("/change-password")
      )
        res.set("X-Robots-Tag", "noindex, nofollow");
      res
        .set("Cache-Control", "no-store")
        .sendFile(path.join(dist, "index.html"));
    });
  }
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.name === "ZodError")
      return res.status(400).json({
        error: error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      });
    if (error.code === 11000)
      return res
        .status(409)
        .json({ error: "An account with this email already exists." });
    if (error.name === "VersionError")
      return res.status(409).json({
        error:
          "This profile was updated by another request. Refresh and try again.",
      });
    if (error instanceof multer.MulterError)
      return res.status(400).json({
        error: "Upload rejected. Check the file count and size limits.",
      });
    if (error.type === "entity.too.large")
      return res.status(413).json({ error: "Request is too large." });
    if (error instanceof SyntaxError && error.status === 400)
      return res.status(400).json({ error: "Invalid request." });
    if (!error.status) console.error("Request failed:", error.name); // No request bodies, tokens or PII in logs.
    res.status(error.status || 500).json({
      error: error.status
        ? error.message
        : "Something went wrong. Please try again.",
    });
  });
  return app;
}
