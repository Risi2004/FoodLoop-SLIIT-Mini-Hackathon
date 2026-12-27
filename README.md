<p align="center">
  <img src="frontend/public/favicon.svg" alt="FoodLoop logo" width="140">
</p>

<h1 align="center">FoodLoop</h1>

<p align="center">
  A surplus-food platform connecting <b>donors</b>, <b>community receivers</b> and <b>volunteer drivers</b>, built for the SLIIT Mini Hackathon.
</p>

<p align="center"><b>Zero Waste. Infinite Impact.</b></p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#stack">Stack</a> ·
  <a href="#setup">Setup</a> ·
  <a href="#tests">Tests</a> ·
  <a href="#demo-accounts">Demo accounts</a> ·
  <a href="#environment-notes">Environment notes</a>
</p>

<p align="center">
  <img alt="frontend: React 19" src="https://img.shields.io/badge/frontend-React%2019-61DAFB?logo=react&logoColor=white">
  <img alt="build: Vite 8" src="https://img.shields.io/badge/build-Vite%208-646CFF?logo=vite&logoColor=white">
  <img alt="backend: Express 5" src="https://img.shields.io/badge/backend-Express%205-404D59?logo=express&logoColor=white">
  <img alt="database: MongoDB" src="https://img.shields.io/badge/database-MongoDB-47A248?logo=mongodb&logoColor=white">
  <img alt="maps: Leaflet" src="https://img.shields.io/badge/maps-Leaflet-199900?logo=leaflet&logoColor=white">
</p>

---

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React + Vite, React Router, Leaflet / React Leaflet |
| Backend | Node.js, Express |
| Database | MongoDB (Mongoose) |
| Auth | JWT |

## Features

- Role-based dashboards for **Donor**, **Receiver**, and **Driver**
- Donor food listing and donation management
- Receiver find-food / claim flow
- Driver pickup confirmation, **live map tracking**, complete delivery + digital receipt
- Shared FoodLoop chrome (header, footer, brand tokens) aligned to Figma designs

## Project structure

```
Mini-Hackathon/
├── frontend/     # React + Vite app
├── backend/      # Express API
└── designs/      # UI references (local; not required to run)
```

## Setup

### Prerequisites

- Node.js 18+
- MongoDB Atlas (or local MongoDB)

### Backend

```bash
cd backend
cp .env.example .env
# Set MONGODB_URI, JWT_SECRET, PORT (default 5000)
npm install
npm run dev
```

Optional seed scripts:

```bash
npm run seed                    # driver / pickup sample data
node scripts/seedDemoAccounts.js  # demo donor + receiver + donations
```

### Frontend

```bash
cd frontend
# Create .env with:
#   VITE_API_URL=http://localhost:5000
npm install
npm run dev
```

- App: http://localhost:5173  
- API: http://localhost:5000  
- Health: http://localhost:5000/api/health  

## Tests

```bash
cd frontend && npm test   # helper functions (Vitest)
cd backend && npm test    # validation rules; API tests are skipped
```

The backend API tests need a MongoDB they can wipe, so they only run when
`TEST_MONGODB_URI` points at a local database, and they refuse anything else:

```bash
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/foodloop_test npm test
```

## Demo accounts

| Role | Email | Password |
|------|--------|----------|
| Driver | `demo.driver@foodloop.com` | `demo1234` |
| Donor | `demo.donor@foodloop.com` | `demo1234` |
| Receiver | `demo.receiver@foodloop.com` | `demo1234` |

After login: Driver → `/driver` · Donor → `/donor` · Receiver → `/receiver`

## Driver flow (quick demo)

1. Login as driver → **Delivery** → confirm a pickup  
2. **My pickups** → open **Live Track**  
3. Watch the map marker update → **Mark as Delivered**  
4. View digital receipt  

## Environment notes

- Never commit `.env` files  
- Atlas URI path segment is the DB name (e.g. `/foodloop`) — Mongo creates it on first write  
- Pickup/driver APIs use the **logged-in driver** (`GET /api/drivers/me`) — no `VITE_DRIVER_ID` needed  

## License

Academic / hackathon project — FoodLoop · SE_015
