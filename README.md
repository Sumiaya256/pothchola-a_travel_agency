# Pothchola: A Travel Agency

A web platform for browsing and booking three-day travel packages across Bangladesh: Cox's Bazar, Sylhet, Bandarban, Rangamati and Tanguar Haor.

**Live site:** https://pothchola-a-travel-agency.vercel.app/

![Home page](docs/screenshots/home.jpg)

## Contents

- [About the project](#about-the-project)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tools and technologies](#tools-and-technologies)
- [Project structure](#project-structure)
- [Run it on your computer](#run-it-on-your-computer)
- [Deploy on Vercel](#deploy-on-vercel)
- [Environment variables](#environment-variables)
- [Using the site](#using-the-site)
- [API reference](#api-reference)
- [Database](#database)
- [Pricing rules](#pricing-rules)
- [Security](#security)
- [Testing](#testing)
- [Current limitations](#current-limitations)
- [Future work](#future-work)
- [Troubleshooting](#troubleshooting)
- [Team](#team)

## About the project

Pothchola was built for CSE 347 (Information System Analysis and Design). Travellers can compare Basic, Standard and Premium packages, see the full price before paying, and follow the status of their bookings. Admins manage packages, bookings, users, reviews, questions and partners.

The first version kept all data in the browser. This version adds a server and a shared database, so every visitor sees the same data.

## Features

**Travellers**
- Create an account, sign in and reset a forgotten password with a code
- Browse packages for five destinations in three levels
- Choose people and room types, with a live price total
- Send a booking with a bKash or Nagad transaction ID, or by bank transfer
- Print a booking receipt and follow booking status in the profile
- Write, edit and delete one review
- Read FAQs and ask questions

**Partners**
- Apply to join as an accommodation, transport or food provider

**Admin**
- Add, edit and remove packages and availability
- Confirm or cancel bookings
- Answer or delete questions
- Delete users and reviews
- Approve, reject, add and edit partners

## Screenshots

| Packages | Booking |
|---|---|
| ![Packages](docs/screenshots/packages.jpg) | ![Booking](docs/screenshots/booking.jpg) |

![Admin dashboard](docs/screenshots/admin.jpg)

## Tools and technologies

| Area | Used |
|---|---|
| Frontend | HTML, CSS, JavaScript (no framework) |
| Backend | Node.js, Express 5 |
| Database | Turso (libSQL, SQLite compatible); a local SQLite file for development |
| Database client | `@libsql/client` |
| Authentication | `scrypt` password hashing and cookie sessions (Node `crypto`) |
| Testing | Node's built-in test runner |
| Hosting | Vercel |
| Version control | Git and GitHub |
| Fonts | Baloo Da 2 and Hind Siliguri, served from the project |
| Design documents | draw.io use case and activity diagrams (in `Documents/`) |
| AI assistance | Claude (backend, redesign and documentation) |

## Project structure

```
├── public/            Website (served to the browser)
│   ├── *.html         Pages
│   ├── *.js           Page scripts
│   ├── layout.js      Shared header and footer
│   ├── api.js         Shared helpers for calling the API
│   ├── site.css       All styles
│   ├── images/        Destination photos
│   └── fonts/
├── lib/
│   ├── db.js          Database connection and tables
│   ├── auth.js        Passwords, sessions and access control
│   └── seed.js        Starting packages, FAQs and first admin
├── server.js          Express app and API routes
├── manage.js          Command line tool for admins and passwords
├── api.test.js        API test
├── Documents/         Proposal and diagrams
└── docs/screenshots/
```

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer and Git.

```bash
git clone https://github.com/Sumiaya256/pothchola-a_travel_agency.git
cd pothchola-a_travel_agency
npm install
npm run create-admin -- admin@pothchola.local "ChooseYourPassword"
npm start
```

Open http://localhost:3000. Do not open the HTML files directly, because they need the server.

No database setup is needed: a file is created at `data/pothchola.db`. Delete it to start over.

## Deploy on Vercel

1. Push the project to GitHub.
2. On [vercel.com](https://vercel.com), choose **Add New → Project** and import the repository. Keep the default build settings.
3. In the project, open **Storage**, add **Turso** and connect it. Leave the variable prefix empty if possible.
4. In **Settings → Environment Variables**, check that the names below exist and add `ADMIN_PASSWORD`.
5. Redeploy from the **Deployments** tab.

Later pushes to GitHub redeploy the site.

## Environment variables

| Name | Needed | Purpose |
|---|---|---|
| `TURSO_DATABASE_URL` | On Vercel | Database address, starts with `libsql://` |
| `TURSO_AUTH_TOKEN` | On Vercel | Database access token |
| `ADMIN_PASSWORD` | On Vercel | Password for the first admin, 8 or more characters |
| `PORT` | No | Local port, default 3000 |
| `DB_FILE` | No | Another location for the local database file |

The server does not read `.env` files by itself. Never commit passwords or tokens.

## Using the site

**Traveller:** create an account, open **Packages**, pick a level, choose rooms, pay and send the booking. It stays **Pending** until an admin confirms it.

**Admin:** sign in as `admin@pothchola.local` and open **Admin**. There is no default password.

**Forgotten password**
1. On the sign-in page choose **Forgot your password?** and send a reset code.
2. The 6-digit code is written to the server terminal, or to the **Logs** tab on Vercel. It is valid for 15 minutes.

On your own computer you can also run `npm run reset-password -- you@example.com "NewPassword"`.

Changing `ADMIN_PASSWORD` does not change an admin password that already exists.

## API reference

All routes start with `/api` and use JSON.

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/auth/signup` | Public | Create an account |
| POST | `/auth/login` | Public | Sign in |
| POST | `/auth/logout` | Public | Sign out |
| GET | `/auth/me` | Public | Who is signed in |
| POST | `/auth/forgot` | Public | Create a reset code |
| POST | `/auth/reset` | Public | Set a new password with the code |
| PUT | `/profile` | User | Update profile |
| GET | `/packages` | Public | List packages |
| POST | `/admin/packages` | Admin | Add a package |
| PUT, DELETE | `/admin/packages/:id` | Admin | Edit or remove a package |
| POST | `/bookings` | User | Make a booking |
| GET | `/bookings/mine` | User | My bookings |
| GET | `/admin/bookings` | Admin | All bookings |
| PUT | `/admin/bookings/:id` | Admin | Confirm or cancel |
| GET | `/reviews` | Public | List reviews |
| POST | `/reviews` | User | Write a review |
| PUT | `/reviews/:id` | Owner | Edit a review |
| DELETE | `/reviews/:id` | Owner or admin | Delete a review |
| DELETE | `/admin/reviews` | Admin | Delete all reviews |
| GET, POST | `/faqs` | Public | List or ask questions |
| GET | `/admin/faqs` | Admin | Questions with contact emails |
| PUT, DELETE | `/admin/faqs/:id` | Admin | Answer or delete |
| POST | `/partners/apply` | Public | Partnership application |
| GET, POST | `/admin/partners` | Admin | List or add partners |
| PUT, DELETE | `/admin/partners/:id` | Admin | Edit or delete |
| PUT | `/admin/partners/:id/status` | Admin | Approve or reject |
| GET | `/admin/users` | Admin | List users |
| DELETE | `/admin/users/:id` | Admin | Delete a user |

## Database

Tables are created on the first API request.

| Table | Holds |
|---|---|
| `users` | Accounts and roles |
| `sessions` | Signed-in sessions (7 days) |
| `reset_codes` | Password reset codes |
| `packages` | Destinations, levels, prices and availability |
| `bookings` | Rooms, totals, payment details and status |
| `reviews` | One review per user |
| `faqs` | Questions and answers |
| `partners` | Applications and partners |

## Pricing rules

- Transport and meals are charged per person.
- Rooms are charged per room: single is the base price, double is 1.5 times, family is 2.25 times.
- A single room holds 1 person, a double 2, and a family room 3 to 4.
- Each booking takes one availability slot. Cancelling returns it.
- Totals are calculated on the server, so they cannot be changed from the browser.

## Security

- Passwords are stored as salted `scrypt` hashes.
- Sessions use `HttpOnly`, `SameSite=Lax` cookies, marked `Secure` on Vercel.
- Admin routes are checked on the server.
- Sign-in, reset and public forms have basic rate limits. These are kept in memory, so they are weak on serverless hosting.

## Testing

```bash
npm test
```

One end-to-end API test covers sign-up, access control, booking totals, cancellation, reviews, FAQ privacy, partner applications, password reset and user deletion.

## Current limitations

- Payments are not verified automatically, and there is no payment gateway.
- The bKash and Nagad merchant numbers in `public/payment.html` are placeholders.
- No email or SMS, so reset codes must be read from the server logs.
- Trips have no travel date selection.
- Reviews are for the whole service, not for one package, and do not require a booking.
- There is one admin role; no separate customer service or partner accounts.
- Personal details other than passwords are not encrypted by the application.
- The performance, uptime and backup targets in the project report have not been tested or set up.

## Future work

**Next**
- Connect bKash, Nagad and card payment gateways
- Send reset codes and booking confirmations by email or SMS
- Add travel dates and availability for each date
- Alert admins about new bookings

**Later**
- Search, filters and side-by-side package comparison
- Reviews for each package from confirmed bookings, with moderation
- Customer service, manager and partner accounts
- Bangla and English language switch
- Destination maps and larger group booking
- Customer support chat
- Database backups, stronger rate limiting and more tests

## Troubleshooting

| Problem | What to do |
|---|---|
| "Failed to fetch" | Run `npm start` and open http://localhost:3000, not the HTML file |
| "Set TURSO_DATABASE_URL..." in logs | Add that exact variable name, then redeploy |
| 401 or Unauthorized from the database | Create a new token for the database in your URL |
| A new variable has no effect | Redeploy |
| Cannot sign in as admin | Use `admin@pothchola.local`; check `ADMIN_PASSWORD` was set before the first request |

## Team

- Sumiaya Sharif
- Ohiduzzaman Rayhan
- Tonima Islam Lamia
- Afrina Alam Lamia

Course instructor: Md Sabbir Hossain, CSE 347, Section 6.
