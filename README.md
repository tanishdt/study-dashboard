# Study Dashboard for Obsidian

**A glanceable local revision tracker for Obsidian.** See the current revision cycle for every subject and optional topic, then mark a revision done in one click. Advanced scheduling, syllabus and resources remain available under More.

**Project and repository:** `study-dashboard`. The plugin display name is **Study Dashboard**. The internal ID and the install folder below remain unchanged so the first manual install, saved data, and existing dashboard blocks keep working.

**This is a new plugin, not a migration.** The timer and hours tracker formerly named Study Dashboard is now **[Study Log](https://github.com/tanishdt/study-log)**. You can use both plugins in the same vault. Study Dashboard uses the unique plugin ID `study-planner-dashboard`; Study Log retains its existing ID and files. This new dashboard does not move, edit, or read Study Log sessions.

## Install

Requires Obsidian 1.4.0 or newer. The plugin is designed for desktop and mobile and does not require an account, a paid service, Dataview, or a network connection to use.

**Latest stable release: [v2.0.0](https://github.com/tanishdt/study-dashboard/releases/tag/v2.0.0).** The release contains the three installable files below. Model and browser integration tests passed for the revision tracker; native Obsidian testing remains pending.

### Manual install

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest GitHub release](https://github.com/tanishdt/study-dashboard/releases/latest). The auto-generated source archive is not the installation package.
2. Create the folder `.obsidian/plugins/study-planner-dashboard/` inside your vault. If your vault uses a custom Obsidian configuration folder, use its `plugins` directory instead.
3. Place all three downloaded files directly in that folder, not inside a second nested folder.
4. Reload Obsidian. Open **Settings → Community plugins** and enable **Study Dashboard**. Obsidian’s Restricted mode must be off.

### Install from GitHub with BRAT

Install and enable **Obsidian42 – BRAT**. Run **BRAT: Plugins: Add a beta plugin for testing** and provide `tanishdt/study-dashboard`. Do not use `tanishdt/study-log`, which is the separate timer plugin. Use BRAT to update from subsequent published releases. This repository ships an Actions workflow for building and releasing the three assets when a release tag is pushed.

## Open the dashboard

- In the Obsidian command palette (**Ctrl+P** or **Cmd+P**), run **New Study Dashboard**, enter the **Exam name**, and save. In a Markdown note with no dashboard, it adds the new dashboard without changing the note’s file name, heading, or existing text. A single unused, empty dashboard block is reused. If the note is already linked, has multiple dashboard blocks, or has an unfinished code block, the form explains that saving creates a separate note instead of overwriting anything.
- **Open Study Dashboard** stays in the Markdown note you are working in. If it already has a dashboard, the command focuses it when rendered. If there is no dashboard, choose **Create a new dashboard** or **Link an existing plan**. If no Markdown note is active, it opens the manager rather than silently redirecting to a shared file.
- **Manage Study Dashboards** lists plans and lets you open a linked note, create another linked note, link or relink the current note with confirmation, rename a plan, and export a Markdown snapshot. Renaming a plan never renames its linked note. When creating a new note, an existing filename is left intact and a numbered suffix is used.
- The existing **Insert Study Dashboard** command still offers Create and Link from the Markdown editor. The code block stores both a stable `plan:` ID and a readable `exam:` label. That label records the plan name at the time the block was written. To refresh it after renaming a plan, link that note to the same plan in the manager.
- An older unlinked block still offers **Set up dashboard → Link an existing plan** so you can reconnect prior data, often named **My study plan**. A legacy note that already has a working link is left as it is unless you choose to relink it.
- Use Live Preview or Reading view to see the dashboard. Source mode shows the block. **Ctrl+E** toggles views of the same note; it does not change its filename or heading.

## Daily workflow (v2.0)

- Open your existing note; the new revision tracker is the default. Your exam names, note links, subjects, topics and existing review dates are retained.
- Choose **+ Subject**. Start at Cycle 1, or enter the current cycle if you've already revised it. No due dates or named schedules are required.
- **Topics are optional.** Choose **+ Topic** on a subject to track individual topics independently. A subject with topics displays their current cycle or range (for example, Cycles 1–3); its earlier subject-level history remains available through Edit.
- Choose **Done** to finish the current revision and advance to the next cycle. Undo the last action with the curved arrow. Choose **⋯** to rename an item, set its current cycle, or see its dated completion history.
- The cycle number means the next/current revision, not the number of completed reviews. Existing completed rounds initialize the display. Manually setting the current cycle changes the displayed starting point without creating fictitious dated reviews or deleting any recorded completions.
- If an active scheduled round is pending, Done completes that round; otherwise it records an unscheduled review. Archived schedules remain archived and their historical completions are counted.
- Choose **More** to open the original scheduling, reading material, question banks, syllabus and layout preferences. Use **Back to revision tracker** to return. The full advanced controls remain optional and are described below.

## Advanced view: 1. Build the syllabus

At the top, click **+ Subject** and give it a name. Every item has its own status: **Not started**, **In progress**, or **Done**. Under any item, click **Add …** to nest another item. You can start with a single level and add detail later. Parent items collapse individually. Find an item by name or filter by status; ancestor paths remain visible so you can see where it belongs.

Click **Customize** to change **Top-level label** and the list of **Nested labels**:

| Use case | Top-level label | Nested labels |
|---|---|---|
| CA | Subject | Chapter, Topic, Subtopic |
| CFA | Subject | Reading, LOS, Concept |
| Language study | Course | Unit, Skill, Exercise |
| Independent research | Project | Theme, Question, Source |

The last label repeats at deeper levels if needed. Renaming labels changes presentation only, not your items or tracking data. In an item's **Edit** form, change its name, status or parent. Deleting an item asks for confirmation, then removes its nested items and revision rounds. Question banks attached to removed items stay in the plan and become unlinked.

Syllabus completion is calculated from **leaf items only**, so a chapter and each of its topics do not all count towards the same total. A single item with no children counts as one leaf; after you add children, the children determine its progress.

## 2. Run multiple revision cycles

**Revision cycles** is the first panel by default. Its summary shows past-due rounds, rounds due today, next pending date, and completed rounds across active cycles and one-offs.

1. Choose **New revision cycle**.
2. Name it (for example, **First review**, **Before mocks**, or **March weak topics**).
3. Choose the start date.
4. Specify offsets as days from that date, not from the previous round. `0, 7, 30` puts Round 1 on the start date, Round 2 seven days later, and Round 3 thirty days later.
5. Select all topics, one subject or subtree, or a single leaf item. The form previews **topics × rounds**. Scheduling a branch uses its current leaf topics. Later syllabus additions do not retroactively change a cycle.
6. Save. Each selected topic gets its own round at every offset.

A topic can be part of several cycles at the same time. Finishing a round in **First review** does not finish it in **Before mocks**. On each cycle card, see completed rounds, fully revised topics, overdue rounds, planned offsets, and the earliest pending date. **View rounds** selects that cycle; **Repeat** starts a new cycle with its offsets and syllabus scope as a starting point, without changing the old cycle.

### Daily workflow

- **Pending** shows all unfinished rounds, in date order.
- **Due now** shows unfinished rounds due today or earlier; **Overdue** shows only earlier ones.
- **Upcoming** shows dates after today.
- **Completion history** shows completed rounds with completion and original due dates, newest completion first.
- **Cycle** filters to one named cycle, archived cycles included, active cycles plus one-offs, or the entire plan.
- Click **Done** on a round to record today as its completion date. **Undo** reopens it. Use the round’s **Edit** button to change its next due date or remove an individual round.
- **Edit cycle** renames or archives a cycle. Archived rounds remain available in its history and are excluded from active aggregates. Unarchive to return them to the active queue.
- For an item that does not need a named group cycle, use **Schedule one-off revisions** in the syllabus. This uses the offsets from **Customize**. After the initial one-off series exists, use **Add one-off revision** to assign an individual additional date.

### Example

If you start **Fixed Income first pass** on 1 January with offsets `0, 7, 30`, Round 1 is due 1 January, Round 2 on 8 January, and Round 3 on 31 January. You can start another **Mock review** cycle on 6 January for only **Duration**. Marking Duration done in Mock review does not change any round in Fixed Income first pass.

To add an existing subject to a cycle already underway, open **Edit cycle → Attach existing subject**. This schedules only topics that have not been scheduled in that cycle, using its original start date and offsets. Earlier completion history and due dates stay as they were; newly attached rounds can already be overdue.

## 3. Reading, question banks, and revision stages

**What to revise next** is the top workspace. Each subject shows the first pending stage from its active cycles, its round progress, and the next unfinished reading or question bank. The stage selector can show another round without changing the schedule. If there is no scheduled revision yet, the checklist is scoped to **Before first revision**.

- Add reading material or a question bank from the quick actions at the top. Give it a name and choose a **subject** or **All subjects** under **Linked subject**. This is scoped to the current dashboard, not to other plans. All subjects also includes subjects added later. Reading material can be a textbook, notes, a PDF, or a lecture series.
- Check **Optional** to include counts and notes. A count is not required. When a question count is set, **+1** updates the cumulative count separately from the round’s Done checkbox. A shared question bank has one plan-wide question counter and contributes once to the plan total, no matter how many subjects show it.
- The resource checkbox appears in both the top workspace and the lower list. Check it in either place and both reflect the new state immediately. The checkbox is scoped to that subject, named cycle, and round, so future rounds start unchecked and completed rounds keep their history.
- In a shared resource’s lower collection entry, use **Completion by subject** to see or update each subject’s checkbox. Switching a resource between one subject and **All subjects** preserves earlier checkmarks with their original subject and round.
- Completing a book or a bank does not mark the syllabus topics reviewed or change their due dates. Use **Done** in the revision queue to complete a topic’s scheduled revision. Review past rounds with the subject’s stage selector.
- By default the lower sections appear in this order: **Syllabus → Reading Material → Question banks**. Existing topic-linked banks migrate to their parent subject; original question totals and counts are preserved. Existing topic and cycle completion dates are unchanged.

## 4. Customize layout and graphs

Click **Customize layout**. Drag a panel by its handle or use its up/down arrows; choose **One third**, **One half**, **Two thirds**, or **Full width**, and use **Hide** or **Show** to toggle visibility. Narrow panes automatically stack panels. The dashboard saves layout per exam. Hiding a panel never deletes its data.

The same dialog has advanced controls for syllabus labels, default revision offsets, chart height, accent and count display. Revision, syllabus, reading, and practice panels use distinct theme-aware colors. Notes are bound automatically; there is no manual pinning button. Use the **Manage Study Dashboards** command for plan names and links.

## Storage, privacy and backing up

Study Dashboard saves plans, syllabus status, revision dates and completion, question banks, and preferences in `.obsidian/plugins/study-planner-dashboard/data.json` (or the corresponding custom configuration folder). The linked Markdown note stores the plan ID and exam label, not the live data. For a human or AI to read the study data from the file explorer, use **Manage Study Dashboards → Export Markdown snapshot**. It creates a new, readable Markdown note containing the syllabus and statuses, dated revision rounds, reading materials, banks and progress, and recorded resource checkmarks. The snapshot is separate and static. Dashboard settings, internal plan and note links, and the live plan records stay in `data.json`; use that file for backups. Include this file when making vault backups or copying to another device. Obsidian’s own sync settings determine whether plugin data reaches other devices; avoid simultaneous writes from multiple devices if your sync system does not merge JSON.

Session timing is in **Study Log**, not in this plugin. There are no AI calls, remote databases, accounts, analytics or online dependencies in the plugin runtime. No scheduling alarms are sent; the revision queue shows them when you open it.

## Development and release

Use Node.js 22 or later for building:

```sh
npm ci
npm run build
npm test
```

The tree includes reproducible sources under `src/`, model tests, a built plugin, and an optional Chromium UI integration tests (`tests/glance-browser.cjs` and `tests/browser.cjs`; set `PLAYWRIGHT_DIR` and `CHROMIUM_PATH` for an external Playwright install). To publish, push this tree to the dedicated repository, then push tag `v2.0.0`. The GitHub workflow validates the manifest, builds the plugin, runs tests, and attaches `main.js`, `manifest.json`, and `styles.css` to the release.

Created by **[Tanish Vijay](https://tanish.digital)**. MIT licensed. When reusing or redistributing the source, retain its attribution and the MIT copyright and license notice.
