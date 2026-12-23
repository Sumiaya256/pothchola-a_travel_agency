// Creates the tables, the starting packages and FAQs, and the first admin.
const db = require("./db");
const { hashPassword } = require("./auth");

const ADMIN_EMAIL = "admin@pothchola.local";

const packages = [
  [1,"Basic","Cox's Bazar","images/coxsbazar.jpg","Budget beach trip",700,1000,1800,10],
  [2,"Standard","Cox's Bazar","images/coxsbazar.jpg","Comfort beach hotel + activities",900,1600,2000,12],
  [3,"Premium","Cox's Bazar","images/coxsbazar.jpg","Luxury beach resort experience",1200,2000,2300,10],
  [4,"Basic","Sylhet","images/sylhet.jpg","Budget tea garden tour",500,800,1300,20],
  [5,"Standard","Sylhet","images/sylhet.jpg","Comfort tea garden experience",700,1000,1500,15],
  [6,"Premium","Sylhet","images/sylhet.jpg","Luxury Sylhet resort stay",900,1200,1700,10],
  [7,"Basic","Bandarban","images/bandarbann.jpg","Budget hill trip",500,800,1200,20],
  [8,"Standard","Bandarban","images/bandarbann.jpg","Comfort hill tour",700,1000,1500,15],
  [9,"Premium","Bandarban","images/bandarbann.jpg","Luxury hill resort",900,1200,1700,18],
  [10,"Basic","Rangamati","images/rangamatii.jpg","Budget lake tour",300,800,900,10],
  [11,"Standard","Rangamati","images/rangamatii.jpg","Comfort lake stay",400,900,1200,15],
  [12,"Premium","Rangamati","images/rangamatii.jpg","Luxury lake resort",500,1100,1400,5],
  [13,"Basic","Tanguar Haor","images/tanguar.jpg","Budget haor boat tour",700,900,1800,18],
  [14,"Standard","Tanguar Haor","images/tanguar.jpg","Comfort haor experience",900,1300,2000,12],
  [15,"Premium","Tanguar Haor","images/tanguar.jpg","Luxury haor cruise & stay",1000,1700,2200,7]
];

const faqs = [
  [
    "What’s included in the package price?",
    "Transport (per tier), accommodation (room-type based), and full board. Activities vary by tier; the total shows live on each package."
  ],
  [
    "Can I choose room types?",
    "Yes. Single (1 person), Double (2 persons), or Family (3–4 persons). Double is 1.5× Single; Family is 2.25× Single."
  ],
  [
    "Are packages fixed or customizable?",
    "Core inclusions are fixed for clarity, but you can contact support to add extras like specific activities or timing tweaks."
  ],
  [
    "Is transport air-conditioned?",
    "Yes for Standard and Premium by default. Basic may vary by destination; details are visible on each package."
  ],
  [
    "What’s your refund/cancellation policy?",
    "Free cancellation up to 7 days before start; 50% refund up to 48 hours; within 48 hours non-refundable (destination-dependent)."
  ],
  [
    "Is online payment secure?",
    "We use standard encrypted storage for user data and verified gateways (no card details stored on our servers)."
  ],
  [
    "Are accommodations family-friendly?",
    "Yes. Family rooms fit 3–4 persons. We partner with verified hotels/resorts at each destination."
  ],
  [
    "How do I contact support?",
    "Use the Sign In page or the Profile page to message us, or email support@pothchola.local (demo)."
  ]
];

async function setup() {
  await db.createSchema();
  if (!(await db.get("SELECT 1 FROM packages"))) {
    for (const p of packages) {
      await db.run("INSERT OR IGNORE INTO packages (id,name,location,image,description,transport,accommodation,full_board,availability) VALUES (?,?,?,?,?,?,?,?,?)", ...p);
    }
  }
  if (!(await db.get("SELECT 1 FROM faqs"))) {
    for (const [i, [q, a]] of faqs.entries()) {
      await db.run("INSERT OR IGNORE INTO faqs (id,question,answer,name,created) VALUES (?,?,?,'Pothchola Team',?)", i + 1, q, a, Date.now());
    }
  }
  // The admin password comes from the ADMIN_PASSWORD setting, never from the code.
  const password = process.env.ADMIN_PASSWORD;
  if (password && password.length >= 8 && !(await db.get("SELECT 1 FROM users WHERE email=? AND role='admin'", ADMIN_EMAIL))) {
    await db.run(`INSERT INTO users (full_name,email,mobile,password_hash,role) VALUES ('Admin',?,'',?,'admin')
      ON CONFLICT(email) DO UPDATE SET role='admin', password_hash=excluded.password_hash`, ADMIN_EMAIL, hashPassword(password));
  }
}

module.exports = { setup, ADMIN_EMAIL };
