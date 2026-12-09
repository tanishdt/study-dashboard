import { MarkdownRenderChild, setIcon } from "obsidian";
import type StudyDashboardPlugin from "./main";
import type { Section, Session } from "./types";
import { NO_SUBJECT } from "./types";
import {
	addDays,
	dayKey,
	daySubjectMs,
	formatClock,
	formatDuration,
	heatLevel,
	labelColor,
	lastNDays,
	monthToDate,
	pctChange,
	sessionMs,
	startOfWeek,
	streaks,
	subjectBreakdown,
	subjectColor,
	totalsByDay,
	weekToDate,
} from "./stats";
import { ConfirmModal, EditSessionModal, PromptModal, SubjectsModal } from "./modals";

type Range = "week" | "month" | "all";
type GraphDays = 7 | 14 | 30;

const SVG_NS = "http://www.w3.org/2000/svg";
const NEW_SUBJECT = "__new__";
const SESSIONS_SHOWN = 10;
const HEATMAP_WEEKS = 26;

const fmtTime = (d: Date): string => d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

function greeting(now: Date): string {
	const h = now.getHours();
	if (h < 5) return "Burning the midnight oil";
	if (h < 12) return "Good morning";
	if (h < 17) return "Good afternoon";
	return "Good evening";
}

function dayLabel(d: Date, now: Date): string {
	if (dayKey(d) === dayKey(now)) return "Today";
	if (dayKey(d) === dayKey(addDays(now, -1))) return "Yesterday";
	return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
}

function dateFromKey(key: string): Date {
	const [y, m, d] = key.split("-").map(Number);
	return new Date(y, m - 1, d);
}

export class DashboardBlock extends MarkdownRenderChild {
	private range: Range = "month";
	private graphDays: GraphDays = 14;
	private showAll = false;
	private clockEl: HTMLElement | null = null;
	private runningStart: Date | null = null;
	private lastMinute = -1;
	private draftSubject: string;
	private draftNote = "";
	private pending = 0;
	private animate = true; // grow-in animation on the first draw only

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
		if (minute !== this.lastMinute) {
			this.lastMinute = minute;
			this.render(); // keep totals, ring and graph fresh while a session runs
		}
	}

	// ---------- small builders ----------

	private chip(parent: HTMLElement, text: string, color: string): HTMLElement {
		const c = parent.createSpan("sd-chip");
		c.style.setProperty("--c", color);
		c.createSpan("sd-dot").style.background = color;
		c.createSpan({ text });
		return c;
	}

	private ring(frac: number): SVGElement {
		const r = 26;
		const circ = 2 * Math.PI * r;
		const clamped = Math.max(0, Math.min(1, frac));
		const svg = document.createElementNS(SVG_NS, "svg");
		svg.setAttribute("viewBox", "0 0 64 64");
		svg.setAttribute("class", "sd-ring" + (frac >= 1 ? " is-done" : ""));
		svg.setAttribute("role", "img");
		svg.setAttribute("aria-label", `${Math.round(frac * 100)}% of today's goal`);
		const mk = (cls: string): SVGCircleElement => {
			const c = document.createElementNS(SVG_NS, "circle");
			c.setAttribute("cx", "32");
			c.setAttribute("cy", "32");
			c.setAttribute("r", String(r));
			c.setAttribute("class", cls);
			return c;
		};
		svg.appendChild(mk("sd-ring-track"));
		const bar = mk("sd-ring-bar");
		bar.setAttribute("stroke-dasharray", String(circ));
		bar.setAttribute("stroke-dashoffset", String(circ * (1 - clamped)));
		bar.setAttribute("transform", "rotate(-90 32 32)");
		svg.appendChild(bar);
		const text = document.createElementNS(SVG_NS, "text");
		text.setAttribute("x", "32");
		text.setAttribute("y", "37");
		text.setAttribute("text-anchor", "middle");
		text.setAttribute("class", "sd-ring-text");
		text.textContent = `${Math.min(100, Math.round(frac * 100))}%`;
		svg.appendChild(text);
		return svg;
	}

	// ---------- rendering ----------

	private render(): void {
		const root = this.containerEl;
		root.empty();
		root.addClass("sd-root");
		root.toggleClass("sd-full", this.sections.length > 1);
		root.toggleClass("sd-anim", this.animate);
		this.clockEl = null;
		this.runningStart = null;

		const all = this.plugin.store.list(this.dashId);
		const now = new Date();
		this.lastMinute = Math.floor(now.getTime() / 60000);
		const running = all.find((s) => !s.end) ?? null;
		const filter = this.plugin.getFilter(this.dashId);

		for (const sec of this.sections) {
			const el = root.createDiv({ cls: `sd-section sd-${sec}` });
			switch (sec) {
				case "timer":
					this.renderTimer(el, running, all, now);
					break;
				case "stats":
					this.renderStats(el, all, now);
					break;
				case "graph":
					this.renderGraph(el, all, now, filter.day);
					break;
				case "subjects":
					this.renderSubjects(el, all, now, filter.subject);
					break;
				case "heatmap":
					this.renderHeatmap(el, all, now, filter.day);
					break;
				case "sessions":
					this.renderSessions(el, all, now, filter);
					break;
			}
		}
		this.animate = false;
	}

	// ----- hero: ring, greeting, compact clock and the round start/stop button -----

	private renderTimer(el: HTMLElement, running: Session | null, all: Session[], now: Date): void {
		const settings = this.plugin.settings;
		const dash = this.plugin.getDashboard(this.dashId);
		const goalMs = settings.dailyGoalMinutes * 60000;
		const totals = totalsByDay(all, now);
		const todayMs = totals.get(dayKey(now)) ?? 0;
		const { current } = streaks(totals, now, settings.streakMinMinutes * 60000);

		const card = el.createDiv({ cls: "sd-card sd-hero" + (running ? " is-running" : "") });
		const top = card.createDiv("sd-hero-top");

		// left: ring + text
		const main = top.createDiv("sd-hero-main");
		if (goalMs > 0) main.appendChild(this.ring(todayMs / goalMs));
		const text = main.createDiv("sd-hero-text");
		text.createDiv({ cls: "sd-greet", text: greeting(now) });
		text.createDiv({ cls: "sd-title", text: dash.name });
		let summary: string;
		if (running) summary = `Studying ${running.subject || "now"} since ${fmtTime(running.start)}`;
		else if (goalMs > 0 && todayMs >= goalMs) summary = `Daily goal reached · ${formatDuration(todayMs)} today`;
		else if (goalMs > 0 && todayMs > 0) summary = `${formatDuration(goalMs - todayMs)} left to hit today's goal`;
		else if (current > 0) summary = `${current}-day streak. Study today to keep it going.`;
		else summary = "Nothing logged yet today. Start when you're ready.";
		text.createDiv({ cls: "sd-sub", text: summary });

		// right: compact clock + round button
		const side = top.createDiv("sd-hero-side");
		const clockWrap = side.createDiv("sd-clock-wrap");
		const next = this.plugin.store.nextNumber(this.dashId, dayKey(now));
		const label = clockWrap.createDiv({ cls: "sd-clock-label" });
		if (running) label.createSpan("sd-live");
		label.createSpan({ text: running ? `Session ${running.session}` : `Session ${next}` });
		if (running) this.runningStart = running.start;
		this.clockEl = clockWrap.createDiv({
			cls: "sd-clock" + (running ? "" : " is-idle"),
			text: running ? formatClock(now.getTime() - running.start.getTime()) : "00:00:00",
		});

		const play = side.createEl("button", {
			cls: "sd-play " + (running ? "is-stop" : "is-start"),
			attr: { "aria-label": running ? "Stop session" : "Start session" },
		});
		setIcon(play, running ? "square" : "play");
		play.addEventListener("click", () => {
			if (running) {
				void this.plugin.stopSession(running);
			} else {
				const subject = this.draftSubject;
				const note = this.draftNote;
				this.draftNote = "";
				void this.plugin.startSession(this.dashId, subject, note);
			}
		});

		// bottom row
		const bottom = card.createDiv("sd-hero-bottom");
		if (running) {
			this.chip(bottom, running.subject || NO_SUBJECT, subjectColor(running.subject));
			if (running.note) bottom.createSpan({ cls: "sd-session-note", text: running.note });
			const edit = bottom.createEl("button", { cls: "sd-link sd-push", text: "Edit start time" });
			edit.addEventListener("click", () =>
				new EditSessionModal(this.plugin.app, this.plugin, running).open()
			);
			if ((now.getTime() - running.start.getTime()) / 3.6e6 >= 12) {
				card.createDiv({
					cls: "sd-warn",
					text: "This session started over 12 hours ago. Did you forget to stop it? Press stop to set the real end time.",
				});
			}
			return;
		}

		const dot = bottom.createSpan("sd-dot sd-dot-lg");
		dot.style.background = subjectColor(this.draftSubject);
		const select = bottom.createEl("select", { cls: "dropdown sd-select" });
		select.createEl("option", { value: "", text: NO_SUBJECT });
		const subjects = [...dash.subjects];
		if (this.draftSubject && !subjects.includes(this.draftSubject)) subjects.push(this.draftSubject);
		for (const sub of subjects) select.createEl("option", { value: sub, text: sub });
		select.createEl("option", { value: NEW_SUBJECT, text: "＋ New subject…" });
		select.value = this.draftSubject;
		select.addEventListener("change", () => {
			if (select.value === NEW_SUBJECT) {
				select.value = this.draftSubject;
				new PromptModal(this.plugin.app, "New subject", "e.g. Financial Reporting", "", "Add", (name) => {
					this.draftSubject = name;
					void this.plugin.ensureSubject(this.dashId, name);
				}).open();
			} else {
				this.draftSubject = select.value;
				dot.style.background = subjectColor(this.draftSubject);
			}
		});
		const note = bottom.createEl("input", { type: "text", cls: "sd-input" });
		note.placeholder = "Note (optional)";
		note.value = this.draftNote;
		note.addEventListener("input", () => (this.draftNote = note.value));
	}

	// ----- colorful stat tiles -----

	private renderStats(el: HTMLElement, all: Session[], now: Date): void {
		const settings = this.plugin.settings;
		const totals = totalsByDay(all, now);
		const todayMs = totals.get(dayKey(now)) ?? 0;
		const sessionsToday = all.filter((s) => dayKey(s.start) === dayKey(now)).length;
		const week = weekToDate(totals, now, settings.weekStart);
		const month = monthToDate(totals, now);
		const { current, best } = streaks(totals, now, settings.streakMinMinutes * 60000);
		const weekStart = startOfWeek(now, settings.weekStart);

		const grid = el.createDiv("sd-tiles");
		this.tile(grid, {
			label: "Today",
			value: formatDuration(todayMs),
			sub: `${sessionsToday} session${sessionsToday === 1 ? "" : "s"}`,
			icon: "clock",
			color: "blue",
		});
		this.tile(grid, {
			label: "This week",
			value: formatDuration(week.cur),
			sub: `since ${weekStart.toLocaleDateString(undefined, { weekday: "long" })}`,
			icon: "calendar-range",
			color: "purple",
			delta: pctChange(week.cur, week.prev),
			deltaLabel: "vs last week",
		});
		this.tile(grid, {
			label: "This month",
			value: formatDuration(month.cur),
			sub: now.toLocaleDateString(undefined, { month: "long" }),
			icon: "calendar-days",
			color: "teal",
			delta: pctChange(month.cur, month.prev),
			deltaLabel: "vs last month",
		});
		this.tile(grid, {
			label: "Streak",
			value: `${current} day${current === 1 ? "" : "s"}`,
			sub: `best ${best} · ${settings.streakMinMinutes}m/day to count`,
			icon: "flame",
			color: "orange",
			hot: current > 0,
		});
	}

	private tile(
		parent: HTMLElement,
		o: {
			label: string;
			value: string;
			sub: string;
			icon: string;
			color: string;
			delta?: number | null;
			deltaLabel?: string;
			hot?: boolean;
		}
	): void {
		const t = parent.createDiv({ cls: `sd-card sd-tile sd-c-${o.color}` + (o.hot ? " is-hot" : "") });
		const head = t.createDiv("sd-tile-head");
		const ic = head.createSpan("sd-tile-icon");
		setIcon(ic, o.icon);
		head.createSpan({ cls: "sd-tile-label", text: o.label });
		t.createDiv({ cls: "sd-tile-value", text: o.value });
		const sub = t.createDiv("sd-tile-sub");
		if (o.delta !== undefined && o.delta !== null) {
			const up = o.delta >= 0;
			sub.createSpan({
				cls: "sd-delta " + (up ? "is-up" : "is-down"),
				text: `${up ? "▲" : "▼"} ${Math.abs(o.delta)}%`,
			});
			sub.createSpan({ text: ` ${o.deltaLabel ?? ""}` });
		} else {
			sub.setText(o.sub);
		}
	}

	// ----- stacked-by-subject bar graph with goal line; click a bar to filter sessions -----

	private renderGraph(el: HTMLElement, all: Session[], now: Date, selectedDay: string | null): void {
		const n = this.graphDays;
		const totals = totalsByDay(all, now);
		const perDay = daySubjectMs(all, now);
		const days = lastNDays(totals, n, now);
		const goalMs = this.plugin.settings.dailyGoalMinutes * 60000;
		const max = Math.max(1, ...days.map((d) => d.ms), goalMs);
		const sum = days.reduce((a, d) => a + d.ms, 0);

		const card = el.createDiv("sd-card");
		const head = card.createDiv("sd-card-head");
		const titleBox = head.createDiv();
		titleBox.createDiv({ cls: "sd-card-title", text: "Study time" });
		titleBox.createDiv({ cls: "sd-muted", text: `avg ${formatDuration(sum / n)} per day · last ${n} days` });
		const seg = head.createDiv("sd-seg");
		for (const v of [7, 14, 30] as GraphDays[]) {
			const b = seg.createEl("button", { text: `${v}d`, cls: this.graphDays === v ? "is-active" : "" });
			b.addEventListener("click", () => {
				this.graphDays = v;
				this.render();
			});
		}

		const describe = (key: string): string => {
			const date = dateFromKey(key);
			const ms = totals.get(key) ?? 0;
			const parts = [...(perDay.get(key) ?? new Map<string, number>()).entries()]
				.sort((a, b) => b[1] - a[1])
				.slice(0, 3)
				.map(([name, v]) => `${name} ${formatDuration(v)}`);
			const head = `${date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${formatDuration(ms)}`;
			return parts.length ? `${head} · ${parts.join(", ")}` : head;
		};
		const defaultText = selectedDay
			? describe(selectedDay)
			: "Tap or hover a bar for details. Tap to filter the sessions below.";
		const caption = card.createDiv({ cls: "sd-caption", text: defaultText });

		const plot = card.createDiv("sd-plot");
		const bars = plot.createDiv({ cls: "sd-bars" + (selectedDay ? " has-sel" : "") });
		bars.style.setProperty("--n", String(n));
		if (goalMs > 0) {
			const line = plot.createDiv("sd-goal-line");
			line.style.bottom = `${(goalMs / max) * 100}%`;
			line.createSpan({ text: "goal" });
		}
		for (const d of days) {
			const col = bars.createDiv({
				cls: "sd-col" + (d.key === selectedDay ? " is-selected" : "") + (d.key === dayKey(now) ? " is-today" : ""),
				attr: { role: "button", tabindex: "0", "aria-label": describe(d.key) },
			});
			if (d.ms > 0) {
				const stack = col.createDiv("sd-stack");
				stack.style.height = `${Math.max(3, (d.ms / max) * 100)}%`;
				const parts = [...(perDay.get(d.key) ?? new Map<string, number>()).entries()].sort(
					(a, b) => b[1] - a[1]
				);
				for (const [name, v] of parts) {
					const seg = stack.createDiv("sd-seg-part");
					seg.style.flexGrow = String(v);
					seg.style.background = labelColor(name);
				}
			}
			const toggle = () =>
				this.plugin.setFilter(this.dashId, { day: selectedDay === d.key ? null : d.key });
			col.addEventListener("click", toggle);
			col.addEventListener("keydown", (e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					toggle();
				}
			});
			col.addEventListener("mouseenter", () => caption.setText(describe(d.key)));
		}
		bars.addEventListener("mouseleave", () => caption.setText(defaultText));

		const step = n === 7 ? 1 : n === 14 ? 2 : 5;
		const labels = card.createDiv("sd-labels");
		labels.style.setProperty("--n", String(n));
		days.forEach((d, i) => {
			const l = labels.createDiv({ cls: "sd-lbl" + (d.key === dayKey(now) ? " is-today" : "") });
			if ((n - 1 - i) % step === 0) {
				l.createSpan({ text: d.date.toLocaleDateString(undefined, { weekday: "narrow" }) });
				l.createSpan({ cls: "sd-lbl-day", text: String(d.date.getDate()) });
			}
		});
	}

	// ----- subjects: colored bars, click a row to filter -----

	private renderSubjects(el: HTMLElement, all: Session[], now: Date, selected: string | null): void {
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
			const color = labelColor(r.subject);
			const row = card.createDiv({
				cls: "sd-subj" + (selected === r.subject ? " is-selected" : ""),
				attr: { role: "button", tabindex: "0" },
			});
			row.style.setProperty("--c", color);
			const name = row.createDiv("sd-subj-name");
			name.createSpan("sd-dot").style.background = color;
			name.createSpan({ text: r.subject });
			name.createSpan({
				cls: "sd-muted",
				text: ` · ${r.days} day${r.days === 1 ? "" : "s"} · ${Math.round((r.ms / total) * 100)}%`,
			});
			row.createDiv({ cls: "sd-subj-time", text: formatDuration(r.ms) });
			const track = row.createDiv("sd-subj-bar");
			const fill = track.createSpan();
			fill.style.width = `${Math.max(2, (r.ms / top) * 100)}%`;
			fill.style.background = color;
			const toggle = () => this.plugin.setFilter(this.dashId, { subject: selected === r.subject ? null : r.subject });
			row.addEventListener("click", toggle);
			row.addEventListener("keydown", (e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					toggle();
				}
			});
		}
	}

	// ----- activity heatmap (like a contribution calendar) -----

	private renderHeatmap(el: HTMLElement, all: Session[], now: Date, selectedDay: string | null): void {
		const settings = this.plugin.settings;
		const totals = totalsByDay(all, now);
		const goalMs = settings.dailyGoalMinutes > 0 ? settings.dailyGoalMinutes * 60000 : 2 * 3600000;
		const first = addDays(startOfWeek(now, settings.weekStart), -(HEATMAP_WEEKS - 1) * 7);
		const todayKey = dayKey(now);

		const card = el.createDiv("sd-card");
		const head = card.createDiv("sd-card-head");
		let active = 0;
		for (const [k, v] of totals) if (v > 0 && k >= dayKey(first)) active++;
		const box = head.createDiv();
		box.createDiv({ cls: "sd-card-title", text: "Activity" });
		box.createDiv({ cls: "sd-muted", text: `${active} active day${active === 1 ? "" : "s"} in the last ${HEATMAP_WEEKS} weeks` });

		const grid = card.createDiv("sd-heat");
		for (let w = 0; w < HEATMAP_WEEKS; w++) {
			for (let d = 0; d < 7; d++) {
				const date = addDays(first, w * 7 + d);
				const key = dayKey(date);
				if (key > todayKey) {
					grid.createDiv("sd-cell is-future");
					continue;
				}
				const ms = totals.get(key) ?? 0;
				const cell = grid.createDiv({
					cls:
						`sd-cell lv-${heatLevel(ms, goalMs)}` +
						(key === todayKey ? " is-today" : "") +
						(key === selectedDay ? " is-selected" : ""),
					attr: {
						role: "button",
						title: `${date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · ${formatDuration(ms)}`,
					},
				});
				cell.addEventListener("click", () =>
					this.plugin.setFilter(this.dashId, { day: selectedDay === key ? null : key })
				);
			}
		}

		const legend = card.createDiv("sd-heat-legend");
		legend.createSpan({ text: "Less" });
		for (let i = 0; i <= 4; i++) legend.createSpan({ cls: `sd-cell lv-${i}` });
		legend.createSpan({ text: "More" });
	}

	// ----- sessions, grouped by day, filtered by whatever you clicked -----

	private renderSessions(
		el: HTMLElement,
		all: Session[],
		now: Date,
		filter: { day: string | null; subject: string | null }
	): void {
		const card = el.createDiv("sd-card");
		const head = card.createDiv("sd-card-head");
		head.createDiv({ cls: "sd-card-title", text: "Sessions" });

		const filtered = !!(filter.day || filter.subject);
		let list = all;
		if (filter.day) list = list.filter((s) => dayKey(s.start) === filter.day);
		if (filter.subject) list = list.filter((s) => (s.subject.trim() || NO_SUBJECT) === filter.subject);

		if (filtered) {
			const chips = head.createDiv("sd-filters");
			const mk = (label: string, clear: () => void) => {
				const c = chips.createEl("button", { cls: "sd-filter" });
				c.createSpan({ text: label });
				const x = c.createSpan("sd-filter-x");
				setIcon(x, "x");
				c.addEventListener("click", clear);
			};
			if (filter.day) {
				mk(dayLabel(dateFromKey(filter.day), now), () => this.plugin.setFilter(this.dashId, { day: null }));
			}
			if (filter.subject) {
				mk(filter.subject, () => this.plugin.setFilter(this.dashId, { subject: null }));
			}
		} else if (all.length > SESSIONS_SHOWN) {
			const toggle = head.createEl("button", {
				cls: "sd-link",
				text: this.showAll ? "Show fewer" : `Show all (${all.length})`,
			});
			toggle.addEventListener("click", () => {
				this.showAll = !this.showAll;
				this.render();
			});
		}

		if (list.length === 0) {
			card.createDiv({
				cls: "sd-empty",
				text: filtered ? "No sessions match this filter." : "No sessions yet. Pick a subject and press the play button.",
			});
			return;
		}

		const dayTotals = new Map<string, number>();
		for (const s of list) {
			const k = dayKey(s.start);
			dayTotals.set(k, (dayTotals.get(k) ?? 0) + sessionMs(s, now));
		}
		const shown = filtered || this.showAll ? list : list.slice(0, SESSIONS_SHOWN);
		let lastDay = "";
		for (const s of shown) {
			const k = dayKey(s.start);
			if (k !== lastDay) {
				lastDay = k;
				const h = card.createDiv("sd-day-head");
				h.createSpan({ text: dayLabel(s.start, now) });
				h.createSpan({ cls: "sd-muted", text: formatDuration(dayTotals.get(k) ?? 0) });
			}
			const color = subjectColor(s.subject);
			const row = card.createDiv("sd-session");
			row.style.setProperty("--c", color);
			const main = row.createDiv("sd-session-main");
			const title = main.createDiv("sd-session-title");
			title.createSpan({ text: `Session ${s.session}` });
			if (!s.end) title.createSpan({ cls: "sd-badge", text: "running" });
			if (s.edited) title.createSpan({ cls: "sd-badge is-quiet", text: "edited" });
			main.createDiv({
				cls: "sd-session-meta",
				text: `${fmtTime(s.start)} – ${s.end ? fmtTime(s.end) : "now"} · ${formatDuration(sessionMs(s, now))}`,
			});
			const tags = main.createDiv("sd-session-tags");
			this.chip(tags, s.subject || NO_SUBJECT, color);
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
