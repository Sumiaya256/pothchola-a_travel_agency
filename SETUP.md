# Poth Chola backend

Node.js + Express. Database: Turso (hosted SQLite) online, a local file on your computer.

## Run it (Windows, Mac or Linux)

1. Install Node.js (LTS) from https://nodejs.org
2. Open a terminal in the project folder.
3. `npm install`
4. `npm run create-admin -- admin@pothchola.local "ChooseYourPassword"`
5. `npm start`
6. Open http://localhost:3000 (do not double-click the HTML files any more).

The database is `data/pothchola.db`. Delete it to start over.

## Forgot a password?

- In the website: Sign In, then "recover your password", then "Send Reset Code".
  The 6-digit code appears in the terminal running `npm start`.
- Or directly: `npm run reset-password -- you@example.com "NewPassword"`

## Tests

`npm test`

## Main API routes

| Area | Routes |
|---|---|
| Accounts | POST /api/auth/signup, login, logout, forgot, reset; GET /api/auth/me; PUT /api/profile |
| Packages | GET /api/packages; admin POST, PUT, DELETE /api/admin/packages |
| Bookings | POST /api/bookings; GET /api/bookings/mine; admin GET, PUT /api/admin/bookings |
| Reviews | GET, POST /api/reviews; PUT, DELETE /api/reviews/:id |
| FAQs | GET, POST /api/faqs; admin /api/admin/faqs |
| Partners | POST /api/partners/apply; admin /api/admin/partners |
| Users | admin GET, DELETE /api/admin/users |

## Deploy on Vercel

1. Push this folder to a new GitHub repository.
2. On vercel.com: Add New, Project, import the repository. Leave build settings as they are.
3. In the project, add the Turso database from Storage / Marketplace and connect it.
   This sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
4. Settings, Environment Variables: add `ADMIN_PASSWORD` (8 or more characters).
5. Redeploy, then sign in as `admin@pothchola.local` with that password.

Password reset codes appear in the Vercel project's runtime logs.

## Good to know

- Send reset codes by email or SMS before real customers use it.
- Payments are not verified automatically. The admin checks each Transaction ID,
  then confirms. "Online Banking" does not connect to a real gateway.
- Each booking takes one availability slot, however many people it has.
- Old accounts and bookings saved in the browser are not moved to the database.
