// Run with: npm test
const test = require("node:test");
const assert = require("node:assert");
process.env.DB_FILE = require("node:path").join(require("node:os").tmpdir(), `pc-test-${process.pid}.db`);
const app = require("./server");
const db = require("./lib/db");
const { hashPassword } = require("./lib/auth");

test("the whole API flow", async (t) => {
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}/api`;
  const client = () => {
    let cookie = "";
    return async (method, path, body) => {
      const res = await fetch(base + path, { method, headers: { "Content-Type": "application/json", cookie }, body: body && JSON.stringify(body) });
      if (res.headers.get("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0];
      return { status: res.status, body: await res.json() };
    };
  };
  const guest = client(), user = client(), admin = client();
  await guest("GET", "/packages"); // creates the tables
  const account = { fullName: "Test User", email: "t@example.com", mobileNumber: "01700000000", password: "secret1" };

  assert.equal((await user("POST", "/auth/signup", account)).status, 201);
  assert.equal((await user("GET", "/auth/me")).body.user.email, "t@example.com");
  assert.equal((await user("GET", "/admin/users")).status, 403);
  assert.equal((await guest("POST", "/bookings", {})).status, 401);

  const order = { packageID: 1, people: 2, rooms: { single: 0, double: 1, family: 0 }, paymentMethod: "bKash", transactionId: "ABCD123456" };
  const booking = await user("POST", "/bookings", { ...order, totals: { grand: 1 } });
  assert.equal(booking.body.totals.grand, 2 * 700 + 2 * 1800 + 1500);
  assert.equal(booking.body.status, "Pending");
  assert.equal((await user("POST", "/bookings", order)).status, 409);
  assert.equal((await user("POST", "/bookings", { ...order, people: 9 })).status, 400);
  assert.equal((await guest("GET", "/packages")).body[0].availability, 9);

  (await db.run("INSERT INTO users (full_name,email,mobile,password_hash,role) VALUES ('Admin','a@example.com','',?,'admin')", hashPassword("adminpass")));
  await admin("POST", "/auth/login", { email: "a@example.com", password: "adminpass" });
  assert.equal((await admin("PUT", `/admin/bookings/${booking.body.id}`, { status: "Cancelled" })).status, 200);
  assert.equal((await guest("GET", "/packages")).body[0].availability, 10);

  assert.equal((await user("POST", "/reviews", { rating: 5, text: "Great" })).status, 201);
  const review = (await guest("GET", "/reviews")).body[0];
  assert.equal((await user("PUT", `/admin/reviews/${review.id}/reply`, { reply: "x" })).status, 403);
  assert.equal((await admin("PUT", `/admin/reviews/${review.id}/reply`, { reply: "Thank you" })).status, 200);
  assert.equal((await guest("GET", "/reviews")).body[0].reply, "Thank you");
  assert.ok((await admin("GET", "/admin/bookings")).body[0].mobile);
  assert.equal((await guest("POST", "/faqs", { question: "Hi?", email: "q@example.com" })).status, 201);
  assert.ok(!JSON.stringify((await guest("GET", "/faqs")).body).includes("q@example.com"));
  assert.equal((await guest("POST", "/partners/apply", { company: "Hotel", contact: "Rahim", email: "h@example.com" })).status, 201);
  assert.equal((await admin("GET", "/admin/partners")).body[0].status, "pending");

  // forgotten password
  let code;
  const log = console.log;
  console.log = (m) => (code = /: (\d{6})/.exec(m)?.[1] || code);
  await guest("POST", "/auth/forgot", { email: account.email });
  console.log = log;
  assert.equal((await guest("POST", "/auth/reset", { email: account.email, code: "000000", password: "newpass1" })).status, 400);
  assert.equal((await guest("POST", "/auth/reset", { email: account.email, code, password: "newpass1" })).status, 200);
  assert.equal((await user("GET", "/auth/me")).body.user, null);
  assert.equal((await user("POST", "/auth/login", { email: account.email, password: "newpass1" })).status, 200);
  assert.equal((await admin("DELETE", "/admin/users/1")).status, 200);
});
