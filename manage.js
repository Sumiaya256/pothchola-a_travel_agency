// Command line tools (run from the backend folder):
//   npm run create-admin -- admin@pothchola.local "YourPassword"
//   npm run reset-password -- someone@example.com "NewPassword"
const db = require("./lib/db");
const { hashPassword } = require("./lib/auth");

const [command, rawEmail, password] = process.argv.slice(2);
const email = (rawEmail || "").trim().toLowerCase();

function fail(message) {
  console.error(message);
  process.exit(1);
}
if (!email || !password || password.length < 6) fail('Usage: npm run create-admin|reset-password -- <email> "<password, 6+ characters>"');

async function main() {
await db.createSchema();
const user = (await db.get("SELECT id FROM users WHERE email=?", email));

if (command === "create-admin") {
  if (user) (await db.run("UPDATE users SET role='admin', password_hash=? WHERE id=?", hashPassword(password), user.id));
  else (await db.run("INSERT INTO users (full_name,email,mobile,password_hash,role) VALUES ('Admin',?,'',?,'admin')", email, hashPassword(password)));
  console.log(`Admin ready: ${email}`);
} else if (command === "reset-password") {
  if (!user) fail(`No account found for ${email}`);
  (await db.run("UPDATE users SET password_hash=? WHERE id=?", hashPassword(password), user.id));
  (await db.run("DELETE FROM sessions WHERE user_id=?", user.id));
  console.log(`Password changed for ${email}`);
} else fail("Unknown command.");
}
main();
