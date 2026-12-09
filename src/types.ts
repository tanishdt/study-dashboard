export interface Session {
	/** Vault path of the session note. */
	path: string;
	dashboardId: string;
	session: number;
	start: Date;
	/** null while the session is still running. */
	end: Date | null;
	subject: string;
	note: string;
	edited: boolean;
}

export interface DashboardInfo {
	id: string;
	name: string;
	subjects: string[];
	lastSubject: string;
}

export interface PluginSettings {
	rootFolder: string;
	/** 0 = Sunday, 1 = Monday */
	weekStart: 0 | 1;
	streakMinMinutes: number;
	dashboards: Record<string, DashboardInfo>;
	dataVersion: number;
}

export type Section = "timer" | "stats" | "graph" | "subjects" | "sessions";
export const ALL_SECTIONS: Section[] = ["timer", "stats", "graph", "subjects", "sessions"];

export const CURRENT_DATA_VERSION = 1;
export const NO_SUBJECT = "No subject";

export const DEFAULT_SETTINGS: PluginSettings = {
	rootFolder: "Study Logs",
	weekStart: 1,
	streakMinMinutes: 30,
	dashboards: {},
	dataVersion: CURRENT_DATA_VERSION,
};
