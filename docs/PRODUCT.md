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
| Maps | **Mapbox via @rnmapbox/maps** | Best-documented offline map packs in React Native; free up to 25k MAU |
| Place search | Google Places Autocomplete (session pricing) | Best place data in India |
| Route optimization | Mapbox Optimization API v1 (2–12 stops; 100k requests/month free) | Fits 5–12 stops a day |
| Travel times | Mapbox Directions or Matrix, cached per pair of stops | Cheap, consistent with the map |
| Live location | expo-location (background task), expo-battery, Supabase Realtime **Broadcast** plus a `last_locations` table | Presence has a low message rate; Broadcast plus a table survives restarts |
| Push | Expo Push Service (FCM and APNs) | Free |
| Photos | Supabase Storage at launch; Cloudflare R2 and Images later | R2 has free egress |
| Deep links | Universal Links and App Links on your own domain, served from the Expo Router web build | Firebase Dynamic Links shut down in Aug 2025 |
| Payments | RevenueCat (App Store and Play) and Razorpay (web) | Trip-scoped purchases granted on the server |
| Monitoring | Sentry and PostHog | Generous free tiers |

**Estimated infrastructure cost:** ≈ $25–115/month at 1k MAU; ≈ $700–1,300/month at 50k MAU, assuming 10–20% use live location. Store fees not included.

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
| Map and API costs grow with free users | Mapbox free tiers, caching, offline packs only with Trip Pass |

**Open questions:** the voting rule; the default live-location duration; the Trip Pass price; whether Plus is needed at all; the operator pricing unit.

---
