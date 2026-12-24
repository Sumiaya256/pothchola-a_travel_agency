// Database: Turso (hosted SQLite) when TURSO_DATABASE_URL is set, otherwise a local file.
const { createClient } = require("@libsql/client");
const fs = require("node:fs");
const path = require("node:path");

let url = process.env.TURSO_DATABASE_URL;
if (!url) {
  if (process.env.VERCEL) throw new Error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in the Vercel project settings.");
  const file = process.env.DB_FILE || path.join(__dirname, "..", "data", "pothchola.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  url = `file:${file}`;
}
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

const plain = (result) => result.rows.map((row) => Object.fromEntries(result.columns.map((c, i) => [c, row[i]])));
const helpers = (target) => ({
  all: async (sql, ...args) => plain(await target.execute({ sql, args })),
  get: async (sql, ...args) => plain(await target.execute({ sql, args }))[0],
  run: async (sql, ...args) => {
    const r = await target.execute({ sql, args });
    return { changes: r.rowsAffected, id: Number(r.lastInsertRowid ?? 0) };
  },
});

// Several statements that succeed or fail together.
async function transaction(work) {
  const tx = await client.transaction("write");
  try {
    const result = await work(helpers(tx));
    await tx.commit();
    return result;
  } finally {
    tx.close();
  }
}

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  mobile TEXT NOT NULL, nationality TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user'
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS reset_codes (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS packages (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, location TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  transport INTEGER NOT NULL, accommodation INTEGER NOT NULL, full_board INTEGER NOT NULL,
  availability INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  package_id INTEGER NOT NULL REFERENCES packages(id),
  people INTEGER NOT NULL, single_rooms INTEGER NOT NULL, double_rooms INTEGER NOT NULL, family_rooms INTEGER NOT NULL,
  transport_total INTEGER NOT NULL, full_board_total INTEGER NOT NULL, accommodation_total INTEGER NOT NULL, grand_total INTEGER NOT NULL,
  payment_method TEXT NOT NULL, transaction_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Pending',
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), text TEXT NOT NULL, updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL, answered INTEGER, answered_by TEXT
);
CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY, company TEXT NOT NULL, contact TEXT NOT NULL, email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL
);
`;

async function createSchema() {
  await client.executeMultiple(schema);
  // Added later: admin replies to reviews. Safe to run on an existing database.
  const columns = plain(await client.execute("PRAGMA table_info(reviews)")).map((c) => c.name);
  if (!columns.includes("reply")) {
    await client.execute("ALTER TABLE reviews ADD COLUMN reply TEXT NOT NULL DEFAULT ''").catch((e) => {
      if (!/duplicate column/i.test(e.message)) throw e;
    });
  }
}

module.exports = { ...helpers(client), transaction, createSchema };
