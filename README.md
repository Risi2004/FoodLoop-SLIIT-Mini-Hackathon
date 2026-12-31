<p align="center">
  <img src="frontend/public/favicon.svg" alt="FoodLoop logo" width="140">
</p>

<h1 align="center">FoodLoop</h1>

<p align="center">
  A surplus-food platform connecting <b>donors</b>, <b>community receivers</b> and <b>volunteer drivers</b>.
</p>

<p align="center"><b>Zero Waste. Infinite Impact.</b></p>

<p align="center">
  <a href="https://food-loop-sliit-mini-hackathon.vercel.app"><b>Live site</b></a> ·
  <a href="https://food-loop-sliit-mini-hackathon.vercel.app/demo"><b>Demo video</b></a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#features">Features</a> ·
  <a href="#stack">Stack</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#tests">Tests</a>
</p>

<p align="center">
  <img alt="frontend: React 19" src="https://img.shields.io/badge/frontend-React%2019-61DAFB?logo=react&logoColor=white">
  <img alt="build: Vite 8" src="https://img.shields.io/badge/build-Vite%208-646CFF?logo=vite&logoColor=white">
  <img alt="backend: Express 5" src="https://img.shields.io/badge/backend-Express%205-404D59?logo=express&logoColor=white">
  <img alt="database: MongoDB" src="https://img.shields.io/badge/database-MongoDB-47A248?logo=mongodb&logoColor=white">
  <img alt="maps: Leaflet" src="https://img.shields.io/badge/maps-Leaflet-199900?logo=leaflet&logoColor=white">
</p>

---

Restaurants, bakeries and hotels often have good food left at the end of the day. FoodLoop lets them
list it, lets community kitchens and shelters nearby claim it, and finds a volunteer driver to deliver it
while it is still safe to eat.

![FoodLoop landing page](docs/screenshots/landing.webp)

## How it works

1. **A donor posts food** with the quantity, allergens, pickup spot and how long it stays safe.
2. **A receiver claims it**, all or part, and picks a driver delivery or collects it themselves.
3. **A volunteer driver takes the job**, follows the route and enters a 4-digit code at each stop to confirm the handover.
4. **Everyone gets a receipt**, and the donor and receiver can follow the driver on the way.

| Finding food nearby | Delivering it |
|---|---|
| ![Receiver's list and map of available food](docs/screenshots/find-food.webp) | ![Driver's live route to the drop-off](docs/screenshots/delivery.webp) |

## Features

**Donors**
- Post food with weight, servings, allergens, cold storage and a pickup window
- See who claimed it, follow the driver and withdraw food that is no longer available

**Receivers**
- Find food on a list and map, nearest first
- Claim part of a donation, and choose a driver or self-collection

**Drivers**
- See nearby jobs first, and only take ones they can finish before the food expires
- Live tracking, handover codes, and a way to give a job back

**Admins**
- Approve, reject or suspend accounts, and handle problem reports
- Overview of accounts, open donations and deliveries under way

**For everyone**
- In-app and push notifications, with a choice of which ones to get
- Installs on a phone or computer like an app, with an offline page

![Admin approving a new account](docs/screenshots/admin-accounts.webp)

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19, Vite, React Router, Leaflet |
| Backend | Node.js, Express 5, Web Push |
| Database | MongoDB with Mongoose |
| Auth | JWT, with roles and account approval |
| Maps | OpenStreetMap, Nominatim (addresses), OSRM (routes) |
| Tests | Vitest, Node test runner |
| Hosting | Vercel, Render, MongoDB Atlas, Cloudflare R2 |

## Run it locally

You need Node.js 22 or newer and MongoDB, either installed locally or on Atlas.

**1. Backend**

```bash
cd backend
npm install
cp .env.example .env    # then set MONGODB_URI and JWT_SECRET
npm run dev             # http://localhost:5000
```

**2. Frontend**, in a second terminal

```bash
cd frontend
npm install
cp .env.example .env    # already points at http://localhost:5000
npm run dev             # http://localhost:5173
```

**3. An admin account**

New accounts wait for an admin to approve them, and admins can't sign up through the app. Create the first one with:

```bash
cd backend
node scripts/createAdmin.js admin@example.com
```

It shows which database it will write to and asks before it does. Then sign up as a donor, receiver or
driver, and approve the account from the admin pages.

## Tests

```bash
cd frontend && npm test
cd backend && npm test
```

The backend's API tests wipe the database they use, so they are skipped unless you give them a local one:

```bash
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/foodloop_test npm test
```

## Project structure

```
backend/
  src/        routes, controllers, services and models
  scripts/    admin account and sample data scripts
  test/       validation and API tests
frontend/
  src/        pages, components and helpers
  public/     icons, app manifest and service worker
docs/         image credits and notes
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for hosting, and [docs/image-credits.md](docs/image-credits.md) for where the photos come from.
