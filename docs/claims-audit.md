# Claims audit — app text vs. what is built

Date: 11 Dec 2026 · Branch: `fix/honest-claims`

Every claim in the app's copy was checked against the code. Claims the
app could not back up were removed or rewritten to describe what it actually
does. This note records what changed and what is still missing, so the
features can be built later and the copy restored.

## What the app really does

- Donors post surplus: name, description, quantity, unit, expiry, pickup address,
  plus a "safe to donate" confirmation. The address is geocoded (OpenStreetMap).
- Receivers browse active, unexpired listings and claim a quantity.
- Each claim becomes a pickup. Drivers see claimed pickups (weight, drop-off,
  time left), get a road route with distance and ETA, and mark them delivered.
- Completing a delivery records the trip distance and issues a digital receipt
  (people fed and methane saved are rough estimates from the weight).

## Claims removed or replaced

| Where | Old claim | Reality | Now says |
|---|---|---|---|
| Landing hero | "AI-powered photo uploads for instant food categorization", "automated nutritional categorization, instant quality estimation" | No AI; photos are not uploaded | Plain description of the donor → receiver → driver flow |
| Landing hero badge | "Smart Rescue System", "FRESHNESS VERIFIED" | No freshness check | "Food Rescue Platform", "LISTING LIVE" |
| Landing stats band | 12,540+ donors, 3,280+ volunteers, 1,120+ NGOs, 45,600 kg, 182,000+ fed, 9.3 t methane | Made-up numbers | Section removed |
| How it works, step 2 | "The system or a volunteer checks food quality and safety" | No checking step | "The donor confirms the food is safe to donate" |
| How it works, step 4 | "tracked live on the way" | Donors and receivers can't see the driver | "driver follows the route map and marks it delivered" |
| How it works, step 5 | "transparent report of the impact" | Receipt with estimates | "digital receipt … estimated impact" |
| Vision / mission | "verification", "smart management", "real-time routing", "every impact verified" | None of these exist | Listing, mapped routes, receipts |
| Footer | "high-tech, real-time digital ecosystem powered by Artificial Intelligence" | No AI, nothing real-time | Plain description |
| Chatbot | "AI Food Rescue Assistant", AI photo parsing, "verified NGO within 30 minutes", "temperature and safety logs", "real-time notifications" | Canned replies; none of those features | Accurate canned answers; no "AI" labels |
| Contact forms (landing + role pages) | "Message Sent Successfully! … respond within 24 hours" | Form sent nothing | Opens the visitor's email app with the message filled in |
| Role-page feedback forms | "Thanks for the feedback!" | Sent nothing | Opens the email app with the feedback |
| Donor home | "Computer Vision", "Freshness Scoring", "Auto-Categorization", "AI-assisted listing", "Start Donating with AI", "1.2k+ meals donated" | None exist | Quick Listing, Safety Confirmation, Pinned on the Map; "Post a Donation"; number removed |
| Receiver home | "verified listings", "Impact Tracking: meals received, badges, community score", "1.2M+ meals diverted" | No verification, no impact tracking | Active listings, claim quantity, claims list (on this device); number removed |
| Driver home | "Freshness Guardian … temperature logging", "AI loop tracking", "AI-optimized travel paths", "1.2M+ meals diverted" | None exist | Claimed Pickups, Route Map, Delivery Receipts; number removed |
| All three home pages | Reward tiers (Silver/Gold/Centurion, CSR consults, press kit, awards) | No rewards system | Sections removed |
| Find Food | "Current Location: Gampaha, Sri Lanka" | Hard-coded | "Showing all active listings" |
| New donation | "AI Analysis: Detected … with 98% confidence", "Profile completion 8/10" | Fake result, fake progress | Note that photos aren't saved yet; progress removed |
| Donor profile | "Business Verified", "License on File", badges, 12 posted / 480 meals / 3 active, "48 / 100 toward Gold Donor" | All hard-coded | Real counts from the donor's donations; fake cards removed |
| Digital receipt | Demo receipt with made-up names when none loaded; "People Fed", "Methane Saved"; "Successfully Completed" for any status | Fake data; estimates shown as facts | No demo receipt; "Est." labels; completion text only when delivered |
| Login | "rescued over 50 tons of food and served 20,000 meals" | Made-up | Mission quote without numbers |
| Sign-up | "registration has been submitted and verified", "Active donors worldwide", "Connecting 500+ NGOs" | No verification; made-up numbers | "account has been created", "Join our donor community", "Connecting donors, NGOs & drivers" |
| About | "verified surplus … in real time", "AI-assisted listing to live routing" | Not true | Claims, mapped routes, receipts |
| Privacy policy | "verified receiver" | No verification | "the receiver who claimed it" |

## Still not real (left as is, needs work)

- **Find Food map** is a static picture; pins sit at fixed spots, not at the
  donations' stored coordinates.
- **Messages, Reviews, Notifications, Admin dashboard, User management** show
  hard-coded sample data. Admin pages aren't behind login.
- **My Claims** and donor/receiver profile edits are kept in the browser only.
- **Tracking page** falls back to a simulated driver position when GPS is
  unavailable.
- **Contact details** (`foodloop@gmail.com`, Colombo) are unverified — confirm
  the inbox exists.
- **Photo uploads** on New Donation are not sent anywhere.
- `components/common/Footer.jsx` still has AI copy but is unused.

## Roadmap — build these before claiming them again

1. AI photo recognition / auto-categorisation and freshness scoring
2. Food safety verification step (volunteer or admin review)
3. Donor/NGO business verification (registration docs are uploaded but never reviewed)
4. Live tracking visible to donors and receivers
5. Notifications (in-app, email or SMS)
6. Rewards / badges / impact dashboard
7. Public platform statistics from real data
8. Contact/feedback inbox on the backend
