# Study Dashboard for Obsidian

Time-logging study dashboards. Press **Start**, press **Stop**, and your sessions, totals, streaks and graphs build themselves. Make as many dashboards as you like (CFA, CA Finals, ...), each with its own data.

No other plugins needed. Works on desktop and mobile.

## Quick start

1. Install and enable **Study Dashboard** (see Installing below).
2. Create a note, for example `CFA Dashboard`.
3. Run the command **Create study dashboard** (command palette) and give it a name.
4. The note now contains one block. It shows the timer, today / week / month totals, streak, a 14-day graph, a per-subject breakdown and your sessions.

Press **Start** to begin a session. Sessions are named Session 1, 2, 3... and numbering restarts every day.

## Features

- Start / Stop timer with a live clock (and a status bar timer on desktop).
- Per-session subject and note. Subjects live in a dropdown you can add to or remove from (the gear icon, or "＋ New subject").
- Edit any session (date, start, end, subject, note), including ones where you forgot to press Stop. Every edit writes a line into the session note recording what it was before and what it is now.
- Stats: today, week, month, streak (current and best), 14-day graph, per-subject time with days studied.
- Records are kept until you delete them. Deleting a session moves its note to the trash.
- Layout adapts to phone, tablet, laptop and large screens, and follows your theme (light/dark).

## Where your data lives

Each session is a normal note in `Study Logs/<dashboard id>/`, named like `2026-12-09 Session 1.md`, with frontmatter:

```yaml
dashboard: "cfa"
session: 1
date: 2026-12-09
start: "2026-12-09T18:00:00"
end: "2026-12-09T19:10:00"
duration: 70        # minutes
subject: "Ethics"
note: "Chapter 3"
edited: false
```

You can query these with Dataview or Bases, sync them like any note, and edit them by hand. Each dashboard only reads its own folder, so dashboards never mix. The folder can be changed in settings.

Subject lists and settings are stored in the plugin's own `data.json`.

## Updates

Dashboards are drawn by the plugin, not stored in your note. When the plugin updates (for example a new graph), every dashboard shows it automatically. Your session notes are never rewritten by an update. If a future version changes the note format, the plugin migrates it and keeps your data.

## Your own layout (optional)

The default `study-dashboard` block can be split into separate blocks you can reorder or remove:

- Command **Convert dashboard to custom blocks** replaces the block in the current note with `study-timer`, `study-stats`, `study-graph`, `study-subjects` and `study-sessions` blocks.
- After a plugin update adds a new block type, run **Update custom dashboard (add missing blocks)** to append what is missing. Your existing layout is left alone.

Each block looks like this:

````
```study-timer
id: cfa
```
````

## Commands

- Create study dashboard
- Start or stop study session (good for a hotkey or the mobile toolbar)
- Convert dashboard to custom blocks
- Update custom dashboard (add missing blocks)

## Installing

**Manual:** create the folder `<your vault>/.obsidian/plugins/study-dashboard/`, copy `main.js`, `manifest.json` and `styles.css` into it, then enable the plugin under Settings > Community plugins.

**With BRAT (auto-updates before store approval):** install the BRAT plugin, choose "Add beta plugin" and enter this repository's GitHub address.

**Community store:** once approved, search for "Study Dashboard".

## Publishing and releasing (for the author)

1. Put this folder in a GitHub repository. Set `author` (and optionally `authorUrl`) in `manifest.json`.
2. Update `version` in `manifest.json` and `package.json`, and add the version to `versions.json`.
3. Tag the commit with exactly the version number (for example `0.1.0`) and push the tag. The included workflow builds and attaches `main.js`, `manifest.json` and `styles.css` to a GitHub release.
4. First time only: submit a pull request adding the plugin to `community-plugins.json` in `obsidianmd/obsidian-releases`. After approval, every new GitHub release shows up as an update in users' Obsidian.

## Development

```
npm install
npm test        # logic tests (stats, streaks, edit history, layout helpers)
npm run build   # type-check and produce main.js
npm run dev     # rebuild on change
```

## Notes and limits

- A session counts towards the day it started, including sessions that run past midnight.
- Times are local to the device. If you change time zones, past sessions keep their recorded clock times.
- If two devices start a session at the same moment before syncing, you may get two running sessions; stop or edit one of them.

MIT licensed.
