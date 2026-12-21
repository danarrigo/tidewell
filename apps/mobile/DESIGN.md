---
name: Tidewell for Android
description: The web app on a phone - quiet slate neutrals, near-black primary actions, and a slate tide chart on Today.
colors:
  shell: "#FFFFFF"
  on-shell: "#020617"
  on-shell-muted: "#64748B"
  primary: "#0F172A"
  on-primary: "#FFFFFF"
  primary-container: "#F1F5F9"
  on-primary-container: "#020617"
  tide-fill: "#E2E8F0"
  tide-line: "#64748B"
  tide-over: "#E11D48"
  buoy: "#E11D48"
  on-buoy: "#FFFFFF"
  warn-container: "#FFF1F2"
  on-warn-container: "#BE123C"
  error: "#E11D48"
  surface: "#FFFFFF"
  surface-container: "#F8FAFC"
  surface-container-high: "#F1F5F9"
  on-surface: "#020617"
  on-surface-variant: "#64748B"
  outline: "#E2E8F0"
  outline-strong: "#7C8BA1"
  scrim: "rgba(2, 6, 23, 0.4)"
  shell-dark: "#020617"
  on-shell-dark: "#FFFFFF"
  on-shell-muted-dark: "#94A3B8"
  primary-dark: "#FFFFFF"
  on-primary-dark: "#020617"
  primary-container-dark: "#1E293B"
  on-primary-container-dark: "#FFFFFF"
  tide-fill-dark: "#1E293B"
  tide-line-dark: "#94A3B8"
  tide-over-dark: "#FB7185"
  buoy-dark: "#FB7185"
  on-buoy-dark: "#020617"
  warn-container-dark: "#4C0519"
  on-warn-container-dark: "#FDA4AF"
  error-dark: "#FDA4AF"
  surface-dark: "#020617"
  surface-container-dark: "#0F172A"
  surface-container-high-dark: "#1E293B"
  on-surface-dark: "#F1F5F9"
  on-surface-variant-dark: "#94A3B8"
  outline-dark: "#1E293B"
  outline-strong-dark: "#64748B"
  scrim-dark: "rgba(0, 0, 0, 0.5)"
typography:
  title:
    fontFamily: "Roboto, sans-serif"
    fontSize: "28sp"
    fontWeight: 600
    lineHeight: "34sp"
    letterSpacing: "-1px"
  body:
    fontFamily: "Roboto, sans-serif"
    fontSize: "16sp"
    fontWeight: 400
    lineHeight: "22sp"
  body-strong:
    fontFamily: "Roboto, sans-serif"
    fontSize: "16sp"
    fontWeight: 500
    lineHeight: "22sp"
  support:
    fontFamily: "Roboto, sans-serif"
    fontSize: "14sp"
    fontWeight: 400
    lineHeight: "20sp"
  support-strong:
    fontFamily: "Roboto, sans-serif"
    fontSize: "14sp"
    fontWeight: 500
    lineHeight: "20sp"
  time:
    fontFamily: "Roboto, sans-serif"
    fontSize: "14sp"
    fontWeight: 500
    lineHeight: "20sp"
    fontFeature: "tnum"
  label:
    fontFamily: "Roboto, sans-serif"
    fontSize: "11sp"
    fontWeight: 500
    lineHeight: "16sp"
    letterSpacing: "1.3px"
rounded:
  box: "6dp"
  chip: "8dp"
  field: "8dp"
  container: "12dp"
  full: "9999dp"
spacing:
  xs: "4dp"
  sm: "8dp"
  md: "12dp"
  lg: "16dp"
  xl: "20dp"
  xxl: "28dp"
  gutter: "20dp"
components:
  tab-header:
    backgroundColor: "{colors.shell}"
    borderBottom: "hairline {colors.outline}"
    textColor: "{colors.on-shell}"
    typography: "{typography.title}"
    padding: "0 20dp 12dp"
    height: "56dp"
  fab:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.container}"
    size: "56dp"
  button-filled:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.support-strong}"
    rounded: "{rounded.chip}"
    padding: "0 20dp"
    height: "48dp"
  button-filled-disabled:
    backgroundColor: "{colors.surface-container-high}"
    textColor: "{colors.on-surface-variant}"
    rounded: "{rounded.chip}"
  button-text:
    textColor: "{colors.primary}"
    typography: "{typography.support-strong}"
    height: "48dp"
  chip-filter:
    textColor: "{colors.on-surface}"
    typography: "{typography.support-strong}"
    rounded: "{rounded.chip}"
    padding: "0 12dp"
    height: "40dp"
  chip-filter-selected:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    rounded: "{rounded.chip}"
  trailing-chip:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    padding: "3dp 8dp"
  trailing-chip-warn:
    backgroundColor: "{colors.warn-container}"
    textColor: "{colors.on-warn-container}"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    padding: "3dp 8dp"
  list-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
    padding: "8dp 16dp 8dp 0"
    height: "60dp"
  task-checkbox:
    textColor: "{colors.on-primary}"
    rounded: "{rounded.box}"
    size: "22dp"
  search-field:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
    rounded: "{rounded.chip}"
    padding: "0 20dp"
    height: "48dp"
  week-day-selected:
    backgroundColor: "{colors.on-shell}"
    textColor: "{colors.shell}"
    rounded: "{rounded.chip}"
    height: "56dp"
  nav-bar:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface-variant}"
  nav-bar-indicator:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
---
# Design System: Tidewell for Android

## Overview

**North Star: the web app, on a phone.**

Tidewell on Android should feel like the same product as the web app: the same quiet slate neutrals, the same near-black primary actions, the same small uppercase list headings and large tight page titles, and the same light, dark and system themes. Android keeps what makes it a good phone app: Material structure (nav bar, FAB, system Back, edge to edge, 48dp targets) and a phone-first single column. The web app's Tailwind classes in `apps/web/src/style.css` are the reference; when the two disagree, follow the web.

Today keeps its one signature: the tide chart, a computed curve of booked load drawn from real data, now in slate on the page surface instead of on a coloured shell.

**Key Characteristics:**
- White (light) or slate-950 (dark) page with hairline rules, exactly like the web header and lists.
- Near-black filled buttons and FAB in light, white in dark, matching the web `.primary-button`.
- Rose marks now, overflow, overdue and errors; there is no other accent colour.
- Done tasks are struck through in place, not hidden or moved.
- 24-hour time everywhere, tabular figures for every number that lines up (the web calendar and Today use the same clock).
- Material structure kept whole: nav bar, FAB, system Back, edge-to-edge, 48dp targets.

## Colors

Tailwind slate, the same values the web uses. `useColors()` in `src/theme/index.ts` picks the light or dark set from the system scheme; every key in the frontmatter has a `-dark` sibling.

- **Primary** (slate-900 light, white dark): filled buttons (Save, Complete), the FAB, checkbox fills, text buttons (Change, Choose, Try again), leading list icons, event start times.
- **Primary container** (slate-100 / slate-800): the selected nav-bar pill, selected filter chips, ripples. Same as the web's selected nav item.
- **Shell** (white / slate-950): the page header on every tab and the sign-in screen. It is the same colour as the surface and is separated by a hairline, as on the web.
- **Brand** (set in `app.json`): the launcher icon is the web favicon's lowercase `t` in slate-900 on white (adaptive icon background `#FFFFFF`). The splash shows the same `t` in slate-900 on white, or white on slate-950 in dark mode.
- **Surface / containers** (white, slate-50, slate-100; dark slate-950, 900, 800): screen backgrounds, nav bar, neutral chips, disabled buttons.
- **Text** (slate-950 / slate-100) and **muted text** (slate-500 / slate-400): body text, then metadata, section labels and done-task titles.
- **Outline** (slate-200 / slate-800) for hairline dividers and field borders; **outline strong** for unselected chip strokes (3:1 against the surface).
- **Buoy and tide-over** (rose-600 / rose-400): the now line and dot on the tide chart, "Now" on a live agenda row, today's date in the week strip, and overlap on the chart. The web calendar's current-time marker uses the same rose.
- **Warn** (rose-50 with rose-700 text; dark rose-950 with rose-300): the trailing chip on tasks past due. **Error** uses the same rose.
- **Tide** (slate-200 fill with a slate-500 line; dark slate-800 and slate-400).

### Named Rules
**The One Accent Rule.** Rose means now, overflow, overdue or error. Nothing else is coloured; everything else is slate, as on the web.

## Typography

**Font:** Roboto, the Android system face. The web uses Inter; Roboto is the closest system face and avoids bundling a font.

- **Title** (600, 28sp, 34sp line, -1 letter spacing): tab titles and the capture sheet, like the web `.page-title`.
- **Body / Body Strong** (400 / 500, 16sp, 22sp line): row and task titles, readout values, empty-state titles.
- **Support / Support Strong** (400 / 500, 14sp, 20sp line): metadata, subtitles, button labels, state copy.
- **Time** (500, 14sp, tabular figures): start times in the agenda's leading column.
- **Label** (500, 11sp, 1.3 letter spacing, uppercase): section headers (FOCUS, NEXT, OVERDUE), chart captions, axis hours, trailing chips, like the web `.list-heading`. A following detail after a middle dot drops to 400.

## Layout

Phone-first, single column, edge to edge. Each tab draws its header under the status bar (top inset plus 8dp) on the page surface with a hairline below it; the status bar follows the theme everywhere.

- **Gutter:** 20dp on both sides of every list, header and field.
- **Rhythm:** the 4-8-12-16-20-28dp scale. Sections are separated by 20dp above a 32dp label row; empty states start 28dp down.
- **Rows:** minimum 60dp with a hairline divider and a 48dp leading column so all titles start on one line.
- **Targets:** 48dp minimum for every touch target.
- **FAB clearance:** scroll content ends with 96dp bottom padding.
- **Today's first viewport:** title row, two-column readout (next free left, booked or overlap right), the tide plot and an hour axis; the Focus list starts directly below.

## Elevation & Depth

Flat, like the web. Depth is hairlines and the slate-50 container tone, not cards or shadows. The only raised object is the FAB, with a soft shadow.

## Shapes

Same radii as the web: 8dp for buttons, chips, fields, the search field and the selected week-day cell; 6dp for the task checkbox; 12dp for the FAB. Radio dots are round. The tide curve is the one organic shape.

## Components

### Tide Chart (signature)
`src/today/tide.ts` computes a level per 5-minute step; level 1 is the dashed FULL bank, above it is overlap. `src/today/TideChart.tsx` draws it on the page surface: a slate curve over a slate fill, a rose bar and "+N m" above overlaps, a rose now line and dot, and uppercase label hours every three hours. The whole chart is one image with a spoken summary.

### Navigation
- **Tab header (TabHeader):** page surface with a hairline, title plus a muted subtitle, up to three icon actions (Calendar adds previous and next week). Calendar's week strip sits inside it: the selected day is a near-black cell with white text, today's number is rose.
- **Nav bar:** Material native tabs on slate-50, always labelled; the selected item sits in a slate-100 pill.
- **Stack headers:** page surface, no shadow; system Back throughout.

### Buttons
- **FAB (CaptureButton):** 56dp near-black (white in dark) square with 12dp corners and a plus. One per tab.
- **Filled:** primary, 8dp corners, 48dp (40dp in the capture bar). Disabled drops to slate-100 with muted text.
- **Text:** primary support-strong label on a 48dp target.

### Lists, chips, inputs, states
- **TaskRow:** 22dp checkbox with 6dp corners, filled primary with a check when done; the title strikes through in place. Trailing chip in the warn tone when past due.
- **Filter chips:** 8dp corners, outline-strong stroke; selected fills primary container.
- **Search field:** page surface with a slate-200 border and 8dp corners, like the web search box.
- **States:** plain text blocks (loading with an indicator, failure with Try again, empty with a title and detail). No illustrations.

## Do's and Don'ts

### Do:
- **Do** check a new screen against the matching web screen first.
- **Do** use the token pairs from `src/theme/index.ts` through `useColors()` so light and dark both hold.
- **Do** keep rose for now, overflow, overdue and errors only.
- **Do** keep 48dp targets and the shared 48dp leading column.

### Don't:
- **Don't** add colours, gradients, cards or decorative shadows the web doesn't have.
- **Don't** add a second FAB or a second filled button on the same screen.
- **Don't** put a chart, illustration or decorative wave anywhere but the data-driven tide.
