# Office World Cup 2026 — Design System
<!-- v1.0 | 2026-06-14 | Extracted from the FIFA World Cup 2026 (USA·Canada·Mexico) official schedule poster -->

> **Source of truth.** Every UI surface in this app must follow this file. When in doubt, copy the values here verbatim. Pay special attention to **Section 7 (Do's and Don'ts)**.

---

## 1. Visual Theme & Atmosphere

This is **official tournament broadsheet** energy — the printed FIFA World Cup 2026 wall poster translated to screen. The feeling is *civic and ceremonial*: a global event that three nations are hosting together. It should feel authoritative and exciting at the same time, like a stadium scoreboard crossed with a sports almanac.

The foundation is a warm **cream "paper"** background, never stark white. On top of it sit crisp, lightly-bordered information cards with generous internal structure — this is an **infographic aesthetic**, where data (fixtures, scores, standings) is the hero and is presented in clean, scannable blocks with dividers and stat pairings. Density is *medium-high but orderly*: lots of information, but every block is squared-off, aligned to a grid, and breathing on a cream margin.

Type does the shouting. Headlines are **heavy, condensed, uppercase** — they stack like a poster lockup. Navy is the institutional voice; **red** is the spark of energy reserved for the year, live state, and key numbers; **gold** is the ceremonial highlight reserved for victory, finals, and champions. Color is used with discipline — three accents, each with a *job* — so the interface never feels like confetti. Motion is minimal and dignified: a single composed entrance, restrained hovers. A coworker should open this and feel they've walked into an official tournament HQ, not a toy.

---

## 2. Color Palette & Roles

| Color name      | Hex        | Role                                    | Intent |
|-----------------|------------|-----------------------------------------|--------|
| Navy            | `#16244C`  | Primary brand, headings, primary buttons, nav | The institutional, trustworthy voice of the tournament |
| Navy 700        | `#21356C`  | Hover state for navy surfaces           | Lift without losing gravity |
| Navy 900        | `#101B3A`  | Deep CTA blocks, footer, dark cards     | Premium, ceremonial container |
| Red             | `#E11530`  | Energy accent: the "2026", live/joker badges, key stat | Urgency, the heartbeat — used sparingly |
| Red 700         | `#C0102A`  | Hover for red surfaces, error text      | — |
| Gold            | `#C69A3A`  | Ceremonial highlight: champion, final, points | Victory, prestige — never decoration |
| Gold Light      | `#E6CD86`  | Gold on dark backgrounds, subtle gold fills | Readable gold on navy |
| Cream           | `#F4EEDE`  | Page background ("paper")               | Warm, editorial canvas — never pure white |
| Paper           | `#FFFDF8`  | Card / surface background               | The "printed card" that sits on the cream |
| Ink             | `#16244C`  | Body heading text (= Navy)              | — |
| Ink Muted       | `#43507A`  | Body copy on paper                      | Readable secondary text |
| Ink Faint       | `#8089A0`  | Captions, metadata, placeholders        | Quiet supporting detail |
| Hairline        | `rgba(22,36,76,0.12)` | Borders, dividers on paper   | Thin structural lines, infographic grid |
| Cream Hairline  | `#E7DFC9`  | Dividers on cream / between paper cells  | Warm divider |
| Success         | `#1E8E5A`  | Correct prediction, positive movement   | Earned points / climbing |
| Success Soft    | `#E6F2EA`  | Success row/badge background            | — |
| Warning         | `#B57E12`  | Spam/notice callouts (uses gold family) | On-brand caution |
| Warning Soft    | `#FBF1D9`  | Warning callout background              | — |

**Chromatic relationships.** Navy + Red + Gold on Cream is a *flag-and-medal* palette — it reads instantly as "international football". Keep the ratio roughly **70% navy/cream structure, 20% gold, 10% red**. Red and gold must never sit in large adjacent fills (they vibrate); separate them with navy or cream. The signature effect is **navy stat-blocks with a single gold or red value** — e.g. a navy card where only the points number is gold.

---

## 3. Typography Rules

**Families.**
- **Display / headings / buttons / stats:** `Barlow Condensed` — a tall, athletic, condensed grotesque. It captures the heavy poster lockup ("FIFA WORLD CUP 2026") and lets big uppercase headings fit narrow columns. Always uppercase for H1–H3 and buttons.
- **Body / UI / labels:** `Barlow` — the upright sibling. Humanist, neutral, highly legible for fixtures, copy, and form fields.

Both are loaded via `<link>` from Google Fonts in the root layout. Self-hosting via `next/font` is a future optimization.

| Role          | Font             | Size (px)     | Weight | Line Height | Letter Spacing | Notes |
|---------------|------------------|---------------|--------|-------------|----------------|-------|
| Display Hero  | Barlow Condensed | 56–72 (clamp) | 800    | 0.88        | -0.01em        | UPPERCASE, poster lockup; stack lines |
| H1            | Barlow Condensed | 34–40         | 800    | 0.95        | 0              | UPPERCASE |
| H2 (section)  | Barlow Condensed | 24–28         | 700    | 1.0         | 0.01em         | UPPERCASE |
| H3 / Stage    | Barlow Condensed | 18–20         | 700    | 1.1         | 0.04em         | UPPERCASE |
| Eyebrow/Label | Barlow           | 12            | 700    | 1.2         | 0.12em         | UPPERCASE; gold or ink-faint |
| Body          | Barlow           | 15–16         | 400/500| 1.5         | 0              | sentence case |
| Body Strong   | Barlow           | 15–16         | 600/700| 1.5         | 0              | names, emphasis |
| Caption/Meta  | Barlow           | 12–13         | 500    | 1.4         | 0.01em         | ink-faint |
| Stat Number   | Barlow Condensed | 24–48         | 800    | 1           | 0              | gold or red; `tnum` |
| Button        | Barlow Condensed | 16–18         | 700    | 1           | 0.04em         | UPPERCASE |
| Table figure  | Barlow           | 14–15         | 600    | 1.3         | 0              | use `font-variant-numeric: tabular-nums` |

**OpenType.** Use **tabular numerals** (`tnum`) everywhere numbers align in columns — scores, points, ranks, dates. Headlines may use default figures.

---

## 4. Component Stylings

### Buttons
- **Primary (Navy):** bg `#16244C`, text `#FFFDF8`, Barlow Condensed 700 uppercase 16px, padding `12px 20px`, radius `12px`, shadow **Standard**. Hover: bg `#21356C`, translateY(-2px), shadow **Elevated**. Active: translateY(0). Focus: `0 0 0 4px rgba(22,36,76,0.25)`. Disabled: opacity 0.55, no transform.
- **Accent (Red):** bg `#E11530`, text white. Hover bg `#C0102A`. Reserve for *destructive or maximally urgent* actions only (rare here).
- **Gold pill (Ceremonial):** bg `#C69A3A`, text `#16244C`. Used for "FINAL"/champion tags, not general actions.
- **Ghost:** transparent, text Navy, border `1px solid rgba(22,36,76,0.2)`. Hover: bg `rgba(22,36,76,0.05)`.

### Cards (the "printed card")
- bg `#FFFDF8`, border `1px solid rgba(22,36,76,0.12)`, radius `16px`, padding `16–20px`, shadow **Ambient**. 
- **Accent bar:** many cards carry a `4px` top bar — navy by default, **gold** for finals/champion surfaces, **red** for live.
- **Navy stat card variant:** bg `#101B3A`, text `#FFFDF8`, label in `#E6CD86`, the key figure in gold or white. Shadow **Elevated** with navy tint.

### Inputs / Forms
- bg `#FFFDF8`, border `2px solid rgba(22,36,76,0.15)`, radius `12px`, padding `12px 14px`, text Ink 15px Barlow.
- Placeholder: Ink Faint `#8089A0`.
- Focus: border `#16244C`, ring `0 0 0 4px rgba(22,36,76,0.15)`, no outline.
- Error: border `#C0102A`, helper text `#C0102A`.
- Labels above field: Eyebrow style (Barlow 700, 12px, uppercase, letter-spacing 0.08em, Ink Muted).
- `<select>` follows the same box; use a custom navy chevron.

### Navigation (top bar)
- Sticky, bg `rgba(255,253,248,0.85)` + `backdrop-blur`, bottom border Hairline.
- Logo: Barlow Condensed 800 uppercase, Navy with a Red dot/accent.
- Links: Barlow Condensed 700 uppercase 15px, letter-spacing 0.03em. Inactive: Ink Muted. Hover: bg `rgba(22,36,76,0.06)`. **Active: bg `#16244C`, text `#FFFDF8`, radius pill** (or a 2px gold underline — pick one and keep it consistent; this system uses the **navy pill**).

### Badges / Tags
- Default: bg `rgba(22,36,76,0.08)`, text Navy, Barlow 700 11px uppercase, radius pill, padding `4px 10px`.
- **Points / earned:** text/bg gold family. **Live / joker:** red family. **Locked:** Ink Faint + 🔒.
- Stage pill (fixtures): navy bg, cream text, uppercase condensed — like the poster's schedule header pills.

---

## 5. Layout Principles

**Spacing scale (4px base).**

| Token | Value | Usage |
|-------|-------|-------|
| 2xs | 4px  | icon gaps, tight inline |
| xs  | 8px  | within a control |
| sm  | 12px | label→field, list item padding |
| md  | 16px | card padding, default gap |
| lg  | 24px | between cards, section inner |
| xl  | 32px | between sections |
| 2xl | 48px | page top/bottom rhythm |
| 3xl | 64px | hero breathing room |

**Border-radius scale.**

| Token | Value | Usage |
|-------|-------|-------|
| sm  | 6px   | badges, small chips |
| md  | 12px  | buttons, inputs |
| lg  | 16px  | cards |
| xl  | 20px  | feature cards |
| 2xl | 28px  | hero/auth card |
| pill| 9999px| nav links, tags |

**Containers & grid.** App content max-width **768px** (`max-w-3xl`), centered, `16px` side padding. Auth pages are full-bleed cream with a centered `max-w-md` (≈420px) card. Stat rows use a 2- or 4-up grid that collapses to 1–2 columns on mobile. Tables/fixture lists are full container width with row dividers (Cream Hairline).

**Whitespace philosophy.** Cream margins are part of the design — let cards float on cream, don't fill edge-to-edge. Inside cards, prefer dividers over extra gaps to keep the dense infographic rhythm.

---

## 6. Depth & Elevation

Print-flat by default; depth is subtle and **navy-tinted** (shadows pick up the navy, never neutral grey).

| Level    | CSS value                                            | Usage |
|----------|------------------------------------------------------|-------|
| Flat     | `none`                                               | Dividers, table rows, inline elements |
| Ambient  | `0 1px 2px rgba(22,36,76,0.06)`                      | Resting cards, nav |
| Standard | `0 4px 12px rgba(22,36,76,0.08)`                     | Primary buttons, raised cards |
| Elevated | `0 12px 32px rgba(22,36,76,0.12)`                    | Auth card, hover state, modals |
| Deep     | `0 24px 60px rgba(22,36,76,0.18)`                    | Navy CTA blocks, key feature surfaces |

**Chromatic shadow.** Navy CTA blocks use a navy-saturated shadow (`0 16px 40px rgba(16,27,58,0.30)`) so they feel like a solid object on the cream, echoing the poster's dark trophy panel.

---

## 7. Do's and Don'ts

**Do**
1. Use **cream `#F4EEDE`** for page backgrounds and **paper `#FFFDF8`** for cards — never pure `#FFFFFF`.
2. Keep headings **Barlow Condensed, uppercase, heavy** — stack hero headlines like a poster lockup with the year in **red**.
3. Reserve **gold** strictly for victory/finals/points and **red** strictly for the year/live/urgent state. If a color isn't doing one of its jobs, use navy or ink.
4. Apply **tabular numerals** to every column of figures (scores, points, ranks) so they align.
5. Give cards a thin **navy hairline border** and let them sit on cream margins — favor **dividers** inside dense lists over big gaps.
6. Use the **4px top accent bar** to signal a card's nature: navy (default), gold (final/champion), red (live).

**Don't**
1. Don't use pure white surfaces, pure black text, or neutral grey shadows — everything is warmed toward cream/navy.
2. Don't put large red and gold fills next to each other — separate with navy or cream, or they vibrate.
3. Don't use rounded/playful display fonts (Fredoka, Baloo, etc.) or generic UI fonts (Inter, Roboto, Arial) — it breaks the broadsheet voice.
4. Don't scatter accent colors decoratively; this is a *disciplined* 3-accent system, not confetti.
5. Don't add bouncy/floating perpetual animations — motion is a single composed entrance and restrained hovers (respect `prefers-reduced-motion`).
6. Don't lowercase the headlines or buttons — H1–H3 and buttons are UPPERCASE.

---

## 8. Responsive Behavior

| Breakpoint | min-width | Usage |
|------------|-----------|-------|
| base (mobile) | 0      | single column, stacked cards |
| sm         | 640px     | 2-up stat grids, larger hero type |
| md         | 768px     | container max reached, side-by-side rows |
| lg         | 1024px    | extra cream margin only (content stays 768px) |

- **Minimum touch target: 44×44px** — steppers, nav links, buttons.
- **Navigation:** horizontally scrollable pill row on mobile (no hamburger); logo stays left.
- **Cards:** full-width with `16px` side gutters on mobile; fixed `max-w-3xl` from `md`.
- **Typography:** hero clamps `clamp(2.5rem, 8vw, 4.5rem)`; section H2 drops ~4px on mobile.
- **Stat grids:** 4-up → 2-up (sm) → 1-up considerations; tables keep horizontal scroll rather than reflow.

---

## 9. Agent Prompt Guide

**Color cheat sheet:**
`Navy #16244C · Navy700 #21356C · Navy900 #101B3A · Red #E11530 · Red700 #C0102A · Gold #C69A3A · GoldLight #E6CD86 · Cream #F4EEDE · Paper #FFFDF8 · Ink #16244C · InkMuted #43507A · InkFaint #8089A0 · Hairline rgba(22,36,76,.12) · Success #1E8E5A`

**Fonts:** Barlow Condensed (display/headings/buttons, UPPERCASE, 700–800) · Barlow (body/labels, 400–700).

**Ready-to-use prompts**
1. *"Create a fixture card on Paper with a navy top accent bar, teams in Barlow body-strong, the kickoff time in InkFaint caption, and the score in Barlow Condensed tabular numerals."*
2. *"Build the leaderboard as a Paper card table: navy uppercase condensed header, Cream-Hairline row dividers, the current user's row tinted Success-Soft, points in gold Barlow Condensed tnum."*
3. *"Design a navy stat-block (Navy900 bg) with a GoldLight eyebrow label and a gold key figure, shadow Deep — for 'matches played' / 'your rank'."*
4. *"Make the primary button: Navy bg, cream text, Barlow Condensed uppercase, radius md, shadow Standard, hover Navy700 + lift."*
5. *"Style the auth screen: full-bleed Cream with dot texture, a centered max-w-md Paper card (radius 2xl, shadow Elevated) with a navy header band, the hero lockup with the year in Red, USA/Canada/Mexico flags."*
6. *"Create a stage section header as a navy pill (cream uppercase condensed text), matching the poster's schedule-overview headers."*
