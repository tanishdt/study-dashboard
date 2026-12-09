import type { Session } from "./types";
import { NO_SUBJECT } from "./types";

type S = Pick<Session, "start" | "end" | "subject">;

const pad = (n: number): string => String(n).padStart(2, "0");

export function dayKey(d: Date): string {
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timeKey(d: Date): string {
	return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local time stamp without a time zone, e.g. 2026-12-09T18:30:00 */
export function localStamp(d: Date): string {
	return `${dayKey(d)}T${timeKey(d)}:${pad(d.getSeconds())}`;
}

export function parseStamp(v: unknown): Date | null {
	if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
	if (typeof v !== "string") return null;
	const m = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
	if (!m) return null;
	return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
}

export function startOfDay(d: Date): Date {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function startOfWeek(d: Date, weekStart: 0 | 1): Date {
	const diff = (d.getDay() - weekStart + 7) % 7;
	return addDays(d, -diff);
}

function ordinal(key: string): number {
	const [y, m, d] = key.split("-").map(Number);
	return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function sessionMs(s: Pick<Session, "start" | "end">, now: Date): number {
	return Math.max(0, (s.end ?? now).getTime() - s.start.getTime());
}

/** Total milliseconds per local day. A session counts on the day it started. */
export function totalsByDay(sessions: S[], now: Date): Map<string, number> {
	const totals = new Map<string, number>();
	for (const s of sessions) {
		const k = dayKey(s.start);
		totals.set(k, (totals.get(k) ?? 0) + sessionMs(s, now));
	}
	return totals;
}

/** Sum of days from..to inclusive. null means unbounded. */
export function sumRange(totals: Map<string, number>, from: Date | null, to: Date | null): number {
	const f = from ? dayKey(from) : "";
	const t = to ? dayKey(to) : "9999-99-99";
	let sum = 0;
	for (const [k, v] of totals) if (k >= f && k <= t) sum += v;
	return sum;
}

export function streaks(
	totals: Map<string, number>,
	today: Date,
	minMs: number
): { current: number; best: number } {
	const days = [...totals.entries()]
		.filter(([, ms]) => ms >= minMs && ms > 0)
		.map(([k]) => ordinal(k))
		.sort((a, b) => a - b);
	const set = new Set(days);

	let t = ordinal(dayKey(today));
	if (!set.has(t)) t -= 1; // today isn't done yet: don't break the streak
	let current = 0;
	while (set.has(t - current)) current++;

	let best = 0;
	let run = 0;
	let prev = -Infinity;
	for (const d of days) {
		run = d === prev + 1 ? run + 1 : 1;
		if (run > best) best = run;
		prev = d;
	}
	return { current, best };
}

export interface SubjectRow {
	subject: string;
	ms: number;
	days: number;
	sessions: number;
}

export function subjectBreakdown(sessions: S[], from: Date | null, now: Date): SubjectRow[] {
	const f = from ? dayKey(from) : "";
	const map = new Map<string, { ms: number; days: Set<string>; sessions: number }>();
	for (const s of sessions) {
		const k = dayKey(s.start);
		if (k < f) continue;
		const name = s.subject.trim() || NO_SUBJECT;
		const row = map.get(name) ?? { ms: 0, days: new Set<string>(), sessions: 0 };
		row.ms += sessionMs(s, now);
		row.days.add(k);
		row.sessions += 1;
		map.set(name, row);
	}
	return [...map.entries()]
		.map(([subject, r]) => ({ subject, ms: r.ms, days: r.days.size, sessions: r.sessions }))
		.sort((a, b) => b.ms - a.ms);
}

export function lastNDays(
	totals: Map<string, number>,
	n: number,
	today: Date
): { key: string; date: Date; ms: number }[] {
	const out: { key: string; date: Date; ms: number }[] = [];
	for (let i = n - 1; i >= 0; i--) {
		const date = addDays(today, -i);
		const key = dayKey(date);
		out.push({ key, date, ms: totals.get(key) ?? 0 });
	}
	return out;
}

export function formatDuration(ms: number): string {
	const minutes = Math.round(ms / 60000);
	if (ms > 0 && minutes === 0) return "<1m";
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return h > 0 ? `${h}h ${pad(m)}m` : `${m}m`;
}

export function formatClock(ms: number): string {
	const total = Math.max(0, Math.floor(ms / 1000));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
