# Study Dashboard for Obsidian

**Track your study time inside Obsidian.** Press play, study, press stop. Your sessions, daily goal, streak, graphs and per-subject totals build themselves on a colorful dashboard that lives in a normal note.

- One plugin, nothing else to install.
- Works on desktop, tablet and phone, in light and dark themes.
- Make as many dashboards as you like (one per exam, course or project). Each keeps its own data.
- Your data is plain Markdown notes in your vault. Nothing leaves your device.

```
┌──────────────────────────────────────────────────────────────┐
│ (73%)  Good afternoon                       SESSION 3        │
│  ring  CFA Level 1                          00:35:03  [ ■ ]  │
│        Studying Ethics since 02:55 PM                        │
│ ● Ethics   Reading standards of practice      Edit start time│
├───────────────┬───────────────┬───────────────┬──────────────┤
│ TODAY         │ THIS WEEK     │ THIS MONTH    │ STREAK       │
│ 2h 50m        │ 7h 56m        │ 22h 17m       │ 9 days       │
│ 3 sessions    │ ▲ 62% vs last │ ▲ 14% vs last │ best 14      │
├───────────────┴───────────────┴──┬────────────┴──────────────┤
│ Study time   [7d][14d][30d]      │ By subject [Week][Month]  │
│ stacked bars + dashed goal line  │ colored bars, click to    │
│                                  │ filter                    │
├──────────────────────────────────┴───────────────────────────┤
│ Activity: 26-week heatmap, darker green = closer to your goal│
├──────────────────────────────────────────────────────────────┤
│ Sessions grouped by day, each with subject, note, edit/delete│
└──────────────────────────────────────────────────────────────┘
```

## Screenshots

![Dashboard overview: header with goal ring, stat tiles, study-time graph and by-subject bars](docs/screenshot-overview.png)

![Study-time graph, subject breakdown, activity heatmap and session list](docs/screenshot-sessions.png)

---

## Contents

1. [Quick start](#quick-start)
2. [Installing](#installing)
3. [What each part of the dashboard does](#what-each-part-of-the-dashboard-does)
4. [Logging your study time](#logging-your-study-time)
5. [Subjects](#subjects) (type to search)
6. [Width on big screens](#width-on-big-screens)
7. [View all data](#view-all-data)
8. [Editing and deleting sessions](#editing-and-deleting-sessions)
9. [Clicking to filter](#clicking-to-filter)
10. [Using several dashboards](#using-several-dashboards)
11. [Settings](#settings)
12. [Commands](#commands)
13. [Build your own layout](#build-your-own-layout)
14. [Where your data lives](#where-your-data-lives)
15. [Updates](#updates)
16. [Phone and tablet tips](#phone-and-tablet-tips)
17. [FAQ and troubleshooting](#faq-and-troubleshooting)
18. [Privacy](#privacy)
19. [Roadmap](#roadmap)
20. [Development and releasing](#development-and-releasing)

---

## Quick start

1. Install and enable the plugin (see [Installing](#installing)).
2. Create a new note, for example `CFA Dashboard`.
3. Open the command palette and run **Study Dashboard: Create study dashboard**.
4. Type a name for the dashboard and press **Create**. A block is added to your note and the dashboard appears.
5. Pick a subject (or type a new one with **＋ New subject…**), optionally add a note, then press the round green **play** button.
6. When you finish, press the red **stop** button. That is one session.

That is all there is to it. Come back tomorrow and Session numbering starts again from 1.

---

## Installing

**Manual**

1. Download `main.js`, `manifest.json` and `styles.css` from the latest [release](../../releases).
2. In your vault, create the folder `.obsidian/plugins/study-dashboard/` and put the three files in it.
3. In Obsidian open **Settings → Community plugins**, turn off Restricted mode if needed, and enable **Study Dashboard**.

**With BRAT (recommended until the plugin is in the community store; it also keeps the plugin updated)**

1. Install the **BRAT** plugin from Community plugins.
2. Run **BRAT: Add a beta plugin for testing** and enter this repository's address.
3. Enable **Study Dashboard** under Community plugins.

**From the community store**

Once approved, open **Settings → Community plugins → Browse** and search for *Study Dashboard*.

The plugin works on Obsidian 1.4.0 or newer, on desktop and mobile.

---

## What each part of the dashboard does

### Header card: goal ring, greeting, timer and play button

- The **ring** (top left) shows **today's studied time as a percentage of your daily goal**. With a goal of 2 hours, 1 hour studied reads 50%, and 2 hours or more reads 100% and turns green. It only counts today, so it starts again at 0% every morning (a session counts for the day it started). It shows 0% when nothing is logged yet today, even if you studied a lot yesterday. Hover it to see the exact time, for example "1h 05m of 2h studied today".
- **Click the ring** (or the *Goal 2h/day · change* link next to it) to set the goal for this dashboard, in minutes. `0` turns the goal and the ring off. Each dashboard has its own goal, so CFA can aim for 3 hours while a lighter course aims for 1.
- The line under the dashboard name tells you where you stand: how much is left to reach your goal, that you reached it, that you are currently studying, or a nudge to keep your streak going.
- The **clock** and the round **play/stop button** sit at the top right. The clock shows the session number (Session 1, 2, 3...) and counts up live while you study. A red dot pulses while a session is running, and the card turns green.
- Below them: when idle, the **subject box** (with a colored dot) and an optional **note** field. Click the subject box and type to search your subjects, use the arrow keys and Enter (or tap) to pick one. If what you typed is new, choose *Add “your text”* and it is saved to your list when you start the session. While running, you see the subject, the note, and an **Edit start time** link.

### Stat tiles

| Tile | What it shows |
| --- | --- |
| **Today** | Time studied today and how many sessions. |
| **This week** | Time since the start of the week, with a ▲/▼ percentage compared with the *same stretch* of last week (so Wednesday is compared with last Wednesday, not with a full week). |
| **This month** | Month to date, compared in the same way with last month. |
| **Streak** | Consecutive days you reached the daily minimum, plus your best streak ever. The streak does not break just because you have not studied *yet* today. Press the small pencil on this tile to change the minimum for this dashboard. |

### Study time graph

- Bars show the last 7, 14 or 30 days (switch with the buttons at the top right of the card).
- Each bar is **stacked by subject**, using each subject's color, so you can see at a glance what you worked on.
- The **dashed green line** is your daily goal.
- Hover over a bar (or tap it on a phone) to see that day's total and top subjects in the line above the graph. Click or tap to filter the session list to that day.

### By subject

- Colored bars ranking your subjects by time, with the number of days you studied each one and its share of the total.
- Switch between **Week**, **Month** and **All**.
- Click a subject to filter the session list to it. Click again to clear.
- The gear opens subject management.

### Activity heatmap

- One square per day for the last 26 weeks, like a contribution calendar.
- The darker the green, the closer you got to your daily goal (the four shades are roughly under 25%, 25–50%, 50–100% and goal reached).
- Today has an outline. Hover for the date and time studied, click to filter the session list to that day.

### Sessions

- Every session, newest first, **grouped by day** with each day's total.
- Each session shows its number, start and end time, duration, subject, and note. A green **running** badge marks the active one, and an **edited** badge marks sessions you changed by hand.
- The pencil edits a session, the bin deletes it.
- By default the 10 most recent are shown. **Show all** reveals the rest.

---

## Logging your study time

**Start.** Choose a subject and optionally write a note, then press the green play button. A note for the session is created immediately, so even if Obsidian closes, the start time is safe.

**Stop.** Press the red button. The end time and duration are saved.

**Session numbers.** Sessions are called *Session 1, Session 2, Session 3...* for each day. The next day starts again at Session 1. Old days are kept until you delete them.

**Midnight.** A session that runs past midnight counts towards the day it started.

**Only one at a time.** A dashboard can have one running session at a time. Different dashboards can each have their own.

**Status bar (desktop).** While a session runs, the status bar at the bottom of Obsidian shows a live timer, so you can see it from any note.

**Forgot to stop?** If a session has been running for 12 hours or more, the dashboard warns you. When you press stop, you are asked to enter when it really ended instead of recording a huge session.

---

## Width on big screens

On a wide monitor the dashboard uses **75%** of the window and sits in the middle, so it is not stretched edge to edge. Use the small **slider at the top left** of the dashboard (50% to 100%) to make it narrower or wider. It is saved per dashboard, and the default for new dashboards is in the settings. On phones and narrow panes the slider is hidden and the full width is used. This applies to the all-in-one `study-dashboard` block.

---

## View all data

The **Data** card at the bottom has a **View all data** button. It opens a table of every session you have logged: date, session number, start, end, duration, subject and note, plus totals. Search it, click a column heading to sort, click a row to open that session's note, **Copy CSV** to paste into a spreadsheet, or **Save CSV to vault** to write `<sessions folder>/<dashboard id>-export.csv`.

---

## Subjects

Subjects work like tags. Each one has its own color, used everywhere: the subject box dot, the graph, the subject bars, the session cards.

- **Add one:** type a new name in the subject box and start the session. It is added to your list automatically. The same happens when you type a new subject while editing a session.
- **Remove one:** press the gear icon in the *By subject* card and use the bin next to it.
- Removing a subject only removes it from the dropdown. Past sessions keep their subject, and the stats still count them.
- Names are matched ignoring upper/lower case, so *Ethics* and *ethics* are the same subject and get the same color.
- Leaving the subject empty files the session under **No subject**.

---

## Editing and deleting sessions

Press the **pencil** on any session. You can change:

- date,
- start time and end time,
- subject,
- note.

This works for finished sessions and for a running one (for example to correct a late start). To turn a finished session back into a running one, clear the end time.

**Automatic history.** Whenever you change something, the plugin writes a line at the bottom of that session's note, for example:

```
## Edit history

- 2026-12-09 19:40 — start: 18:00 → 18:15; end: 19:00 → 19:30
- 2026-12-10 08:05 — date: 2026-12-09 → 2026-12-08; subject: "FRA" → "Ethics"
```

So you can always see what a session looked like before.

**Good to know**

- If the end time is earlier than the start time, the session is treated as ending the next day (useful for late-night study).
- If you move a session to another date, it gets the next free session number on that day.
- **Delete** moves the session's note to Obsidian's trash (according to your Obsidian "Deleted files" setting), after asking for confirmation.

---

## Clicking to filter

The dashboard is interactive. Click any of these and the **Sessions** list narrows down:

- a **bar** in the study time graph (that day),
- a **square** in the activity heatmap (that day),
- a **subject** in the By subject card.

Active filters appear as blue chips at the top of the Sessions card. Click a chip to remove that filter. You can combine a day and a subject.

---

## Using several dashboards

Create as many dashboards as you want, for example *CFA*, *CA Finals* and *Languages*. Each dashboard has:

- its own note and block,
- its own folder of sessions (`Study Logs/<dashboard id>/`),
- its own subject list, colors and statistics.

They never mix. To add another, open a new note and run **Create study dashboard** again.

You can see all dashboards, manage their subjects, or make the plugin forget one under **Settings → Study Dashboard**. Forgetting a dashboard does **not** delete its session notes.

---

## Settings

Open **Settings → Community plugins → Study Dashboard**.

| Setting | What it does | Default |
| --- | --- | --- |
| **Sessions folder** | Where session notes are stored. Each dashboard gets a subfolder. Changing it does not move existing notes. | `Study Logs` |
| **Week starts on** | Monday or Sunday. Affects "This week", comparisons and the heatmap columns. | Monday |
| **Daily goal (default)** | Minutes you want to study per day. Drives the ring, the goal line and the heatmap shading. `0` turns the goal off. Each dashboard can set its own by clicking the ring. | 120 |
| **Dashboard width (default)** | How much of the window the dashboard uses on wide screens (50 to 100%). Each dashboard also has its own slider at the top. Narrow windows and phones always use the full width. | 75% |
| **Streak minimum (default)** | Minutes you need in a day for it to count towards your streak. Every dashboard starts with this value, and each one can override it with the pencil on its Streak tile (for example 30 minutes for studying, 4 hours for work). | 30 |

The same page lists your dashboards, with buttons to manage subjects or forget a dashboard.

---

## Commands

Open the command palette (Ctrl/Cmd + P) and search for the command name.

| Command | What it does |
| --- | --- |
| **Create study dashboard** | Asks for a name and inserts a dashboard into the current note (or creates a note if none is open). |
| **Start or stop study session** | Starts or stops a session without opening the dashboard. If you have several dashboards, you pick one. Starting this way reuses the last subject. Great for a hotkey or the mobile toolbar. |
| **Convert dashboard to custom blocks** | Replaces the all-in-one dashboard in the current note with separate blocks you can rearrange. See below. |
| **Update custom dashboard (add missing blocks)** | After an update adds a new block type, adds the missing ones at the end of your custom layout. |

---

## Build your own layout

By default your note contains **one** block:

````
```study-dashboard
id: cfa
```
````

The plugin draws the whole dashboard from it. That is why **every plugin update improves your existing dashboards automatically**: new charts and tweaks just appear.

If you want full control of the layout, run **Convert dashboard to custom blocks**. The single block is replaced with separate ones, each under its own heading, which you can reorder, delete, or surround with your own text and other notes:

| Block | Shows |
| --- | --- |
| `study-timer` | The header card with ring, clock, play button, subject and note |
| `study-stats` | The four stat tiles |
| `study-graph` | The stacked study time graph |
| `study-subjects` | The by-subject breakdown |
| `study-heatmap` | The activity heatmap |
| `study-sessions` | The session list |
| `study-data` | The "View all data" card |

Each block just needs the dashboard id:

````
```study-graph
id: cfa
```
````

You can also put the same block in several notes, for example just the timer on your daily note. All blocks of one dashboard stay in sync, including the click-to-filter behaviour.

**Trade-off:** a custom layout is yours, so new block types introduced by future updates are not added automatically. Run **Update custom dashboard (add missing blocks)** whenever you want them, and delete any you do not need.

---

## Where your data lives

Every session is an ordinary note named like `2026-12-09 Session 1.md` inside `Study Logs/<dashboard id>/`. At the top of each note is its data:

```yaml
---
dashboard: "cfa"
session: 1
date: 2026-12-09
start: "2026-12-09T18:00:00"
end: "2026-12-09T19:10:00"
duration: 70
subject: "Ethics"
note: "Chapter 3"
edited: false
---
```

| Field | Meaning |
| --- | --- |
| `dashboard` | Which dashboard the session belongs to. |
| `session` | The number for that day. |
| `date` | The day the session started. |
| `start`, `end` | Local date and time. `end` is empty while the session is running. |
| `duration` | Length in minutes (empty while running). |
| `subject`, `note` | What you studied and your note. |
| `edited` | `true` once you have edited the session. |

Because they are plain notes you can:

- write anything you like below the data (what you learned, links, questions),
- search them, link to them and sync them like any note,
- query them with Dataview or Bases, for example:

````
```dataview
TABLE subject, duration AS "min", note
FROM "Study Logs/cfa"
WHERE dashboard = "cfa"
SORT start DESC
```
````

- edit the data by hand. The dashboard reads it again as soon as you save.

The only things stored outside your notes are plugin settings and the subject list for each dashboard (in the plugin's own `data.json`).

---

## Updates

The dashboard is drawn by the plugin, not stored in your note. When the plugin updates, every dashboard picks up the changes the next time it is shown. Updating only replaces plugin code. **Your session notes are never rewritten by an update.** If a future version needs a different note format, it will migrate your data safely rather than discard it.

- **BRAT** checks for updates automatically.
- **Community store** shows an *Update* button under Settings → Community plugins.
- **Manual installs:** replace the three files and reload Obsidian.

---

## Phone and tablet tips

- The layout adapts to the width of the note, so it also works in a narrow side pane, a split view or a very wide monitor.
- Buttons and inputs get larger tap targets on touch devices.
- Tap a bar in the graph to see its details in the line above it (there is no hover on touch screens).
- For one-tap logging from anywhere, add **Start or stop study session** to your mobile toolbar (Settings → Mobile → Configure).
- Obsidian may pause timers in the background on a phone. That is fine: the start time is saved in the note, so the elapsed time is always correct when you come back.
- Sync your vault as you normally do. A session started on your phone shows as running on your laptop.

---

## FAQ and troubleshooting

**The dashboard shows "no dashboard id in this block".**
The block needs a line `id: something`. Run **Create study dashboard** to generate a valid one.

**I pressed Start but nothing happened.**
A session may already be running on this dashboard (possibly started on another device). Look for the green *running* badge in the session list, stop it, then start again.

**My sessions are missing after I moved my vault or renamed the folder.**
The plugin looks in the **Sessions folder** from settings. Point the setting at the folder that holds your session notes, or move the notes back. They are identified by the `dashboard` field in their data.

**Two devices both show a running session.**
This can happen if you start at the same moment on two devices before they sync. Stop or delete one of them.

**The week or streak numbers look off by a day.**
Check **Week starts on** in settings. Remember that a session counts for the day it *started*, and that the streak needs at least the streak minimum in a day. You can see it on the Streak tile ("... /day to count") and change it with the pencil.

**Can I log time I forgot about?**
Yes: start a session, then press the pencil and set the real date and start/end times. Or create a note by hand using the format above.

**Can I change the colors?**
Subject colors are chosen automatically and consistently from their names. Theme colors follow your Obsidian theme. If you want to customize further, every element has a class starting with `sd-`, so you can target it with a CSS snippet.

**Will deleting the plugin delete my data?**
No. Your sessions are normal notes in your vault and stay there.

---

## Privacy

Everything stays in your vault. The plugin makes no network requests, collects no analytics and has no accounts.

---

## Roadmap

Planned next:

- A **Productivity dashboard** for the whole day: wake and sleep time, hours awake, screen time, productive time, and a good-day / bad-day verdict.
- A **Work dashboard** with its own fields.

Ideas and bug reports are welcome as GitHub issues.

---

## Development and releasing

```
npm install
npm test        # logic tests: stats, streaks, comparisons, edit history, layout helpers
npm run build   # type-check and produce main.js
npm run dev     # rebuild on change
```

To release a new version:

1. Update `version` in `manifest.json` and `package.json`, and add the version (with the minimum Obsidian version) to `versions.json`.
2. Tag the commit with **exactly** the version number, with no `v` (for example `1.0.1`) and push the tag. The included GitHub Action builds the plugin and attaches `main.js`, `manifest.json` and `styles.css` to a release. If you create the release by hand, attach those three files yourself.
3. First time only: submit a pull request that adds the plugin to `community-plugins.json` in `obsidianmd/obsidian-releases`. After approval, every release shows up as an update for users.

The tag, the `version` in `manifest.json` and the release must all match, otherwise BRAT and the store will complain.

---

MIT licensed. Made by Tanish Vijay.
