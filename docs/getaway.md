# Getaway — Product Document and Build Prompt

*Version 1.0 · 23 Nov 2026 · Built on the original Getaway product documentation, a business assessment, the validation research plan, and new research on competitors, technology and Indian regulations (sources at the end).*

**Go somewhere. Go together.**
A shared travel space that takes the work out of getting away with your people.

This file has two parts:

- **Part A: Product document.** What Getaway is, who it's for, why it can win, how it makes money, and exactly what the MVP does.
- **Part B: Vibecoding prompt.** A complete prompt to paste into Claude Code, Cursor or a similar AI coding agent to build the MVP step by step.

> **Read this first.** Several facts below (prices, policy dates, competitor features) were checked in Nov 2026 but change often. Items marked *unverified* could not be confirmed on an official page. Have a lawyer review the compliance section and a CA review GST before launch.

---

# Part A: Product Document

## 1. Summary

Getaway is a **mobile-first** app (with a lightweight web join page) for friends, family and college groups who travel together. One organizer creates a trip, and the rest of the group joins from a link. Getaway then handles the questions group trips keep asking: *what are we doing, who's paying, where is everyone, is everyone safe, and what did we do?*

**The bet:** Indian group trips are run on WhatsApp plus Splitwise plus Google Maps plus a lot of chasing. Getaway wins only if it is clearly *less work* than that combination, not just tidier.

**What makes it different (and defensible):**

1. **Safety that switches on and off with the trip.** Live location and a group SOS that start with the trip, end with it, and keep working when the signal drops.
2. **UPI settle-up.** An expense ledger with no daily cap, and one tap to pay a friend in their own UPI app.
3. **From chat to decision.** Ideas, then votes, then the plan, then the to-do list, instead of 300 unread WhatsApp messages.
4. **Offline that really works** on Indian hill and trek routes.
5. **One Trip Pass for the whole group,** priced for India and bought by the organizer.
6. **A later business line** for trek operators, tour companies and college trips.

**What Getaway will not compete on:** AI itinerary generation, general navigation, chat, or premium photo books. Free tools from Google, OpenAI and WhatsApp, and Polarsteps for photo books, already do these well.

## 2. The problem

Group trips raise the same coordination questions again and again:

| Stage | The question | How groups handle it today | What breaks |
|---|---|---|---|
| Before | Where, when, what are we doing? | WhatsApp threads, polls, Google Docs | Decisions get lost in chat; one person does all the chasing |
| Before | Who's booked what, what's left to do? | Memory, screenshots | Duplicate bookings, forgotten tasks |
| During | What's next, and how do we get there? | Google Maps, the organizer's phone | Only the organizer knows the plan |
| During | Where is everyone? Is everyone OK? | WhatsApp live location (8-hour cap, per chat) | Expires, needs signal, not visible to the whole group |
| During/after | Who paid, who owes what? | Splitwise (free tier capped per day), UPI, mental maths | Entries pile up; settling takes weeks |
| After | What did we do? Where are the photos? | Scattered across phones and Google Photos | Memories never get collected |

**The primary job:** reduce the coordination work for the whole trip, especially for the organizer.

## 3. Users

| User | Who they are | What they need | Will they pay? |
|---|---|---|---|
| **Organizer** (primary) | The one friend who always plans; ages 20–35 | Less chasing, clear decisions, money settled | Yes, if the price is small and per trip |
| **Member** | Everyone else in the group | Know the plan, pay back easily, feel safe | Rarely; must be able to join *without friction* |
| **Trek / tour operator** (later) | Indiahikes, WanderOn, Zostel-style operators, college clubs, offsite planners | Roster, headcount, SOS dashboard, sharing the plan | Yes, per departure |

**Market signals:**

- India recorded about **294.8 crore domestic tourist visits in 2024**, up 17.5% (Ministry of Tourism).
- **90% of Indian holidaymakers travel with company** (Thomas Cook/SOTC India Holiday Report 2025).
- **Friends are Gen Z's most common travel companions**, and Gen Z domestic group bookings grew about 55% year on year (Airbnb/YouGov, 2026).
- 7 in 10 young Indians prefer three short trips to one long one, so short weekend getaways are the core use case.

## 4. Competition

| Competitor | What overlaps | Price in India | Where Getaway wins |
|---|---|---|---|
| **WhatsApp** (the real incumbent) | Chat, polls, 8-hour live location | Free | Complement it, don't replace it: share cards and links into WhatsApp |
| **Wanderlog** | Shared itinerary, basic expense split, route optimizer (Pro), offline (Pro) | Pro ₹549+/mo, ₹2,399+/yr | No voting, no group safety, no UPI; priced for global users |
| **Roamiyo** (launched Aug 2026, Indian) | Shared itinerary, chat, polls, live location, expense split, tasks | Subscription, 30-day trial (INR price not found) | **Closest direct competitor.** SOS and offline not mentioned in coverage; differentiate on safety, offline and UPI |
| **Splitwise** | Expense splitting | Pro ₹49–₹1,399 | Free tier reportedly limits daily entries; no native UPI settle-up |
| **Polarsteps** | Route tracking, memories, Trip Reels, printed books | Plus ₹799/mo, ₹2,499/yr | Don't compete on memories; keep recap light |
| **Lambus** | Group itinerary, expenses, offline; **PRO covers the whole trip group** | ~€9–10 per trip (unverified) | Proves per-trip group pricing works; Getaway does it at an Indian price |
| **Google Maps + Gemini (Ask Maps)** | Shared lists with emoji votes; AI day-by-day itineraries (Nov 2026) | Free | Don't headline "optimize my day"; keep it narrow |
| **ChatGPT group chats** | Group trip planning in a shared chat (up to 20 people) | Free tier | Don't headline AI planning; let groups paste AI suggestions in as ideas |
| **Life360** | Continuous family tracking, SOS | Not sold in INR | Getaway is temporary and trip-scoped, not ongoing tracking |
| **Troupe** (JetBlue) | Group voting on destinations | Free | Appears abandoned (reviews report broken invites) |

**Lesson from failed trip-planning startups** (Tripnotes, Utrip, OutTrippin, PathWrangler): people use these apps too rarely, free tools are good enough, and booking commissions alone don't sustain a company. Getaway's answer is to be the tool *during* the trip (safety, money, offline), charge per trip, and add operators as a business line.

## 5. Positioning

**For** groups of friends and family who travel together,
**Getaway is** the shared trip space
**that** turns chat into a plan, keeps everyone safe and found during the trip, and settles money with UPI,
**unlike** WhatsApp plus Splitwise plus Maps,
**because** it's built around the trip, works offline, and needs only one person to pay.

**Principles (from the original doc, kept):**

- The group chooses; Getaway removes the work around those choices.
- Every feature must answer a real group-trip question. Coordination beats feature count.
- Show the next useful action for the trip's current stage, not a dashboard.
- Users control automation: suggestions can be accepted, edited or rejected.
- Trust by design: permissions asked in context, location sharing temporary, stale and offline states always visible.
- Memories close the loop after the trip.

## 6. Business model

### Pricing (proposed; validate with the pricing test in the research plan)

| Plan | Price | What's included |
|---|---|---|
| **Free** | ₹0 | Unlimited groups and trips; up to 15 members per trip; ideas, voting, plan, to-dos, expenses, UPI settle-up; **live location and SOS (never paywalled)**; offline itinerary and expenses; 100 photos per trip |
| **Trip Pass** (lead offer) | **₹199 per trip** (test ₹149–₹299) | Unlocks for **everyone on that trip**: offline map downloads, Optimize my day, unlimited photos at full resolution, recap video, PDF/expense export, up to 30 members |
| **Getaway Plus** (secondary) | ₹99/mo or ₹799/yr (test) | Trip Pass benefits on every trip, plus archive and custom themes |
| **Operators** (Phase 4) | Per departure, e.g. ₹499–₹1,499 (to be validated) | Roster, headcount check-ins, SOS dashboard, broadcast updates, participant list export |
| **Affiliate bookings** (add-on) | Commission per booking | Stays and activities linked from voted ideas. Indicative rates: Agoda ~5–7%, Klook ~3.5–4.3%, MakeMyTrip ~₹140–180 per hotel booking (verify on each network). Always labelled as affiliate links |

**Why per trip:** people take a few group trips a year, so subscriptions churn. ₹199 split across 10 people is about ₹20 each, small enough for one organizer to pay and recover through the in-app split.

**Payment rails:**

- In-app purchase through the App Store and Google Play, managed with RevenueCat. Google Play's user-choice billing in India cuts the fee by about 4 points (to roughly 11%).
- Razorpay for web purchases and operator invoices (about 2% plus 18% GST on the fee).
- 18% GST applies to digital services sold in India; confirm treatment with a CA.

**Commercial guardrail (kept from the original doc):** revenue supports the coordination journey. Getaway never becomes a marketplace first.

### Unit economics to track

- Trips created per active organizer per year (target ≥ 2)
- Trip Pass conversion per trip (target ≥ 5% to start)
- Infrastructure cost per active trip: estimated ≈ $25–115/month at 1k MAU and ≈ $700–1,300 at 50k MAU (see section 11)

## 7. Product structure

```
Account
 └── Travel Group (persistent: "The Usual Suspects", 4 members)
      └── Getaway / Trip (Goa, 27 Sep – 1 Oct)
           ├── Plan (days → activities)
           ├── Ideas + Voting
           ├── To-dos
           ├── Expenses + Settle up
           ├── Map + Live location
           ├── SOS
           └── Memories → Recap
```

**Core loop:** Idea → Vote → Plan → Go → Experience → Remember.

**Trip stages drive the home screen:**

| Stage | What Getaway Home shows first |
|---|---|
| No plan yet | Add ideas, pick dates, invite people, build your plan |
| Upcoming | Open votes, open to-dos, download offline maps, who hasn't joined |
| Active | What's next, map with the group, add expense, SOS |
| Completed | Settle up, add memories, see recap, archive |

**Navigation:** three tabs on Getaway Home: **Plan · Map · More** (Ideas, To-dos, Expenses, Memories, People, Settings). SOS is reachable from Plan and Map whenever a trip is active.

## 8. MVP scope and roadmap

Build in phases. Each phase ends with something testable by real groups, and the research plan decides whether to continue.

| Phase | Goal | Features | Gate to move on |
|---|---|---|---|
| **1: Decide and pay** (about 6 weeks) | Prove members join and groups decide in Getaway | Auth, groups, trips, **web join link**, ideas + voting, daily plan, to-dos, expenses + UPI settle-up, push notifications, offline itinerary and expenses | 60% of invited members join within 48 hours; groups make most decisions in Getaway |
| **2: Go together** (about 4 weeks) | Be the app used *during* the trip | Map with trip places, travel times, live location (trip-scoped), SOS, offline map downloads, Optimize my day | 40% of members active during the trip; SOS tested end to end |
| **3: Remember and pay** (about 3 weeks) | Close the loop and earn | Memories, recap, Trip Pass purchase, Plus subscription, export | Trip Pass conversion ≥ 4% |
| **4: Operators** (after validation) | Business line | Operator workspace, departures, roster, headcount, SOS dashboard | 3 paid operator pilots |

**Out of scope for the MVP:** in-app chat, AI itinerary generation, booking inside the app, social feeds, public profiles, holding or pooling money, auto-calling emergency services.

## 9. Feature specifications

Each feature lists what it does and how to know it's done.

### 9.1 Onboarding and joining

**Flow:** Welcome ("Go somewhere. Go together.") → Continue with Google, Apple or email → "Who do you travel with?" → Create a group (name only) or join with a code or link → Invite (copy link, share to WhatsApp, skip) → Group home.

- No date of birth, gender, address, preferences or contacts at sign-up.
- Permissions are asked only when first needed: location on first Map or Live Location use, notifications when first useful, photos on first memory.
- Users confirm they are 18 or older. Under-18 users are blocked until parental consent is supported (DPDP).

**Web join (critical):** `getaway.app/join/{code}` (placeholder domain) works for anyone:

- If the app is installed, the link opens the trip in the app.
- If not, a web page shows the trip name, organizer and dates. The person signs in (Google or email) and joins **on the web**, where they can view the plan, vote, add expenses and settle up without installing anything.
- The page offers to install the app for live location, SOS and offline.

*Done when:* a member who doesn't have the app can join and vote from a phone browser in under 60 seconds.

### 9.2 Groups and trips

- A group is a lasting set of people with many trips. A trip has a destination (place search), dates or "dates not fixed yet", an auto-generated name ("Goa Getaway", editable), and members (a subset of the group plus guests).
- Roles: **Organizer** (can edit everything, remove members, end the trip) and **Member** (can add and edit their own items, vote, add expenses).
- Each trip moves through the stages Planning → Upcoming → Active → Completed, automatically by date with a manual override.

### 9.3 Ideas and voting

- Anyone adds an idea: a place (from search), restaurant, activity, a link, or free text. Pasting an AI-generated list creates several ideas at once.
- Voting is a thumbs up or down per member. Each idea shows the vote count and who voted.
- **Rule:** an idea is "agreed" when it has a majority yes from trip members, or when the organizer approves it. Agreed ideas can be moved into a day of the plan with one tap. *(Validate this rule in research.)*
- Optional deadline per vote, with a reminder to people who haven't voted.

### 9.4 Daily plan

- Days run from the trip dates. Each activity has a title, optional time, place, notes and a link to its idea.
- Drag to reorder within a day and between days.
- Shows travel time between consecutive stops (cached).
- "What's next" card on Getaway Home during an active trip.

### 9.5 To-dos

- Shared checklist with optional assignee and due date. Suggested starter items: book stay, book travel, download offline maps, share ID copies.
- Kept small: no projects, subtasks or labels.

### 9.6 Expenses and settle-up

- Add an expense: amount, currency (default INR), description, payer, participants; split equally, by exact amounts, or by shares. Optional receipt photo.
- **No daily or per-trip cap on expenses on any plan.**
- Balances use debt simplification to minimize the number of payments.
- **Settle up with UPI:** for "You owe Priya ₹850", the app opens the user's own UPI app with a `upi://pay?pa=<vpa>&pn=<name>&am=<amount>&tn=<note>&cu=INR` intent. After returning, the user confirms "Paid" or "Didn't go through".
  - Fallbacks: show a QR code, copy the UPI ID and amount, or mark settled manually. Some UPI apps reportedly decline intents to personal UPI IDs with a preset amount (unverified), so test with GPay, PhonePe, Paytm and BHIM.
  - The receiver confirms receipt, and the expense becomes settled.
- **Getaway never holds, pools or moves money**, and never sends UPI collect requests. NPCI ended P2P collect requests from 1 Oct 2025, and this keeps Getaway outside RBI payment-aggregator rules (get a legal opinion).
- "Request money" is a reminder notification plus the payer's UPI link, not a collect request.
- Money is stored as integer paise; balances are computed on the server.

### 9.7 Map and Optimize my day

- Map of all the trip's places, color-coded by day, with each member's live position when sharing is on.
- **Optimize my day** (Trip Pass): for a day with 3–12 stops, suggest a better order with the reason ("Your afternoon has unnecessary backtracking: saves 40 min"). The user can accept, edit or reject; nothing changes without consent.
- Travel mode per trip: driving, walking or two-wheeler/cycling where supported.

### 9.8 Live location

- **Off by default. Each member turns it on for themselves**, for the active trip only. No one can turn it on for someone else.
- Duration options: until the end of today, until the trip ends, or a custom time. It always stops automatically when the trip ends.
- Each person shows their name, position, battery %, last updated ("2 min ago"), and moving or stopped.
- A visible indicator shows when you are sharing, and you can stop with one tap.
- Updates every 30 seconds while moving and every 2–5 minutes while still; live positions are deleted 24 hours after the trip ends. Only the last known position is stored, not a history (history could become a Plus feature later, opt-in only).
- Positioned as **mutual, self-chosen sharing within a group, not monitoring.** This matters for the Google Play stalkerware policy.

### 9.9 SOS

- **Press and hold for 3 seconds** with a countdown to cancel. Available only during an active trip.
- It sends an alert to the trip group: name, location, battery, time, and an optional message. It shows a status: *Sending… → Delivered to 4 of 6 → Seen by Arjun*.
- **Offline:** the alert is queued and shown as *"Not sent yet: no connection"*. The app offers to **open your SMS app with a pre-filled message and your coordinates** to chosen trip members. This uses the user's own SIM, so no DLT registration is needed.
- A **"Call 112"** button sits on the SOS screen. It dials only; it never calls automatically.
- **Wording rules:** "Alert your group", "May not work without network", "For emergencies, call 112".
  - **Never** say "emergency service", "rescue", "guaranteed", "we'll send help" or "connects to police".
  - Apple's guideline 5.1.5 says location APIs shouldn't be used to provide emergency services.
- Never show "sent" until the server confirms it.

### 9.10 Memories and recap

- Members add photos, captions, notes and places, organized by day. Photos are visible only to trip members.
- Each person can remove their own photos. Location data in photos is stripped before upload unless the user turns it on.
- After the trip, a recap shows: dates, places visited, activities, top photos and the group. It can be shared as an image card to WhatsApp or Instagram. With a Trip Pass, the recap also comes as a short video.

### 9.11 Notifications

Push notifications for: invite accepted, new vote or vote closing, plan changed, to-do assigned, expense added that involves you, settle-up reminder, SOS (high priority, iOS time-sensitive), and "trip starts tomorrow: download offline maps".

Each type can be turned off separately; SOS can be turned off only with a warning.

## 10. Offline behaviour

Connectivity is unreliable on many Indian trips: Himalayan treks, the Western Ghats, the Northeast and Ladakh. Offline is a core feature.

| Data | Offline behaviour |
|---|---|
| Itinerary, ideas, to-dos, people, bookings info | Fully readable; edits queue and sync later |
| Expenses | Add and edit offline; balances recalculate when back online |
| Maps | Downloaded area per trip (Trip Pass for full packs; the free plan gets a small area around stays) |
| Live location | Shows last known positions with "last updated" time; your own position from GPS |
| SOS | Queues; offers SMS fallback; never claims delivery |
| Photos | Captured and queued; upload on Wi-Fi or when back online |

**Rules:**

1. Always show freshness ("Updated 3 h ago").
2. Every queued change shows **pending**, **synced** or **failed**, with retry.
3. Conflicts: the last write wins for simple fields; plan order uses fractional indexes so moves don't clash; deletes win over edits.
4. Never pretend something was sent.

## 11. Technology

Stack chosen for reliability, offline support and how well AI coding agents can build it. Prices were checked in Nov 2026 and change often.

| Part | Choice | Why |
|---|---|---|
| App (iOS, Android, web) | **Expo (React Native) + Expo Router, TypeScript** (SDK 58 at time of writing) | One codebase including the web join page; strong AI-agent support |
| Builds and updates | EAS Build and EAS Update | Cloud builds, over-the-air fixes |
| Backend | **Supabase** (Postgres, Auth, Storage, Realtime, Edge Functions) | Row-level security fits trip permissions; Google, Apple and email login |
| Offline sync | **PowerSync** with Supabase | Local SQLite with a visible upload queue, which gives the pending/failed states |
| Maps | **MapLibre (`@maplibre/maplibre-react-native`, `maplibre-gl` on web) with OpenFreeMap tiles** | Free, no API key or card, commercial use allowed; offline downloads allowed up to 3,000 tiles / 50 MB each, started by the user |
| Place search | **openrouteservice geocoding** (Pelias, OpenStreetMap data) through the `places-search` function | Free key, no card; results include coordinates. India coverage is weaker than Google's: revisit before launch |
| Route optimization | **openrouteservice optimization** (VROOM) through `optimize-day` (3–12 stops) | Free key, no card |
| Travel times | **openrouteservice directions** through `travel-times`, cached per pair of stops | Free key, no card |
| Live location | expo-location (background task), expo-battery, Supabase Realtime **Broadcast** plus a `last_locations` table | Presence has a low message rate; Broadcast plus a table survives restarts |
| Push | Expo Push Service (FCM and APNs) | Free |
| Photos | Supabase Storage at launch; Cloudflare R2 and Images later | R2 has free egress |
| Deep links | Universal Links and App Links on your own domain, served from the Expo Router web build | Firebase Dynamic Links shut down in Aug 2025 |
| Payments | RevenueCat (App Store and Play) and Razorpay (web) | Trip-scoped purchases granted on the server |
| Monitoring | Sentry and PostHog | Generous free tiers |

**Estimated infrastructure cost:** ≈ $25–115/month at 1k MAU; ≈ $700–1,300/month at 50k MAU, assuming 10–20% use live location. Store fees not included.

**No card needed:** maps, place search and routing all run on free OpenStreetMap-based services (OpenFreeMap, openrouteservice). They have daily quotas and no SLA; if Getaway outgrows them, switch to Mapbox or Google, or self-host.

**Avoid:** InstantDB Cloud (shutting down; no new signups), ElectricSQL's hosted cloud (winding down), Firebase Dynamic Links (shut down), and Expo Go for testing native features.

## 12. Data model (summary)

| Table | Key fields |
|---|---|
| `profiles` | id (auth user), display_name, avatar_url, upi_vpa (optional, private to trip members), is_adult_confirmed |
| `groups` | id, name, created_by |
| `group_members` | group_id, user_id, role |
| `trips` | id, group_id, name, destination (place id, name, lat/lng), start_date, end_date, dates_fixed, stage, stage_override, timezone, created_by, pass_active |
| `trip_members` | trip_id, user_id, role (organizer/member), joined_at, invited_by |
| `invites` | code, trip_id or group_id, created_by, expires_at, max_uses |
| `ideas` | id, trip_id, type, title, place, url, notes, created_by, status (open/agreed/rejected/planned) |
| `votes` | idea_id, user_id, value (+1/−1) |
| `plan_items` | id, trip_id, day (date), sort_key (fractional index), title, time, place, notes, idea_id |
| `todos` | id, trip_id, title, assignee_id, due_date, done, sort_key |
| `expenses` | id, trip_id, description, amount_paise, currency, paid_by, split_type, receipt_path, created_by |
| `expense_shares` | expense_id, user_id, amount_paise |
| `settlements` | id, trip_id, from_user, to_user, amount_paise, status (initiated/paid/confirmed/cancelled), method (upi/cash/other) |
| `last_locations` | trip_id, user_id, lat, lng, accuracy, battery, moving, updated_at |
| `location_shares` | trip_id, user_id, started_at, ends_at, stopped_at |
| `sos_alerts` | id, trip_id, user_id, lat, lng, battery, message, created_at, client_created_at, resolved_at |
| `sos_receipts` | alert_id, user_id, delivered_at, seen_at |
| `memories` | id, trip_id, user_id, photo_path, caption, day, place, created_at |
| `purchases` | id, trip_id or user_id, product, store, revenuecat_event_id, status |
| `push_tokens` | user_id, token, platform |
| `consents` | user_id, purpose (location/photos/notifications/marketing), granted_at, withdrawn_at, notice_version |

All IDs are UUIDs generated on the client, so offline writes don't create duplicates.

## 13. Trust, privacy and compliance

### Top five must-dos for the MVP

1. **Build to India's DPDP Act now.**
   - A clear consent notice for each purpose, consent that's as easy to withdraw as to give, a grievance contact, a 72-hour breach plan, and deletion when the purpose ends.
   - Most obligations apply from **13 May 2027**. MeitY proposed bringing this forward to Nov 2026, and it is unverified whether that was notified, so assume it applies now.
2. **Location sharing is opt-in on each person's own device, trip-scoped and automatically ended.**
   - A persistent notification while sharing.
   - Google Play: prominent disclosure before the permission prompt, the background-location declaration with a demo video of 30 seconds or less, and the 2026 location-permission declaration.
3. **Over-18 only** until verifiable parental consent exists. This matters for college trips.
4. **Money never touches the app.** Only hand off to the user's own UPI app; no wallets, pooling or collect requests.
5. **SOS is "alert your group",** with 112 one tap away and disclaimers in onboarding and the terms.

### Also required

- **Data retention:** live positions are deleted 24 hours after the trip ends. Trips and photos are kept until deleted by the user or organizer. Accounts inactive for 3 years are deleted after 48 hours' notice. Processing logs are kept 1 year.
- **Rights requests** (access, correction, erasure, nominee) are handled in-app; answer within 90 days, aim for 7.
- **Photos show other people:** visible only within the trip, removable, location data stripped by default.
- **App store forms:** the Play data safety form lists location, photos and financial info (UPI ID). iOS purpose strings explain each permission, and the app works with "While Using" location only.
- **Affiliate links** are labelled as such (ASCI, Consumer Protection rules).
- **Data storage:** Supabase region in India (ap-south-1, Mumbai) where available.

## 14. Brand and experience

- **Feel:** warm, contemporary, outdoorsy, editorial, minimal, human and practical. Not corporate SaaS or generic travel-app clichés.
- **Mark:** "A for Away", an abstract A made from a mountain and a rising sun. Getaway Orange is used like a destination marker: distinctive, not on every surface.

| Token | Hex |
|---|---|
| Ink | #111111 |
| Warm White (background) | #F7F5F0 |
| Surface | #FFFFFF |
| Getaway Orange | #D96B3A |
| Peach | #F3D8CA |
| Sage | #7C8B72 |
| Pale Sage | #E3E8DE |
| Dusty Blue | #667C8A |
| Pale Blue | #DFE7EB |
| Border | #DDD9D1 |
| Muted Text | #706E69 |
| SOS Red | #C94A45 |

**Voice:** short, situational prompts ("What's next?", "Optimize my day"). Explain stale, offline, pending and failed states plainly. Never overstate automation. Safety language is plain and operational.

**Dark mode:** derive from the same tokens (Ink becomes the background, Warm White becomes text); SOS Red stays recognizable.

## 15. Success metrics

| Metric | Definition | Target (initial) |
|---|---|---|
| **North star:** coordinated trips | Trips where at least 60% of members joined and at least 3 decisions were made in Getaway | Grows month on month |
| Activation | Group created or joined, and first trip created | 50% of signups |
| Member join rate | Invited members who join within 48 hours | 60% |
| During-trip use | Members active on at least 2 trip days | 40% |
| Settlement | Trips with all balances settled within 14 days after the trip | 50% |
| Repeat | Groups creating a second trip within 6 months | 30% |
| Trip Pass conversion | Trips with a pass purchased | 4–5% |
| SOS reliability | Alerts delivered to at least one member within 30 seconds when online | 99%+ |

## 16. Risks and open questions

| Risk | Mitigation |
|---|---|
| Members won't install or join | Web join; WhatsApp share cards; test web vs app join in research Study 2 |
| Roamiyo or Wanderlog add SOS and UPI | Ship safety and offline first; build operator relationships early |
| People take too few trips | Per-trip pricing; operator business line |
| SOS fails when it matters | Honest status, SMS fallback, 112 button, careful wording, no promises |
| Play or App Store rejection over location | Prominent disclosure, one declared feature (safety), demo video, works with "While Using" |
| DPDP deadline sooner than expected | Build consent, notices and deletion into the MVP |
| UPI apps reject intents with preset amounts | QR and copy fallbacks; manual settle |
| Free map/routing services hit quotas or go down | Cache travel times; show friendly "try again" states; keep the routing code behind one helper so a paid provider can be swapped in |

**Open questions:** the voting rule; the default live-location duration; the Trip Pass price; whether Plus is needed at all; the operator pricing unit.

---

# Part B: Vibecoding Prompt

**How to use it:**

1. Create an empty repository.
2. Paste the **Master prompt** below into Claude Code (or Cursor or another agent) as the first message, or save it as `CLAUDE.md` / `AGENTS.md` in the repo root.
3. Then send the **Milestone prompts** one at a time. Test each milestone on real devices before moving on.
4. Keep Part A of this file in the repo as `docs/PRODUCT.md`; the master prompt refers to it.
5. Put your logo and finished screen(s) in `docs/design/` (e.g. `logo.svg`, `screen-getaway-home.png`). When you send Milestone 0, also attach them directly in the chat so the agent can see them. The master prompt tells it to match your design.

**Before you start, set up:**

- Accounts: Supabase (project in Mumbai, ap-south-1), Expo/EAS, openrouteservice (HeiGIT, free key), PowerSync, RevenueCat, Apple Developer, Google Play Console, Sentry, PostHog.
- A domain for join links.

---

## Master prompt

````markdown
You are the lead engineer building **Getaway**, a group-trip coordination app for India-first friend and family groups. The full product spec is in `docs/PRODUCT.md` (Part A). Read it before writing code, and follow it exactly. When the spec and this prompt disagree, this prompt wins; when something is unclear, choose the simplest option that matches the spec and write the decision in `docs/DECISIONS.md`.

## Product in one paragraph
One organizer creates a trip in a Travel Group; members join from a link (in the app or on the web, with no install needed). The group adds ideas, votes, turns agreed ideas into a day-by-day plan, shares to-dos, logs expenses, and settles up by opening their own UPI app. During the trip, members can choose to share live location, see the group on a map, and send an SOS alert to the group. After the trip, they add memories and get a recap. It must work offline.

## Mobile first
Getaway is a **mobile-first app**. Design and build every screen for phones first (360–430 pt wide, one hand, thumb-reachable primary actions near the bottom). The web build exists only for the join link and light participation (view plan, vote, add expenses, settle up) by members who haven't installed the app; don't design desktop layouts beyond a centered phone-width column.

## Design references
The founder's own designs are in `docs/design/`: `logo.*` and one or more finished screens (`screen-*.png`). **These override the generic tokens and style notes below wherever they differ.** Before building any UI:
1. Study the reference screen(s): typography (font family, sizes, weights), spacing, corner radii, card style, icon style, button shapes, navigation pattern and tone of copy.
2. Update `src/ui/tokens.ts` and the base components to match them, and write what you extracted in `docs/DECISIONS.md`.
3. Build new screens so they look like they belong next to the reference screen. Use the logo on the Welcome screen, app icon and splash (export icon/splash assets with the right sizes for iOS and Android).

## Tech stack (do not substitute without asking)
- **Expo (React Native), latest stable SDK** (SDK 58 at time of writing), **New Architecture**, **Expo Router**, **TypeScript strict**. One codebase for iOS, Android and web.
- **Development builds only** (`expo-dev-client` + EAS). Do NOT rely on Expo Go: background location, PowerSync's SQLite, push and MapLibre don't work there.
- **Supabase**: Postgres, Auth (Google, Apple, email + password with verification), Storage, Realtime (Broadcast), Edge Functions (Deno). Migrations in `supabase/migrations`, run locally with the Supabase CLI.
- **PowerSync** (`@powersync/react-native` + op-sqlite) for offline-first sync with Supabase. The app reads and writes the local SQLite database; PowerSync uploads changes through a connector.
- **`@maplibre/maplibre-react-native`** for maps and offline packs, with the free **OpenFreeMap** style `https://tiles.openfreemap.org/styles/liberty` (no API key). On web, **`maplibre-gl`**. Keep the OpenStreetMap attribution visible. Offline downloads must follow OpenFreeMap's rules: each download at most 3,000 tiles and 50 MB, at most 4 parallel requests, a unique User-Agent identifying Getaway, and started by the user.
- Place search, travel times and "Optimize my day" are **already built** as Supabase Edge Functions (`places-search`, `travel-times`, `optimize-day`) using openrouteservice. The app calls these functions; it never calls a maps API directly and never holds a maps API key.
- **expo-location** + **expo-task-manager** for background location, **expo-battery** for battery level.
- **expo-notifications** with the Expo Push Service.
- **RevenueCat** (`react-native-purchases`) for the Trip Pass and Plus; entitlements written to Supabase only by a webhook Edge Function.
- **Sentry** (`@sentry/react-native`) and **PostHog** (`posthog-react-native`).
- UI: plain React Native components with a small design system in `src/ui` (no heavy UI kit). Lists with `@shopify/flash-list`. Drag-and-drop reorder with `react-native-reanimated` + `react-native-gesture-handler` (or `react-native-reorderable-list`). Forms with `react-hook-form` + `zod`. Dates with `date-fns`.
- Tests: Vitest or Jest for pure logic, pgTAP or SQL tests for RLS, Maestro for end-to-end mobile flows.

## Repository layout
```
app/                    # Expo Router routes
  (auth)/               # welcome, sign-in, sign-up
  (app)/                # signed-in app
    index.tsx           # Account Home
    group/[groupId]/    # Travel Group Home
    trip/[tripId]/      # Getaway Home with Plan / Map / More tabs
  join/[code].tsx       # works on web AND native
src/
  ui/                   # design system: tokens, Button, Card, Sheet, Text, Badge, EmptyState
  features/<feature>/   # components, hooks, logic per feature
  db/                   # PowerSync schema, connector, queries
  lib/                  # supabase client, money, fractional index, upi, analytics
  tasks/                # background tasks (location) defined at MODULE SCOPE
supabase/
  migrations/
  functions/            # edge functions
  tests/                # RLS tests
docs/PRODUCT.md, docs/DECISIONS.md
```

## Non-negotiable rules
1. **Security**
   - Row-level security ON for every table. Membership checks through `security definer` helper functions (`is_trip_member(trip_id)`, `is_trip_organizer(trip_id)`, `is_group_member(group_id)`) to avoid recursive policies. Never write `using (true)`.
   - Never ship the service-role key in the app.
   - Write RLS tests proving a non-member can't read or write any trip data.
2. **Offline-first**
   - All reads and writes go through the local PowerSync database, never straight to Supabase from screens (except auth, storage uploads and edge functions).
   - IDs are UUIDs generated on the client.
   - Every queued write shows **pending / synced / failed** in the UI; failed writes can be retried or discarded, and a rejected upload must not retry forever.
3. **Money**
   - Store as **integer paise** (`amount_paise bigint`) with a `currency` column. Never floats.
   - Splits must add up exactly; assign rounding remainders deterministically.
   - Balances and debt simplification are pure functions in `src/lib/money.ts` with unit tests, and are recomputed on the server for anything authoritative.
4. **Ordering**: plan items and to-dos use fractional-index `sort_key` strings (e.g. the `fractional-indexing` package) so offline moves don't conflict.
5. **UPI**
   - Settle-up ONLY opens the user's own UPI app with `upi://pay?pa=&pn=&am=&tn=&cu=INR` (URL-encode every value).
   - Never hold, pool or move money, and never create UPI collect requests.
   - Provide QR, copy-UPI-ID and mark-as-paid fallbacks. After returning from the UPI app, ask "Did the payment go through?"
6. **Live location**
   - Off by default; each user enables it only for themselves, for one active trip, with an end time; it stops automatically when the trip ends.
   - Show a persistent "Sharing location" indicator and an Android foreground-service notification.
   - Show an **in-app prominent disclosure** that says "location" and "when the app is closed" BEFORE the system permission prompt.
   - Throttle: about 30 s while moving, 2–5 min while still; use `deferredUpdatesInterval`/`deferredUpdatesDistance`.
   - Send pings over **Supabase Realtime Broadcast** on channel `trip:{id}:loc` AND upsert `last_locations`. Do NOT stream location through Postgres Changes or Presence.
   - `TaskManager.defineTask` must be at module scope in `src/tasks/location.ts`, imported from the root layout.
   - The app must still work when the user grants only "While Using".
7. **SOS**
   - Press-and-hold 3 s with a cancel countdown.
   - On release: write an `sos_alerts` row (local first), then an Edge Function sends high-priority pushes (iOS `interruptionLevel: time-sensitive`) to all trip members and records `sos_receipts`.
   - Status shows Queued → Sending → Delivered to N → Seen by X. **Never show "sent" or "delivered" before the server confirms it.**
   - Offline: offer to open the native SMS composer (`sms:` URL / `expo-sms`) with a prefilled message and coordinates.
   - Always show a "Call 112" button (`tel:112`, user-initiated).
   - Copy must say "Alert your group" and "For emergencies, call 112". Never use the words "emergency service", "rescue", "guaranteed" or "we'll send help".
8. **Privacy (India DPDP)**
   - A separate consent screen per purpose (location sharing, photos, notifications, analytics), each recorded in `consents` with `notice_version`, and each can be withdrawn in Settings as easily as it was given.
   - Age confirmation (18+) at sign-up.
   - Settings has: download my data, delete my account (hard delete through an Edge Function), and a grievance contact.
   - Strip EXIF location from photos before upload unless the user opts in.
   - A scheduled Edge Function deletes `last_locations` and `location_shares` 24 h after a trip ends.
9. **Permissions in context only**: location on first Map/Live Location use, notifications when first useful, photos on first memory. Nothing during onboarding.
10. **Payments**: never trust the client for entitlements. Trip Pass state comes from the RevenueCat webhook → `purchases` → `trips.pass_active`. SOS and live location are NEVER paywalled.
11. **Accessibility and quality**: touch targets ≥ 44 pt; screen-reader labels on every icon button; support dynamic type; dark mode from tokens; no layout breaks on small Android phones (360 dp wide).
12. Don't invent features not in the spec. No in-app chat, no AI itinerary generator, no social feed.

## Design system
Tokens in `src/ui/tokens.ts`:
ink #111111, warmWhite #F7F5F0 (app background), surface #FFFFFF, orange #D96B3A (primary accent: use sparingly, like a destination marker), peach #F3D8CA, sage #7C8B72, paleSage #E3E8DE, dustyBlue #667C8A, paleBlue #DFE7EB, border #DDD9D1, muted #706E69, sosRed #C94A45.
Spacing 4/8/12/16/24/32; radius 12 for cards, 999 for pills; generous whitespace; clear hierarchy; editorial, warm, minimal. Use the system font or Inter. No gradients, heavy shadows or gamification. Copy is short and human: "What's next?", "Optimize my day", "Build your plan".
Every list needs an empty state that says what to do next. Every async state needs loading, error and offline variants.

## How to work
- Work milestone by milestone, in order. At the start of each milestone, write a short plan in `docs/DECISIONS.md`; at the end, list what was built, what was tested and what's left.
- After each milestone: `npx tsc --noEmit`, lint, unit tests, RLS tests and the Maestro flow for that milestone must pass. Fix failures before moving on.
- Check current library docs before using an API you're unsure about; prefer what the docs say over memory. Avoid deprecated APIs: the old architecture, `expo-av` for new code, Firebase Dynamic Links, `react-native-quick-sqlite`.
- Keep secrets in `.env` (never committed) and EAS secrets; provide `.env.example`.
- Seed script with a demo group ("The Usual Suspects", 4 members) and two trips (Goa 27 Sep–1 Oct, Munnar 18–21 Dec) for local testing.
- When you finish a milestone, stop and summarize: what works, how to test it on a device, known issues.
````

---

## Milestone prompts

Send these one at a time after the master prompt.

### Milestone 0: Foundation

````markdown
Milestone 0, foundation. Set up:
1. Expo app with TypeScript strict, Expo Router, New Architecture, expo-dev-client, EAS config (development, preview, production profiles), Sentry, PostHog (analytics off until consent), ESLint and Prettier.
2. Supabase project locally with the CLI. Write migrations for ALL tables in the spec's data model (section 12), with RLS on and helper functions `is_group_member`, `is_trip_member`, `is_trip_organizer` (security definer, stable, `set search_path = ''`). Add indexes on all foreign keys. Add SQL tests proving non-members can't select, insert, update or delete trip data.
3. PowerSync: schema mirroring the synced tables, the Supabase connector with `uploadData` (handles per-row errors: mark the row failed and stop retrying on 4xx), and sync rules/streams so a device downloads only the trips the user belongs to.
4. `src/ui` design system with tokens, Text, Button (primary, secondary, ghost, danger), Card, Sheet, Badge, EmptyState, SyncStatus (pending/synced/failed), OfflineBanner ("You're offline. Changes will sync when you're back.").
5. `src/lib/money.ts` (split equal/exact/shares in paise, balances, debt simplification) and `src/lib/order.ts` (fractional index) with unit tests.
6. Seed script.
Done when the app builds as a development build on iOS and Android, shows the design system on a test screen, and all tests pass.
````

### Milestone 1: Accounts, groups and the web join link

````markdown
Milestone 1, accounts, groups and the web join link.
1. Auth screens: Welcome ("Go somewhere. Go together.", Get started), Continue with Google, Continue with Apple (iOS and web), email sign-up (name, email, password, email verification), sign in, forgot password. Age confirmation (18+) and consent to terms/privacy at sign-up. Ask for nothing else.
2. "Who do you travel with?": create a Travel Group (name only) or join with a code.
3. Invite: create an invite code and link `https://<domain>/join/<code>`; Copy link, Share (system share sheet, with prefilled WhatsApp-friendly text: "Join our trip on Getaway: <trip/group name> <link>"), Skip for now.
4. `app/join/[code].tsx` works on web AND native: shows group/trip name, organizer and dates, then sign in or sign up, then join, then land on the trip. On web, a signed-in member can use the trip without installing (Plan, Ideas, Voting, To-dos, Expenses all work on web). Show "Get the app for live location, SOS and offline" as a soft prompt.
5. Universal Links (iOS) and App Links (Android) for `/join/*`: generate `apple-app-site-association` (served as application/json, no extension) and `assetlinks.json`, Android intent filter with `autoVerify`, and the Expo Router `+native-intent` handler. Document the domain setup in `docs/DEPLOY.md`.
6. Account Home (Travel Groups, active trips, recent trips) and Travel Group Home (name, members, trips, "+ Plan a getaway").
Done when: user A creates a group and invites; user B opens the link in a phone browser without the app, signs up and joins in under 60 s; the same link opens the app when installed. Maestro flow for create → invite → join.
````

### Milestone 2: Trips, ideas, voting and the plan

````markdown
Milestone 2, trips, ideas, voting and the plan.
1. Create a getaway from Travel Group Home: "Where are you going?" (the `places-search` Edge Function; results include coordinates, so no second lookup), "When are you going?" (date range or "Dates aren't fixed yet"), name auto-generated ("Goa Getaway", editable), Create → Getaway Home.
2. Getaway Home with the Plan / Map / More tabs and a state-aware "What's next?" section (Planning, Upcoming, Active, Completed, as in spec section 7). Map can be a placeholder for now.
3. Ideas: add place / restaurant / activity / link / text; paste multiple lines to create several ideas; list sorted by votes; thumbs up/down per member; who voted; optional vote deadline with a reminder push. An idea becomes "agreed" on a majority yes from trip members or organizer approval (put the rule in one function so it's easy to change). "Add to plan" on agreed ideas: choose a day.
4. Daily Plan: days from trip dates (or "Unscheduled" when dates aren't fixed); activities with title, time, place, notes; drag to reorder within and across days (fractional index); edit and delete; works offline with sync status.
5. To-dos: add, assign (optional), due date, complete, reorder; starter suggestions.
6. Push notifications: register tokens after a contextual prompt; send through an Edge Function for: someone joined, new idea vote/deadline, plan changed, to-do assigned.
Done when two devices plus one web browser can plan a trip together, including while one device is offline, and changes merge correctly when it reconnects. Maestro flow for idea → vote → add to plan → reorder.
````

### Milestone 3: Expenses and UPI settle-up

````markdown
Milestone 3, expenses and UPI settle-up.
1. Add expense: amount (INR by default; other currencies allowed but balances only combine within one currency), description, payer, participants, split equal / exact / shares, optional receipt photo (compress on device, strip EXIF). Validate that splits sum exactly.
2. Expenses list by day with totals; per-person "You paid / Your share / You owe / You're owed".
3. Balances with debt simplification ("3 payments settle everything").
4. Profile setting: my UPI ID (VPA), validated with a simple format check and visible only to my trip members.
5. Settle up: for each suggested payment, the payer taps "Pay with UPI", which opens `upi://pay?pa=<vpa>&pn=<name>&am=<rupees with 2 decimals>&tn=<"Getaway: Goa trip">&cu=INR` via `Linking.openURL`. If no UPI app is installed, or on web/iOS, show a QR code of the same URI plus Copy UPI ID / Copy amount. On return, ask "Did the payment go through?" (Yes / No / Not sure) → settlement status `paid`. The receiver gets a push and confirms "Received" → `confirmed`. "Mark as settled in cash" is also available.
6. "Remind" sends a push to the payer with their UPI link. Never use UPI collect requests.
7. All of this works offline except opening the UPI app; queued settlements show pending.
Done when a 4-person trip with 10 mixed expenses produces correct balances (unit tests), and a real UPI hand-off works on an Android test phone with at least two UPI apps.
````

### Milestone 4: Map, travel times and Optimize my day

````markdown
Milestone 4, map, travel times and Optimize my day.
1. Map tab using @maplibre/maplibre-react-native with the OpenFreeMap "liberty" style (web: maplibre-gl): all trip places color-coded by day; tap a place to see its plan item or idea; "Open in Google Maps" for turn-by-turn navigation (don't build navigation).
2. Travel time between consecutive plan items from the existing `travel-times` Edge Function (it caches results).
3. Travel mode per trip (driving / walking / cycling).
4. Optimize my day (Trip Pass, but build the feature flag now): for a day with 3–12 stops, call the existing `optimize-day` Edge Function; show a before/after comparison with the time saved and a plain reason ("Your afternoon has unnecessary backtracking"); Accept / Edit / Keep my order. Never reorder without confirmation. More than 12 stops → ask to split the day.
5. Offline maps: "Download maps for this trip" creates MapLibre offline packs around the destination and the trip's places (zoom 10–15), with progress, size estimate and delete. Follow OpenFreeMap's limits: split large areas into several packs of at most 3,000 tiles / 50 MB each (e.g. one per day's area), max 4 parallel requests, a unique User-Agent, and each started by the user. Free plan: a small area around the stay; Trip Pass: the full trip area (behind a flag).
Done when the map works offline after download in airplane mode, and optimization returns a valid order for a 10-stop test day.
````

### Milestone 5: Live location

````markdown
Milestone 5, live location (read the master prompt rules on live location first).
1. Entry point: Map tab → "Share my location with the group". Show the prominent disclosure screen (what is shared, with whom, until when, that it continues when the app is closed, how to stop), then the foreground permission, then background permission only if the user chose "until trip ends". On Android 11+, explain the Settings step for "Allow all the time".
2. Choose a duration: until end of today / until the trip ends / custom. Write `location_shares`.
3. `src/tasks/location.ts`: module-scope `TaskManager.defineTask`; `Location.startLocationUpdatesAsync` with balanced accuracy, about 30 s / 50 m while moving, deferred updates, Android foreground service notification "Sharing location with <trip>" with a Stop action. Each update: read battery (expo-battery), broadcast on `trip:{id}:loc`, upsert `last_locations` (queue if offline). Stop automatically at `ends_at`, at trip end, or on sign-out.
4. Map shows each sharing member: avatar, name, battery %, "updated 2 min ago", moving/stopped; stale after 10 min (grey), with the last-known time.
5. A persistent "You're sharing your location · Stop" bar across the trip screens.
6. Settings: see and stop all active shares; withdraw location consent (stops sharing and deletes my last location).
7. A scheduled Edge Function (daily) deletes `last_locations` and `location_shares` 24 h after trip end.
8. Draft the Google Play background-location declaration text (one feature: "Share your live location with your trip group for safety during an active trip") and a script for the 30-second demo video in `docs/STORE.md`. iOS purpose strings in app config.
Done when 3 test phones (1 iOS, 2 Android, one on Android 14+) share for 2 hours in the background with the app closed, positions update, battery drain is measured and noted, and sharing stops by itself at the chosen end.
````

### Milestone 6: SOS

````markdown
Milestone 6, SOS (read the master prompt rules on SOS first).
1. SOS button on Plan and Map during an Active trip: press and hold 3 s with a ring animation and haptics; release early cancels; after triggering, a 5 s "Sending alert to your group… Cancel" window.
2. Creates an `sos_alerts` row locally (with GPS fix, battery, optional quick message: "Need help", "I'm lost", "Medical", custom). Edge Function `sos-dispatch` (triggered by insert) sends high-priority pushes (Android high priority channel "SOS alerts" with sound; iOS time-sensitive) to all trip members and records `sos_receipts.delivered_at` when push tickets/receipts confirm; the app records `seen_at` when a member opens it.
3. Sender's status screen: Queued (offline) → Sending → Delivered to N of M → Seen by names. Plus a big "Call 112" button (`tel:112`) and "Send by SMS" (opens the native SMS composer to chosen trip members' phone numbers if they've shared them, with "SOS from <name> on Getaway. I'm at <lat,lng> <maps link>. Battery <x>%."). Don't show "delivered" until it's confirmed.
4. Receiver's alert screen: who, where (map plus distance from me), battery, time, message; "Navigate" (opens Google Maps), "Call <name>", "I'm on my way" (notifies the sender), "Mark resolved" (sender or organizer).
5. First-time SOS explainer: "SOS alerts your trip group. It may not work without network. For emergencies, call 112."
6. A test mode ("Send a test alert") that is clearly labelled and doesn't alarm others.
Done when an SOS sent online reaches 3 devices within 10 s, and an SOS sent in airplane mode shows Queued with the SMS and 112 options, then sends automatically when back online. Maestro flow for online SOS.
````

### Milestone 7: Memories, recap and trip completion

````markdown
Milestone 7, memories, recap and trip completion.
1. Memories: add photos (expo-image-picker, multi-select), compress (expo-image-manipulator, max 2048 px), strip EXIF location by default, caption, day, place; upload queue with progress and retry, Wi-Fi-only option; grid by day; each user can delete their own; organizer can remove any. Free plan: 100 photos per trip; Trip Pass: unlimited (flag).
2. When a trip moves to Completed: Getaway Home shows Settle up, Add memories, See recap.
3. Recap screen: dates, destination, members, places visited (from the plan), activities count, total spent (optional, toggle), top photos. "Share recap" renders an image card (react-native-view-shot) sized for WhatsApp/Instagram stories.
4. Archive trip; archived trips stay readable.
Done when a completed demo trip produces a shareable recap card.
````

### Milestone 8: Trip Pass, Plus and paywall

````markdown
Milestone 8, Trip Pass, Plus and paywall.
1. RevenueCat: products `trip_pass` (consumable, attached to a trip id through `appUserID` + purchase metadata) and `plus_monthly` / `plus_yearly` (subscriptions). Prices are set in the store consoles; show localized prices from RevenueCat, never hard-coded.
2. Edge Function `revenuecat-webhook` verifies the auth header, writes `purchases`, sets `trips.pass_active` for the trip (Trip Pass) or a user entitlement (Plus). The app reads entitlement state from the synced database only.
3. Paywall sheet shown when a member taps a pass feature (offline map full area, Optimize my day, unlimited photos, recap video/export): "Unlock for everyone on this trip: ₹<price>". Explain that one person pays for the whole group and suggest splitting the cost as a trip expense ("Add Trip Pass as a shared expense" one tap).
4. Restore purchases; manage subscription link.
5. Web: Razorpay Checkout for the Trip Pass on the web join flow (Edge Function creates the order, verifies the signature, writes `purchases`).
6. Never gate SOS or live location.
Done when a sandbox Trip Pass purchase on iOS and Android unlocks features for all members of that trip within 10 s, and a refund/revoke webhook removes it.
````

### Milestone 9: Privacy, settings, polish and store readiness

````markdown
Milestone 9, privacy, settings, polish and store readiness.
1. Settings: profile, UPI ID, notifications per type (SOS can be turned off only with a warning), consents per purpose with withdraw, download my data (an Edge Function builds a JSON + photos zip link), delete account (confirmation, then hard delete across all tables and storage; trips I organized move to another member or are deleted if none), privacy policy, terms, grievance contact.
2. Consent records with `notice_version`; re-ask when the notice changes.
3. Analytics events (PostHog, only after consent): sign_up, group_created, trip_created, member_joined (with source: web/app), idea_added, vote_cast, plan_item_added, expense_added, settlement_initiated, settlement_confirmed, location_share_started, sos_sent (no location in analytics), memory_added, recap_shared, paywall_viewed, pass_purchased.
4. Accessibility pass (labels, dynamic type, contrast), dark mode, small-screen Android pass, empty/loading/error/offline states everywhere.
5. `docs/STORE.md`: App Store privacy nutrition labels, Play data safety form answers, background location declaration, permission purpose strings, review notes explaining SOS ("alerts the user's trip group; not an emergency service; 112 is one tap away"), demo account credentials.
6. Performance: cold start < 2.5 s on a mid-range Android phone; lists virtualized; images cached.
Done when a full Maestro run passes: sign up → create group → invite → web join → idea/vote/plan → expenses/settle → share location → test SOS → memories → recap.
````

### Milestone 10 (later, after validation): Operator workspace

````markdown
Milestone 10, operator workspace. Only start this once operator pilots are confirmed.
Operators (trek/tour companies, college clubs) create an organization, departures (trips) with many participants, a roster with emergency contacts (with explicit consent), headcount check-ins ("Everyone at base camp? 18/20 checked in"), broadcast updates, an SOS dashboard on the web for staff, and participant export. Billing per departure through Razorpay invoices. Participants join through the same join link. Location sharing stays opt-in per participant.
````

---

## Testing checklist before inviting real groups

- [ ] Two phones and one browser plan the same trip at once; one phone offline for 30 minutes merges cleanly.
- [ ] Non-member can't read any trip data (RLS tests pass).
- [ ] Expense splits with awkward amounts (₹1,000 ÷ 3) add up to the exact paise.
- [ ] UPI hand-off tested with GPay, PhonePe, Paytm and BHIM; fallbacks work where the intent is declined.
- [ ] Live location runs 2 hours in the background on Android 14+ and iOS; stops by itself at the end time.
- [ ] SOS online reaches all members within 10 s; offline shows Queued, the SMS option and the 112 button.
- [ ] Offline maps work in airplane mode.
- [ ] Join link opens the app when installed and the web join page when not.
- [ ] Delete account removes everything, including photos and locations.
- [ ] No screen says "emergency service", "rescue" or "guaranteed".

---

# Sources

Researched 22–23 Nov 2026. Prices and policies change; recheck before relying on them.

**Competitors and market**

- Wanderlog, IN App Store: https://apps.apple.com/in/app/wanderlog-travel-planner/id1476732439
- Stippl vs Wanderlog: https://www.stippl.io/blog/stippl-vs-wanderlog
- Lambus PRO pricing: https://support.lambus.com/en/articles/5074509-what-s-the-price-for-a-lambus-pro-upgrade
- Polarsteps Plus: https://www.polarsteps.com/news/polarsteps-launches-polarsteps-plus-a-new-subscription-for-its-most-dedicated-travelers
- Polarsteps Summer 2026 release: https://www.polarsteps.com/news/polarsteps-launches-summer-2026-release-new-tools-for-planning-privacy-and-sharing
- Splitwise, IN App Store: https://apps.apple.com/in/app/splitwise/id458023433
- TripIt, IN App Store: https://apps.apple.com/in/app/tripit-travel-planner/id311035142
- Tricount: https://tricount.com/en/what-happened-with-premium
- Google Maps Ask Maps (Nov 2026): https://blog.google/products-and-platforms/products/maps/ask-maps-holiday-travel-features-2026/
- WhatsApp live location: https://blog.whatsapp.com/share-your-live-location
- ChatGPT group chats: https://openai.com/index/group-chats-in-chatgpt/
- Life360 pricing: https://i.life360.com/ca/plans-pricing/
- Roamiyo launch: https://www.oneindia.com/in-the-news/roamiyo-travel-app-emmvee-group-launches-itinerary-planning-companion-012-8180605.html
- Tripnotes shutdown: https://skift.com/2024/01/02/tripnotes-a-buzzy-chatgpt-based-trip-planner-was-acquired-and-shut-down/
- OutTrippin shutdown: https://www.phocuswire.com/OutTrippin-shuts-up-shop-says-business-model-was-like-hunting-for-unicorns
- Thomas Cook/SOTC India Holiday Report 2025: https://resources.thomascook.in/images/common/newsmedia/Press%20Release_Thomas%20Cook%20India%20and%20SOTC%20Travel_India%20Holiday%20Report%202025%20(2).pdf
- Airbnb "Never the Same" (Gen Z India): https://news.airbnb.com/en-in/new-report-never-the-same-reveals-how-indias-gen-z-travels/
- India Tourism Data Compendium 2025: https://tourism.gov.in/sites/default/files/2025-09/India%20Tourism%20Data%20Compendium%202025_1.pdf
- WanderOn Series A: https://yourstory.com/2026/01/wanderon-secures-rs-54-cr-series-a-funding-to-scale-experiential-travel-offerings

**Technology**

- Expo SDK 58 changelog: https://expo.dev/changelog/sdk-58.md
- Expo pricing: https://expo.dev/pricing
- Supabase pricing: https://supabase.com/pricing
- Supabase Realtime limits: https://supabase.com/docs/guides/realtime/limits
- PowerSync pricing: https://www.powersync.com/pricing
- PowerSync + Supabase guide: https://docs.powersync.com/integrations/supabase/guide.md
- InstantDB pricing / shutdown: https://www.instantdb.com/pricing
- OpenFreeMap (free tiles; offline rules in the FAQ): https://openfreemap.org/
- openrouteservice API move to api.heigit.org: https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912
- HeiGIT account (free API key): https://account.heigit.org
- MapLibre React Native offline manager: https://maplibre.org/maplibre-react-native/docs/modules/offline-manager
- Google Maps Platform pricing: https://developers.google.com/maps/billing-and-pricing/pricing
- expo-location: https://docs.expo.dev/versions/latest/sdk/location/
- Google Play background location policy: https://support.google.com/googleplay/android-developer/answer/9799150
- Apple App Store Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Expo push FAQ: https://docs.expo.dev/push-notifications/faq/
- Expo linking: https://docs.expo.dev/linking/into-your-app/
- RevenueCat pricing: https://www.revenuecat.com/pricing/
- Razorpay pricing: https://razorpay.com/pricing/
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- PostHog pricing: https://posthog.com/pricing
- Sentry pricing: https://sentry.io/pricing/

**India: regulation and payments**

- DPDP Rules explainer (PIB): https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf
- DPDP Rules highlights (SCC Online): https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/
- RBI Payment Aggregator Directions: https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12896
- NPCI ending P2P collect requests: https://www.businesstoday.in/personal-finance/banking/story/npci-to-tighten-upi-rules-peer-to-peer-collect-feature-to-end-in-october-489244-2025-08-13
- ERSS (112): https://www.mha.gov.in/emergency-response-support-system-erss
- TRAI DLT registration overview: https://www.infobip.com/docs/essentials/asia-registration/dlt-registration
- Google Play user choice billing, India: https://blog.google/intl/en-in/products/platforms/sustaining-google-play-as-a-valuable-partner-to-indias-app-ecosystem/
- Google Play billing changes (2026): https://android-developers.googleblog.com/2026/06/play-expanded-billing.html
- Google Play stalkerware policy: https://support.google.com/googleplay/android-developer/answer/9888380
- Google Play location permission changes (2026): https://android-developers.googleblog.com/2026/04/giving-users-clearer-choice-and-everyone-a-safer-more-trusted-app-ecosystem.html
- Mobile coverage gaps (TRAI): https://trai.gov.in/sites/default/files/2024-09/Recommendation_24042023.pdf
