# Decisions

## Design extracted from founder references (pre-Milestone 0)

Sources: `docs/design/logo-*.svg`, `docs/design/screen-account-home.webp` (786×1704 ≈ 393 pt wide @2x).
Per CLAUDE.md, these override the generic tokens where they differ.

### Logo
- Mark: two-stroke "A" (mountain ridge) + small orange sun dot. Wordmark: lowercase "getaway" + orange full stop.
- Variants: `logo-mark-light.svg` (ink on warm white), `logo-mark-dark.svg` (warm white on black),
  `logo-wordmark-light.svg`, `logo-wordmark-dark.svg`. Tiles have radius 30 on a 145 box (≈ 21%).
- Logo orange is **#CB6541** and logo warm white is **#F7F4F0** (spec says #D96B3A / #F7F5F0).

### Reference screen (Account Home)
- Background sampled ≈ #F2EFE7 (warm white); cards #FFFFFF with 1 px border ≈ #D4D4D4; divider ≈ #B8B4AC.
- Primary button sampled ≈ #D3693B — full width, radius ≈ 12, ~56 pt tall, white bold label,
  leading "plus in circle" outline icon. Orange used only for the main CTA (matches "destination marker" rule).
- Header: small wordmark top-left, round avatar top-right, large bold greeting ("Good Evening Arjun!", ~28–30 pt),
  then a regular subtitle (~18 pt).
- Trip card: radius ≈ 12, padding ≈ 20, text column left (destination ~26 pt medium, group name ~20 pt,
  dates ~18 pt, status line "Planning • 4 people" ~15 pt), destination photo on the right ~45% of width
  fading into white with a horizontal gradient. **This photo fade is an intentional exception to "no gradients".**
- Typography: geometric grotesk with single-storey "a" and tight tracking. Font file not supplied —
  **open question for founder: which font?** Until answered, use Inter (spec fallback).
- No bottom tab bar on Account Home.

### Token decisions
- `orange` = #CB6541 (brand, from logo) — confirm with founder vs #D96B3A / sampled #D3693B.
- `warmWhite` = #F7F4F0 (from logo).
- Other tokens as in spec section 14.

### Open questions for the founder
1. Font family for headings and body.
2. The screen repeats "Here are your present getaways" twice — is the lower section meant to be "Past getaways"?
3. Spec says Account Home shows Travel Groups + active + recent trips; the screen shows trips only
   (group name on each card). Assumed: follow the screen, with groups reachable from each card / a later section.
4. Destination photos: source for trip card images (Google Places photos via the edge function, or a placeholder set)?
