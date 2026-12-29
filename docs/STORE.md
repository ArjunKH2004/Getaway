# Store submission notes (draft)

> Drafts for the founder to review. Have the privacy answers checked against the final build.

## Google Play: background location declaration

**Feature that uses background location (one feature only):**
"Share your live location with your trip group for safety during an active trip."

**Why it needs background access:**
Members of a trip group choose to share their location with each other while they travel
(treks, hill roads, beaches) so they can find each other and know everyone is OK. Sharing must
continue when the phone is locked or the app is closed. Sharing is off by default, is started only
by the person themselves, applies to one active trip, always has an end time (end of today, a set
number of hours, or the end of the trip), and stops automatically. A persistent notification shows
while sharing, with a way to stop.

**Prominent disclosure shown before the permission prompt (in-app):**
"Getaway will share your location, battery level and whether you're moving with the people on
<trip>, so you can find each other. Only people on this trip can see it. It keeps sharing when the
app is closed, until the time you pick or the end of the trip. Stop any time."

**This is not monitoring:** nobody can turn on sharing for someone else; there is no history
(only the latest position is stored, deleted 24 h after the trip ends).

### 30-second demo video script
1. (0–5 s) Open a trip that's in progress → Map tab → "Share my location with the group".
2. (5–12 s) The disclosure screen: point out "location", "when the app is closed", the end time.
3. (12–18 s) Pick "Until the trip ends" → Continue → system prompt → "Allow all the time" in Settings.
4. (18–24 s) Lock the phone: the "Sharing location with Goa Getaway" notification is visible.
5. (24–30 s) On a second phone, the first person's avatar moves on the trip map; tap "Stop" on the bar.

## Permission purpose strings
- Location (when in use): "Getaway shows your position on the trip map and, if you choose, shares it with your trip group."
- Location (always): "If you choose to share your location until the trip ends, Getaway keeps sharing it with your trip group when the app is closed. You can stop any time."
- Photos: "Pick photos to add to your trip memories. Only your trip group can see them."
- Camera: "Take a photo of a receipt or a trip memory."
- Notifications: asked in context ("Get trip updates?") after the first trip is created.

The app works fully with "While Using" only: sharing then continues only while Getaway is open.
