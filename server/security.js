import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { Session, User, Audit } from "./models.js";
const SESSION_IDLE_MS = 15 * 60 * 1000;
export const hash = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
export const randomToken = () => crypto.randomBytes(32).toString("hex");
export const fail = (status, message) =>
  Object.assign(new Error(message), { status });
export function encrypt(value, key) {
  const iv = crypto.randomBytes(12),
    cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([
    cipher.update(Buffer.isBuffer(value) ? value : Buffer.from(value)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}
export function decrypt(value, key) {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value, "base64");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    buffer.subarray(0, 12),
  );
  decipher.setAuthTag(buffer.subarray(12, 28));
  return Buffer.concat([
    decipher.update(buffer.subarray(28)),
    decipher.final(),
  ]);
}
export const passwordHash = (value) => bcrypt.hash(value, 12);
export const audit = (actor, action, target) =>
  Audit.create({ actor, action, target: String(target || "") });
export function memberView(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    alternateMobile: user.alternateMobile,
    bloodGroup: user.bloodGroup,
    address: user.address,
    city: user.city,
    state: user.state,
    pincode: user.pincode,
    desiredRole: user.desiredRole,
    designation: user.designation,
    role: user.role,
    status: user.status,
    memberId: user.memberId,
    mustChangePassword: user.mustChangePassword,
    showInHero: user.showInHero,
    aadhaarAdded: Boolean(user.aadhaarFile),
    photoUrl: user.photoFile
      ? `/api/members/${user.verificationId}/photo`
      : null,
    verificationId: user.verificationId,
    documentsSubmittedAt: user.documentsSubmittedAt,
    createdAt: user.createdAt,
  };
}
export function authTools(config) {
  const cookieName = config.production ? "__Host-session" : "session";
  const cookieOptions = {
    httpOnly: true,
    secure: config.production,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_IDLE_MS,
  };
  const csrfFor = (sid) =>
    crypto
      .createHmac("sha256", config.jwtSecret)
      .update(`csrf:${sid}`)
      .digest("hex");
  function issue(res, user, sid) {
    const token = jwt.sign({ sid, ver: user.tokenVersion }, config.jwtSecret, {
      subject: String(user._id),
      issuer: "seithi-thoon",
      audience: "seithi-thoon-web",
      expiresIn: "15m",
      algorithm: "HS256",
    });
    res.cookie(cookieName, token, cookieOptions);
  }
  async function createSession(res, user) {
    const sid = randomToken(),
      csrfToken = csrfFor(sid),
      now = new Date();
    await Session.create({
      _id: sid,
      userId: user._id,
      lastActivity: now,
      expiresAt: new Date(+now + SESSION_IDLE_MS),
      csrfHash: hash(csrfToken),
      version: user.tokenVersion,
    });
    issue(res, user, sid);
    return csrfToken;
  }
  async function authenticate(req, res, next) {
    try {
      const payload = jwt.verify(
        req.cookies[cookieName] || "",
        config.jwtSecret,
        {
          algorithms: ["HS256"],
          issuer: "seithi-thoon",
          audience: "seithi-thoon-web",
        },
      );
      const session = await Session.findById(payload.sid);
      if (
        !session ||
        +session.expiresAt < Date.now() ||
        Date.now() - +session.lastActivity >= SESSION_IDLE_MS
      )
        throw fail(401, "Your session expired. Please sign in again.");
      const user = await User.findById(payload.sub);
      if (
        !user ||
        !["active", "approved"].includes(user.status) ||
        user.tokenVersion !== payload.ver ||
        session.version !== payload.ver
      )
        throw fail(401, "Please sign in again.");
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        hash(req.get("X-CSRF-Token") || "") !== session.csrfHash
      )
        throw fail(403, "Invalid security token. Please sign in again.");
      req.user = user;
      req.session = session;
      if (
        user.mustChangePassword &&
        ![
          "/api/auth/me",
          "/api/auth/csrf",
          "/api/auth/change-password",
          "/api/auth/logout",
          "/api/auth/activity",
        ].includes(req.path)
      )
        throw fail(403, "Change your temporary password before continuing.");
      // Only requests explicitly triggered by interaction extend the idle window.
      if (req.get("X-User-Activity") === "1") {
        session.lastActivity = new Date();
        session.expiresAt = new Date(+session.lastActivity + SESSION_IDLE_MS);
        await session.save();
        issue(res, user, session._id);
      }
      next();
    } catch (error) {
      if (error.status === 403) return next(error);
      if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError" ||
        error.status === 401
      ) {
        res.clearCookie(cookieName, cookieOptions);
        return next(fail(401, "Your session expired. Please sign in again."));
      }
      next(error);
    }
  }
  return {
    authenticate,
    createSession,
    csrfFor,
    clear: (res) => res.clearCookie(cookieName, cookieOptions),
    admin: (req, res, next) =>
      req.user.role === "admin"
        ? next()
        : next(fail(403, "Administrator access required.")),
  };
}
