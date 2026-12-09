import { MarkdownRenderChild, setIcon } from "obsidian";
import type StudyDashboardPlugin from "./main";
import type { Section, Session } from "./types";
import { NO_SUBJECT } from "./types";
import {
	dayKey,
	formatClock,
	formatDuration,
	lastNDays,
	sessionMs,
	startOfDay,
	startOfWeek,
	streaks,
	subjectBreakdown,
	sumRange,
	totalsByDay,
} from "./stats";
import { ConfirmModal, EditSessionModal, PromptModal, SubjectsModal } from "./modals";

type Range = "week" | "month" | "all";

const NEW_SUBJECT = "__new__";
const GRAPH_DAYS = 14;
const SESSIONS_SHOWN = 10;

export class DashboardBlock extends MarkdownRenderChild {
	private range: Range = "month";
	private showAll = false;
	private clockEl: HTMLElement | null = null;
	private runningStart: Date | null = null;
	private lastMinute = -1;
	private draftSubject: string;
	private draftNote = "";
	private pending = 0;

	constructor(
		el: HTMLElement,
		private plugin: StudyDashboardPlugin,
		private dashId: string,
		private sections: Section[]
	) {
		super(el);
		this.draftSubject = plugin.getDashboard(dashId).lastSubject;
	}

	onload(): void {
		this.render();
		this.register(this.plugin.onRefresh(() => this.schedule()));
		this.registerInterval(window.setInterval(() => this.tick(), 1000));
		this.register(() => window.clearTimeout(this.pending));
	}

	private schedule(): void {
		window.clearTimeout(this.pending);
		this.pending = window.setTimeout(() => this.render(), 60);
	}

	private tick(): void {
		if (!this.runningStart || !this.containerEl.isConnected) return;
		const now = Date.now();
		this.clockEl?.setText(formatClock(now - this.runningStart.getTime()));
		const minute = Math.floor(now / 60000);
		if (minute !== this.lastMinute && this.sections.some((s) => s !== "timer")) {
			this.render(); // keep totals fresh while a session is running
		}
	}

	// ---------- rendering ----------

	private render(): void {
		const root = this.containerEl;
		root.empty();
		root.addClass("sd-root");
		this.clockEl = null;
		this.runningStart = null;

		const dash = this.plugin.getDashboard(this.dashId);
		const all = this.plugin.store.list(this.dashId);
		const now = new Date();
		this.lastMinute = Math.floor(now.getTime() / 60000);
		const running = all.find((s) => !s.end) ?? null;

		if (this.sections.length > 1) {
			const head = root.createDiv("sd-header");
			head.createDiv({ cls: "sd-title", text: dash.name });
			head.createDiv({
				cls: "sd-date",
				text: now.toLocaleDateString(undefined, {
					weekday: "long",
					day: "numeric",
					month: "long",
					year: "numeric",
				}),
			});
		}

		for (const sec of this.sections) {
			const el = root.createDiv({ cls: `sd-section sd-${sec}` });
			switch (sec) {
				case "timer":
					this.renderTimer(el, running, now);
					break;
				case "stats":
					this.renderStats(el, all, now);
					break;
				case "graph":
					this.renderGraph(el, all, now);
					break;
				case "subjects":
					this.renderSubjects(el, all, now);
					break;
				case "sessions":
					this.renderSessions(el, all, now);
					break;
			}
		}
	}

	private renderTimer(el: HTMLElement, running: Session | null, now: Date): void {
		const card = el.createDiv("sd-card sd-timer-card");

		if (running) {
			card.addClass("is-running");
			this.runningStart = running.start;
			card.createDiv({
				cls: "sd-timer-label",
				text: `Session ${running.session} · ${running.subject || NO_SUBJECT}`,
			});
			this.clockEl = card.createDiv({
				cls: "sd-clock",
				text: formatClock(now.getTime() - running.start.getTime()),
			});
			if (running.note) card.createDiv({ cls: "sd-timer-note", text: running.note });
			const hours = (now.getTime() - running.start.getTime()) / 3.6e6;
			if (hours >= 12) {
				card.createDiv({
					cls: "sd-warn",
					text: "This session started over 12 hours ago. Did you forget to stop it?",
				});
			}
			const row = card.createDiv("sd-row");
			const stop = row.createEl("button", { cls: "mod-warning sd-btn", text: "Stop" });
			stop.addEventListener("click", () => void this.plugin.stopSession(running));
			const edit = row.createEl("button", { cls: "sd-btn", text: "Edit" });
			edit.addEventListener("click", () =>
				new EditSessionModal(this.plugin.app, this.plugin, running).open()
			);
			return;
		}

		const dash = this.plugin.getDashboard(this.dashId);
		const next = this.plugin.store.nextNumber(this.dashId, dayKey(now));
		card.createDiv({ cls: "sd-timer-label", text: `Ready for Session ${next}` });
		card.createDiv({ cls: "sd-clock is-idle", text: "00:00:00" });

		const fields = card.createDiv("sd-fields");
		const select = fields.createEl("select", { cls: "dropdown sd-select" });
		select.createEl("option", { value: "", text: NO_SUBJECT });
		const subjects = [...dash.subjects];
		if (this.draftSubject && !subjects.includes(this.draftSubject)) subjects.push(this.draftSubject);
		for (const sub of subjects) select.createEl("option", { value: sub, text: sub });
		select.createEl("option", { value: NEW_SUBJECT, text: "＋ New subject…" });
		select.value = this.draftSubject;
		select.addEventListener("change", () => {
			if (select.value === NEW_SUBJECT) {
				select.value = this.draftSubject;
				new PromptModal(
					this.plugin.app,
					"New subject",
					"e.g. Financial Reporting",
					"",
					"Add",
					(name) => {
						this.draftSubject = name;
						void this.plugin.ensureSubject(this.dashId, name);
					}
				).open();
			} else {
				this.draftSubject = select.value;
			}
		});

		const note = fields.createEl("input", { type: "text", cls: "sd-input" });
		note.placeholder = "Note (optional)";
		note.value = this.draftNote;
		note.addEventListener("input", () => (this.draftNote = note.value));

		const start = card.createEl("button", { cls: "mod-cta sd-btn sd-start", text: "Start" });
		start.addEventListener("click", () => {
			const subject = this.draftSubject;
			const text = this.draftNote;
			this.draftNote = "";
			void this.plugin.startSession(this.dashId, subject, text);
		});
	}

	private renderStats(el: HTMLElement, all: Session[], now: Date): void {
		const settings = this.plugin.settings;
		const totals = totalsByDay(all, now);
		const today = startOfDay(now);
		const week = startOfWeek(now, settings.weekStart);
		const month = new Date(now.getFullYear(), now.getMonth(), 1);

		const todayMs = sumRange(totals, today, today);
		const sessionsToday = all.filter((s) => dayKey(s.start) === dayKey(now)).length;
		const weekMs = sumRange(totals, week, null);
		const monthMs = sumRange(totals, month, null);
		const { current, best } = streaks(totals, now, settings.streakMinMinutes * 60000);

		const grid = el.createDiv("sd-tiles");
		this.tile(grid, "Today", formatDuration(todayMs), `${sessionsToday} session${sessionsToday === 1 ? "" : "s"}`);
		this.tile(
			grid,
			"This week",
			formatDuration(weekMs),
			`since ${week.toLocaleDateString(undefined, { weekday: "short" })}`
		);
		this.tile(
			grid,
			"This month",
			formatDuration(monthMs),
			now.toLocaleDateString(undefined, { month: "long" })
		);
		this.tile(
			grid,
			"Streak",
			`${current} day${current === 1 ? "" : "s"}`,
			`best ${best} · min ${settings.streakMinMinutes}m/day`,
			current > 0
		);
	}

	private tile(parent: HTMLElement, label: string, value: string, sub: string, hot = false): void {
		const t = parent.createDiv({ cls: "sd-card sd-tile" + (hot ? " is-hot" : "") });
		t.createDiv({ cls: "sd-tile-label", text: label });
		t.createDiv({ cls: "sd-tile-value", text: value });
		t.createDiv({ cls: "sd-tile-sub", text: sub });
	}

	private renderGraph(el: HTMLElement, all: Session[], now: Date): void {
		const totals = totalsByDay(all, now);
		const days = lastNDays(totals, GRAPH_DAYS, now);
		const max = Math.max(1, ...days.map((d) => d.ms));
		const sum = days.reduce((a, d) => a + d.ms, 0);

		const card = el.createDiv("sd-card");
		const head = card.createDiv("sd-card-head");
		head.createDiv({ cls: "sd-card-title", text: `Last ${GRAPH_DAYS} days` });
		head.createDiv({ cls: "sd-muted", text: `avg ${formatDuration(sum / GRAPH_DAYS)} / day` });

		const bars = card.createDiv("sd-bars");
		for (const d of days) {
			const col = bars.createDiv({ cls: "sd-col" + (d.key === dayKey(now) ? " is-today" : "") });
			col.setAttribute(
				"title",
				`${d.date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${formatDuration(d.ms)}`
			);
			const wrap = col.createDiv("sd-barwrap");
			const bar = wrap.createDiv("sd-bar");
			bar.style.height = d.ms > 0 ? `${Math.max(3, (d.ms / max) * 100)}%` : "0%";
			const lbl = col.createDiv("sd-lbl");
			lbl.createSpan({ text: d.date.toLocaleDateString(undefined, { weekday: "narrow" }) });
			lbl.createSpan({ cls: "sd-lbl-day", text: String(d.date.getDate()) });
		}
	}

	private renderSubjects(el: HTMLElement, all: Session[], now: Date): void {
		const card = el.createDiv("sd-card");
		const head = card.createDiv("sd-card-head");
		head.createDiv({ cls: "sd-card-title", text: "By subject" });

		const right = head.createDiv("sd-head-actions");
		const seg = right.createDiv("sd-seg");
		for (const [key, label] of [
			["week", "Week"],
			["month", "Month"],
			["all", "All"],
		] as [Range, string][]) {
			const b = seg.createEl("button", { text: label, cls: this.range === key ? "is-active" : "" });
			b.addEventListener("click", () => {
				this.range = key;
				this.render();
			});
		}
		const manage = right.createEl("button", { cls: "sd-icon-btn", attr: { "aria-label": "Manage subjects" } });
		setIcon(manage, "settings");
		manage.addEventListener("click", () => new SubjectsModal(this.plugin.app, this.plugin, this.dashId).open());

		const from =
			this.range === "week"
				? startOfWeek(now, this.plugin.settings.weekStart)
				: this.range === "month"
					? new Date(now.getFullYear(), now.getMonth(), 1)
					: null;
		const rows = subjectBreakdown(all, from, now);
		if (rows.length === 0) {
			card.createDiv({ cls: "sd-empty", text: "No sessions in this period yet." });
			return;
		}
		const total = rows.reduce((a, r) => a + r.ms, 0) || 1;
		const top = rows[0].ms || 1;
		for (const r of rows) {
			const row = card.createDiv("sd-subj");
			const name = row.createDiv("sd-subj-name");
			name.createSpan({ text: r.subject });
			name.createSpan({
				cls: "sd-muted",
				text: ` · ${r.days} day${r.days === 1 ? "" : "s"} · ${Math.round((r.ms / total) * 100)}%`,
			});
			row.createDiv({ cls: "sd-subj-time", text: formatDuration(r.ms) });
			const track = row.createDiv("sd-subj-bar");
			track.createSpan().style.width = `${Math.max(2, (r.ms / top) * 100)}%`;
		}
	}

	private renderSessions(el: HTMLElement, all: Session[], now: Date): void {
		const card = el.createDiv("sd-card");
		const head = card.createDiv("sd-card-head");
		head.createDiv({ cls: "sd-card-title", text: "Sessions" });
		if (all.length > SESSIONS_SHOWN) {
			const toggle = head.createEl("button", {
				cls: "sd-link",
				text: this.showAll ? "Show fewer" : `Show all (${all.length})`,
			});
			toggle.addEventListener("click", () => {
				this.showAll = !this.showAll;
				this.render();
			});
		}
		if (all.length === 0) {
			card.createDiv({ cls: "sd-empty", text: "No sessions yet. Pick a subject and press Start." });
			return;
		}
		const shown = this.showAll ? all : all.slice(0, SESSIONS_SHOWN);
		const fmtTime = (d: Date) => d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
		for (const s of shown) {
			const row = card.createDiv("sd-session");
			const main = row.createDiv("sd-session-main");
			const title = main.createDiv("sd-session-title");
			title.createSpan({ text: `Session ${s.session}` });
			if (!s.end) title.createSpan({ cls: "sd-badge", text: "running" });
			if (s.edited) title.createSpan({ cls: "sd-badge is-quiet", text: "edited" });
			main.createDiv({
				cls: "sd-session-meta",
				text:
					`${s.start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ` +
					`${fmtTime(s.start)} – ${s.end ? fmtTime(s.end) : "now"} · ${formatDuration(sessionMs(s, now))}`,
			});
			const tags = main.createDiv("sd-session-tags");
			tags.createSpan({ cls: "sd-chip", text: s.subject || NO_SUBJECT });
			if (s.note) tags.createSpan({ cls: "sd-session-note", text: s.note });

			const actions = row.createDiv("sd-actions");
			const edit = actions.createEl("button", { cls: "sd-icon-btn", attr: { "aria-label": "Edit session" } });
			setIcon(edit, "pencil");
			edit.addEventListener("click", () => new EditSessionModal(this.plugin.app, this.plugin, s).open());
			const del = actions.createEl("button", { cls: "sd-icon-btn", attr: { "aria-label": "Delete session" } });
			setIcon(del, "trash-2");
			del.addEventListener("click", () =>
				new ConfirmModal(
					this.plugin.app,
					"Delete session?",
					`Session ${s.session} on ${dayKey(s.start)} will be moved to the trash.`,
					"Delete",
					() => void this.plugin.store.remove(s)
				).open()
			);
		}
	}
}
