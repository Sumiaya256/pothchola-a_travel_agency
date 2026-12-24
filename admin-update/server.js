// Poth Chola backend: REST API plus the website itself.
const express = require("express");
const path = require("node:path");
const crypto = require("node:crypto");
const db = require("./lib/db");
const { setup, ADMIN_EMAIL } = require("./lib/seed");
const auth = require("./lib/auth");
const { requireUser, requireAdmin } = auth;

const app = express();
app.set("trust proxy", 1);

// Prepare the database once; try again on the next request if it failed.
let ready;
const prepare = () => (ready ||= setup().catch((e) => { ready = undefined; throw e; }));
app.use(express.json({ limit: "50kb" }));
app.use("/api", async (req, res, next) => { await prepare(); next(); }, auth.loadUser);

// ---------- helpers ----------
class Problem extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const text = (v, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const emailOf = (v) => text(v, 200).toLowerCase();
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
function whole(v, label, min = 0, max = 1000000) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Problem(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}
function checkProfile({ fullName, email, mobile }) {
  if (fullName.length < 3) throw new Problem("Full name must be at least 3 characters.");
  if (!validEmail(email)) throw new Problem("Invalid email format.");
  if (mobile.replace(/\D/g, "").length < 10) throw new Problem("Mobile number must be at least 10 digits.");
}
function checkNewPassword(p) {
  if (typeof p !== "string" || p.length < 6 || p.length > 200) throw new Problem("Password must be at least 6 characters.");
}
const publicUser = (u) => ({
  userID: u.id, fullName: u.full_name, name: u.full_name, email: u.email,
  mobileNumber: u.mobile, nationality: u.nationality, role: u.role,
});

// Simple in-memory limit to slow down password guessing and spam.
const hits = new Map();
const limit = (max) => (req, res, next) => {
  const key = `${req.ip} ${req.path}`;
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (recent.length >= max) return res.status(429).json({ error: "Too many attempts. Try again in a few minutes." });
  hits.set(key, [...recent, now]);
  next();
};

// ---------- accounts ----------
app.post("/api/auth/signup", limit(20), async (req, res) => {
  const b = req.body || {};
  const u = { fullName: text(b.fullName, 100), email: emailOf(b.email), mobile: text(b.mobileNumber, 30), nationality: text(b.nationality, 60) };
  checkProfile(u);
  checkNewPassword(b.password);
  if (u.email === ADMIN_EMAIL || (await db.get("SELECT 1 FROM users WHERE email=?", u.email))) throw new Problem("Email already exists. Try signing in.", 409);
  const { id } = (await db.run("INSERT INTO users (full_name,email,mobile,nationality,password_hash) VALUES (?,?,?,?,?)", u.fullName, u.email, u.mobile, u.nationality, auth.hashPassword(b.password)));
  await auth.startSession(res, id);
  res.status(201).json(publicUser((await db.get("SELECT * FROM users WHERE id=?", id))));
});

app.post("/api/auth/login", limit(20), async (req, res) => {
  const user = (await db.get("SELECT * FROM users WHERE email=?", emailOf(req.body?.email)));
  if (!user || !auth.checkPassword(String(req.body?.password || ""), user.password_hash)) throw new Problem("Wrong email or password.", 401);
  await auth.startSession(res, user.id);
  res.json(publicUser(user));
});

app.post("/api/auth/logout", async (req, res) => { await auth.endSession(req, res); res.json({ ok: true }); });
app.get("/api/auth/me", async (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

// Step 1: ask for a code. No email service is set up, so the code is printed in the server terminal.
app.post("/api/auth/forgot", limit(5), async (req, res) => {
  const user = (await db.get("SELECT * FROM users WHERE email=?", emailOf(req.body?.email)));
  if (user) {
    const code = String(crypto.randomInt(100000, 1000000));
    (await db.run("INSERT OR REPLACE INTO reset_codes (user_id,code_hash,expires) VALUES (?,?,?)", user.id, auth.sha(code), Date.now() + 15 * 60 * 1000));
    console.log(`Password reset code for ${user.email}: ${code} (valid 15 minutes)`);
  }
  res.json({ message: "If that account exists, a reset code has been created." });
});

// Step 2: use the code to set a new password.
app.post("/api/auth/reset", limit(10), async (req, res) => {
  checkNewPassword(req.body?.password);
  const user = (await db.get("SELECT * FROM users WHERE email=?", emailOf(req.body?.email)));
  const row = user && (await db.get("SELECT * FROM reset_codes WHERE user_id=?", user.id));
  if (!row || row.expires < Date.now() || row.attempts >= 5) throw new Problem("Invalid or expired code.");
  if (row.code_hash !== auth.sha(text(req.body.code, 10))) {
    (await db.run("UPDATE reset_codes SET attempts=attempts+1 WHERE user_id=?", user.id));
    throw new Problem("Invalid or expired code.");
  }
  (await db.run("UPDATE users SET password_hash=? WHERE id=?", auth.hashPassword(req.body.password), user.id));
  (await db.run("DELETE FROM reset_codes WHERE user_id=?", user.id));
  (await db.run("DELETE FROM sessions WHERE user_id=?", user.id));
  res.json({ ok: true });
});

app.put("/api/profile", requireUser, async (req, res) => {
  const b = req.body || {};
  const u = { fullName: text(b.fullName, 100), email: emailOf(b.email), mobile: text(b.mobileNumber, 30), nationality: text(b.nationality, 60) };
  checkProfile(u);
  if ((u.email === ADMIN_EMAIL && req.user.role !== "admin") || (await db.get("SELECT 1 FROM users WHERE email=? AND id<>?", u.email, req.user.id))) throw new Problem("That email is already used.", 409);
  (await db.run("UPDATE users SET full_name=?,email=?,mobile=?,nationality=? WHERE id=?", u.fullName, u.email, u.mobile, u.nationality, req.user.id));
  res.json(publicUser((await db.get("SELECT * FROM users WHERE id=?", req.user.id))));
});

// ---------- packages ----------
const packageColumns = `id AS packageID, name AS packageName, location, image, description,
  transport AS transportCost, accommodation AS accommodationCost, full_board AS fullBoardCost, availability`;
app.get("/api/packages", async (req, res) => res.json((await db.all(`SELECT ${packageColumns} FROM packages WHERE active=1 ORDER BY id`))));

function packageValues(b = {}) {
  const name = text(b.packageName, 50), location = text(b.location, 80);
  if (!name || !location) throw new Problem("Location and package name are required.");
  return [name, location, text(b.image, 300), text(b.description, 500),
    whole(b.transportCost, "Transport cost"), whole(b.accommodationCost, "Accommodation cost"),
    whole(b.fullBoardCost, "Full board cost"), whole(b.availability, "Availability")];
}
app.post("/api/admin/packages", requireAdmin, async (req, res) => {
  const r = (await db.run("INSERT INTO packages (name,location,image,description,transport,accommodation,full_board,availability) VALUES (?,?,?,?,?,?,?,?)", ...packageValues(req.body)));
  res.status(201).json({ packageID: r.id });
});
app.put("/api/admin/packages/:id", requireAdmin, async (req, res) => {
  const r = (await db.run("UPDATE packages SET name=?,location=?,image=?,description=?,transport=?,accommodation=?,full_board=?,availability=? WHERE id=? AND active=1", ...packageValues(req.body), req.params.id));
  if (!r.changes) throw new Problem("Package not found.", 404);
  res.json({ ok: true });
});
// Packages are hidden, not erased, so old bookings keep their details.
app.delete("/api/admin/packages/:id", requireAdmin, async (req, res) => {
  (await db.run("UPDATE packages SET active=0 WHERE id=?", req.params.id));
  res.json({ ok: true });
});

// ---------- bookings ----------
function bookingJson(r) {
  return {
    id: r.id, packageID: r.package_id, packageName: r.package_name, location: r.location, image: r.image,
    people: r.people, rooms: { single: r.single_rooms, double: r.double_rooms, family: r.family_rooms },
    totals: { transport: r.transport_total, fullBoard: r.full_board_total, accommodation: r.accommodation_total, grand: r.grand_total },
    paymentMethod: r.payment_method, transactionId: r.transaction_id, status: r.status, time: r.created,
    customer: r.full_name, email: r.email, mobile: r.mobile, nationality: r.nationality,
  };
}
const bookingQuery = `SELECT b.*, p.name AS package_name, p.location, p.image, u.full_name, u.email, u.mobile, u.nationality
  FROM bookings b JOIN packages p ON p.id=b.package_id JOIN users u ON u.id=b.user_id`;

app.post("/api/bookings", requireUser, async (req, res) => {
  const b = req.body || {};
  const people = whole(b.people, "People", 1, 100);
  const single = whole(b.rooms?.single, "Single rooms", 0, 50);
  const double = whole(b.rooms?.double, "Double rooms", 0, 50);
  const family = whole(b.rooms?.family, "Family rooms", 0, 50);
  if (single + double + family === 0) throw new Problem("Please select at least one room.");
  if (people < single + 2 * double + 3 * family || people > single + 2 * double + 4 * family) throw new Problem("Number of people does not fit the selected rooms.");

  const method = text(b.paymentMethod, 30);
  if (!["bKash", "Nagad", "Online Banking"].includes(method)) throw new Problem("Choose a payment method.");
  const trx = method === "Online Banking" ? "N/A" : text(b.transactionId, 40);
  if (method !== "Online Banking") {
    if (trx.length < 8 || trx.length > 15) throw new Problem("Please enter a valid Transaction ID.");
    if ((await db.get("SELECT 1 FROM bookings WHERE payment_method=? AND transaction_id=?", method, trx))) throw new Problem("This Transaction ID was already used.", 409);
  }

  const pkg = (await db.get("SELECT * FROM packages WHERE id=? AND active=1", whole(b.packageID, "Package", 1, Number.MAX_SAFE_INTEGER)));
  if (!pkg) throw new Problem("Package not found.", 404);

  // Totals are worked out here, never taken from the browser.
  const transport = pkg.transport * people;
  const fullBoard = pkg.full_board * people;
  const accommodation = Math.round(pkg.accommodation * (single + 1.5 * double + 2.25 * family));

  const id = await db.transaction(async (tx) => {
    // One availability slot per booking.
    if (!(await tx.run("UPDATE packages SET availability=availability-1 WHERE id=? AND availability>0", pkg.id)).changes) throw new Problem("Sorry, this package is sold out.", 409);
    return (await tx.run(`INSERT INTO bookings (user_id,package_id,people,single_rooms,double_rooms,family_rooms,
      transport_total,full_board_total,accommodation_total,grand_total,payment_method,transaction_id,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      req.user.id, pkg.id, people, single, double, family, transport, fullBoard, accommodation, transport + fullBoard + accommodation, method, trx, Date.now())).id;
  });
  res.status(201).json(bookingJson((await db.get(`${bookingQuery} WHERE b.id=?`, id))));
});
app.get("/api/bookings/mine", requireUser, async (req, res) =>
  res.json((await db.all(`${bookingQuery} WHERE b.user_id=? ORDER BY b.created DESC`, req.user.id)).map(bookingJson)));
app.get("/api/admin/bookings", requireAdmin, async (req, res) =>
  res.json((await db.all(`${bookingQuery} ORDER BY b.created DESC`)).map(bookingJson)));
app.put("/api/admin/bookings/:id", requireAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!["Confirmed", "Cancelled"].includes(status)) throw new Problem("Status must be Confirmed or Cancelled.");
  const booking = (await db.get("SELECT * FROM bookings WHERE id=?", req.params.id));
  if (!booking) throw new Problem("Booking not found.", 404);
  if (booking.status === "Cancelled") throw new Problem("This booking is already cancelled.", 409);
  (await db.run("UPDATE bookings SET status=? WHERE id=?", status, booking.id));
  if (status === "Cancelled") (await db.run("UPDATE packages SET availability=availability+1 WHERE id=?", booking.package_id));
  res.json({ ok: true });
});

// ---------- reviews ----------
app.get("/api/reviews", async (req, res) => {
  const rows = (await db.all("SELECT r.*, u.full_name FROM reviews r JOIN users u ON u.id=r.user_id ORDER BY r.updated DESC"));
  res.json(rows.map((r) => ({ id: r.id, rating: r.rating, text: r.text, reply: r.reply, name: r.full_name, date: r.updated, mine: r.user_id === req.user?.id })));
});
function reviewValues(b = {}) {
  const body = text(b.text, 1000);
  if (!body) throw new Problem("Please write a review.");
  return [whole(b.rating, "Rating", 1, 5), body];
}
app.post("/api/reviews", requireUser, async (req, res) => {
  const values = reviewValues(req.body);
  if ((await db.get("SELECT 1 FROM reviews WHERE user_id=?", req.user.id))) throw new Problem("You already have a review. Please edit it instead.", 409);
  (await db.run("INSERT INTO reviews (rating,text,user_id,updated) VALUES (?,?,?,?)", ...values, req.user.id, Date.now()));
  res.status(201).json({ ok: true });
});
app.put("/api/reviews/:id", requireUser, async (req, res) => {
  const r = (await db.run("UPDATE reviews SET rating=?,text=?,reply='',updated=? WHERE id=? AND user_id=?", ...reviewValues(req.body), Date.now(), req.params.id, req.user.id));
  if (!r.changes) throw new Problem("Review not found.", 404);
  res.json({ ok: true });
});
app.delete("/api/reviews/:id", requireUser, async (req, res) => {
  const r = (await db.run("DELETE FROM reviews WHERE id=? AND (user_id=? OR ?='admin')", req.params.id, req.user.id, req.user.role));
  if (!r.changes) throw new Problem("Review not found.", 404);
  res.json({ ok: true });
});
app.put("/api/admin/reviews/:id/reply", requireAdmin, async (req, res) => {
  const r = await db.run("UPDATE reviews SET reply=? WHERE id=?", text(req.body?.reply, 1000), req.params.id);
  if (!r.changes) throw new Problem("Review not found.", 404);
  res.json({ ok: true });
});
app.delete("/api/admin/reviews", requireAdmin, async (req, res) => { await db.run("DELETE FROM reviews"); res.json({ ok: true }); });

// ---------- FAQs ----------
const faqJson = (f) => ({ id: f.id, question: f.question, answer: f.answer, name: f.name, time: f.created, answeredAt: f.answered, answeredBy: f.answered_by });
app.get("/api/faqs", async (req, res) => res.json((await db.all("SELECT * FROM faqs ORDER BY id")).map(faqJson)));
app.post("/api/faqs", limit(10), async (req, res) => {
  const question = text(req.body?.question, 500);
  if (!question) throw new Problem("Please type a question.");
  (await db.run("INSERT INTO faqs (question,name,email,created) VALUES (?,?,?,?)", question, text(req.body.name, 100), emailOf(req.body.email), Date.now()));
  res.status(201).json({ ok: true });
});
app.get("/api/admin/faqs", requireAdmin, async (req, res) => res.json((await db.all("SELECT * FROM faqs")).map((f) => ({ ...faqJson(f), email: f.email }))));
app.put("/api/admin/faqs/:id", requireAdmin, async (req, res) => {
  const answer = text(req.body?.answer);
  (await db.run("UPDATE faqs SET answer=?,answered=?,answered_by=? WHERE id=?", answer, answer ? Date.now() : null, answer ? text(req.body.answeredBy, 100) || "Admin" : null, req.params.id));
  res.json({ ok: true });
});
app.delete("/api/admin/faqs/:id", requireAdmin, async (req, res) => { (await db.run("DELETE FROM faqs WHERE id=?", req.params.id)); res.json({ ok: true }); });

// ---------- partners ----------
function partnerValues(b = {}) {
  const company = text(b.company, 150), contact = text(b.contact, 100), email = emailOf(b.email);
  if (!company || !contact || !validEmail(email)) throw new Problem("Company, contact and a valid email are required.");
  return [company, contact, email, text(b.phone, 30), text(b.service, 200), text(b.location, 100), text(b.notes)];
}
const addPartner = async (body, status) =>
  (await db.run("INSERT INTO partners (company,contact,email,phone,service,location,notes,status,created) VALUES (?,?,?,?,?,?,?,?,?)", ...partnerValues(body), status, Date.now()));
app.post("/api/partners/apply", limit(10), async (req, res) => { await addPartner(req.body, "pending"); res.status(201).json({ ok: true }); });
app.get("/api/admin/partners", requireAdmin, async (req, res) => res.json((await db.all("SELECT * FROM partners ORDER BY id DESC"))));
app.post("/api/admin/partners", requireAdmin, async (req, res) => { await addPartner(req.body, "approved"); res.status(201).json({ ok: true }); });
app.put("/api/admin/partners/:id", requireAdmin, async (req, res) => {
  (await db.run("UPDATE partners SET company=?,contact=?,email=?,phone=?,service=?,location=?,notes=? WHERE id=?", ...partnerValues(req.body), req.params.id));
  res.json({ ok: true });
});
app.put("/api/admin/partners/:id/status", requireAdmin, async (req, res) => {
  if (!["approved", "rejected"].includes(req.body?.status)) throw new Problem("Invalid status.");
  (await db.run("UPDATE partners SET status=? WHERE id=?", req.body.status, req.params.id));
  res.json({ ok: true });
});
app.delete("/api/admin/partners/:id", requireAdmin, async (req, res) => { (await db.run("DELETE FROM partners WHERE id=?", req.params.id)); res.json({ ok: true }); });

// ---------- users (admin) ----------
app.get("/api/admin/users", requireAdmin, async (req, res) => res.json((await db.all("SELECT * FROM users ORDER BY id")).map(publicUser)));
app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw new Problem("You cannot delete your own account.");
  // Give back the slots held by this user's active bookings.
  (await db.run(`UPDATE packages SET availability=availability+(SELECT COUNT(*) FROM bookings WHERE package_id=packages.id AND user_id=? AND status<>'Cancelled')`, req.params.id));
  for (const table of ["sessions", "reset_codes", "bookings", "reviews"]) {
    (await db.run(`DELETE FROM ${table} WHERE user_id=?`, req.params.id));
  }
  (await db.run("DELETE FROM users WHERE id=?", req.params.id));
  res.json({ ok: true });
});

app.use("/api", async (req, res) => res.status(404).json({ error: "Not found." }));

// ---------- website ----------
// On Vercel the files in public/ are served by the CDN; this line is for your own computer.
app.use(express.static(path.join(__dirname, "public")));
app.get("/", (req, res) => res.redirect("/index.html"));

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? "Something went wrong." : err.message });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Poth Chola is running at http://localhost:${port}`));
}
module.exports = app;
