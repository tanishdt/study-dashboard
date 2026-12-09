import type { Section, Session } from "./types";
import { ALL_SECTIONS } from "./types";
import { dayKey, localStamp, timeKey } from "./stats";

export interface EditInput {
	date: string; // YYYY-MM-DD
	startTime: string; // HH:MM
	endTime: string; // HH:MM or "" for still running
	subject: string;
	note: string;
}

export interface EditPlan {
	start: Date;
	end: Date | null;
	subject: string;
	note: string;
	dateChanged: boolean;
	changes: string[];
}

const sameMinute = (a: Date, b: Date): boolean =>
	Math.floor(a.getTime() / 60000) === Math.floor(b.getTime() / 60000);

const clip = (s: string): string => {
	const t = s.trim();
	if (!t) return "(empty)";
	return `"${t.length > 40 ? t.slice(0, 37) + "..." : t}"`;
};

export function planEdit(
	s: Pick<Session, "start" | "end" | "subject" | "note">,
	c: EditInput
): EditPlan {
	const [y, mo, d] = c.date.split("-").map(Number);
	const [sh, sm] = c.startTime.split(":").map(Number);
	let start = new Date(y, mo - 1, d, sh, sm, 0);
	if (sameMinute(start, s.start)) start = s.start; // keep the original seconds

	let end: Date | null = null;
	if (c.endTime) {
		const [eh, em] = c.endTime.split(":").map(Number);
		end = new Date(y, mo - 1, d, eh, em, 0);
		if (end.getTime() <= start.getTime()) end = new Date(y, mo - 1, d + 1, eh, em, 0);
		if (s.end && sameMinute(end, s.end)) end = s.end;
	}

	const changes: string[] = [];
	const dateChanged = dayKey(start) !== dayKey(s.start);
	if (dateChanged) changes.push(`date: ${dayKey(s.start)} → ${dayKey(start)}`);
	if (timeKey(start) !== timeKey(s.start)) {
		changes.push(`start: ${timeKey(s.start)} → ${timeKey(start)}`);
	}
	const oldEnd = s.end ? timeKey(s.end) : "running";
	const newEnd = end ? timeKey(end) : "running";
	if (oldEnd !== newEnd) changes.push(`end: ${oldEnd} → ${newEnd}`);
	if (c.subject !== s.subject) changes.push(`subject: ${clip(s.subject)} → ${clip(c.subject)}`);
	if (c.note !== s.note) changes.push(`note: ${clip(s.note)} → ${clip(c.note)}`);

	return { start, end, subject: c.subject, note: c.note, dateChanged, changes };
}

export function minutesBetween(start: Date, end: Date): number {
	return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

export function buildContent(s: Omit<Session, "path">): string {
	const q = (v: string): string => JSON.stringify(v);
	return [
		"---",
		`dashboard: ${q(s.dashboardId)}`,
		`session: ${s.session}`,
		`date: ${dayKey(s.start)}`,
		`start: ${q(localStamp(s.start))}`,
		`end: ${s.end ? q(localStamp(s.end)) : '""'}`,
		`duration: ${s.end ? minutesBetween(s.start, s.end) : '""'}`,
		`subject: ${q(s.subject)}`,
		`note: ${q(s.note)}`,
		`edited: ${s.edited ? "true" : "false"}`,
		"---",
		"",
		"",
	].join("\n");
}

export function appendHistory(text: string, line: string): string {
	const heading = "## Edit history";
	const body = text.replace(/\s*$/, "");
	if (text.includes(heading)) return `${body}\n${line}\n`;
	return `${body}\n\n${heading}\n\n${line}\n`;
}

/** Next session number for one day: highest existing number + 1. */
export function nextSessionNumber(sessions: { start: Date; session: number }[], date: string): number {
	let max = 0;
	for (const s of sessions) if (dayKey(s.start) === date) max = Math.max(max, s.session);
	return max + 1;
}

// ---- dashboard layout helpers (text transforms) ----

const CUSTOM_TITLES: Record<Section, string> = {
	timer: "Timer",
	stats: "Overview",
	graph: "Study time",
	subjects: "Subjects",
	heatmap: "Activity",
	sessions: "Sessions",
};

export function blockText(kind: string, id: string): string {
	return "```" + kind + "\nid: " + id + "\n```";
}

export function customLayout(id: string, sections: Section[] = ALL_SECTIONS): string {
	return sections.map((sec) => `## ${CUSTOM_TITLES[sec]}\n\n${blockText("study-" + sec, id)}\n`).join("\n");
}

export function parseId(source: string): string | null {
	const m = source.match(/^\s*id\s*:\s*["']?([A-Za-z0-9_-]+)["']?\s*$/im);
	return m ? m[1] : null;
}

/** Replace every `study-dashboard` block with separate blocks. */
export function convertToCustom(text: string): { text: string; count: number } {
	let count = 0;
	const out = text.replace(/```study-dashboard[ \t]*\n([\s\S]*?)```/g, (whole, body: string) => {
		const id = parseId(body);
		if (!id) return whole;
		count++;
		return customLayout(id).replace(/\n+$/, "\n");
	});
	return { text: out, count };
}

/** For custom layouts: which standard blocks are missing for each dashboard id. */
export function findMissing(text: string): { id: string; missing: Section[] }[] {
	const present = new Map<string, Set<Section>>();
	const re = /```study-(timer|stats|graph|subjects|heatmap|sessions)[ \t]*\n([\s\S]*?)```/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(text)) !== null) {
		const id = parseId(m[2]);
		if (!id) continue;
		const set = present.get(id) ?? new Set<Section>();
		set.add(m[1] as Section);
		present.set(id, set);
	}
	const result: { id: string; missing: Section[] }[] = [];
	for (const [id, set] of present) {
		const missing = ALL_SECTIONS.filter((s) => !set.has(s));
		if (missing.length) result.push({ id, missing });
	}
	return result;
}

export function slugify(name: string): string {
	const s = name
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return s || "study";
}
