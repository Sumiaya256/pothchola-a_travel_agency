// Password hashing, sessions and access control.
const crypto = require("node:crypto");
const db = require("./db");

const WEEK = 7 * 24 * 3600 * 1000;
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString("hex")}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;
}
function checkPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const actual = crypto.scryptSync(password, Buffer.from(salt, "hex"), 64);
  return crypto.timingSafeEqual(actual, Buffer.from(hash, "hex"));
}

function cookieToken(req) {
  return /(?:^|;\s*)sid=([a-f0-9]+)/.exec(req.headers.cookie || "")?.[1];
}
const cookieOptions = () => ({ httpOnly: true, sameSite: "lax", secure: Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production" });

async function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  (await db.run("INSERT INTO sessions (token_hash,user_id,expires) VALUES (?,?,?)", sha(token), userId, Date.now() + WEEK));
  res.cookie("sid", token, { ...cookieOptions(), maxAge: WEEK });
}
async function endSession(req, res) {
  const token = cookieToken(req);
  if (token) (await db.run("DELETE FROM sessions WHERE token_hash=?", sha(token)));
  res.clearCookie("sid", cookieOptions());
}

async function loadUser(req, res, next) {
  const token = cookieToken(req);
  req.user = token
    ? (await db.get("SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?", sha(token), Date.now()))
    : undefined;
  next();
}
const requireUser = (req, res, next) => (req.user ? next() : res.status(401).json({ error: "Please sign in first." }));
const requireAdmin = (req, res, next) => (req.user?.role === "admin" ? next() : res.status(403).json({ error: "Admin access only." }));

module.exports = { sha, hashPassword, checkPassword, startSession, endSession, loadUser, requireUser, requireAdmin };
