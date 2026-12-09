import { App, FuzzySuggestModal, Modal, Notice, Setting } from "obsidian";
import type StudyDashboardPlugin from "./main";
import type { DashboardInfo, Session } from "./types";
import { dayKey, timeKey } from "./stats";

export class PromptModal extends Modal {
	constructor(
		app: App,
		private heading: string,
		private placeholder: string,
		private initial: string,
		private cta: string,
		private onSubmit: (value: string) => void
	) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText(this.heading);
		let value = this.initial;
		const input = this.contentEl.createEl("input", { type: "text", cls: "sd-input" });
		input.value = this.initial;
		input.placeholder = this.placeholder;
		input.addEventListener("input", () => (value = input.value));
		const submit = () => {
			const v = value.trim();
			if (!v) return;
			this.close();
			this.onSubmit(v);
		};
		input.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				submit();
			}
		});
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText(this.cta).setCta().onClick(submit))
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()));
		window.setTimeout(() => input.focus(), 0);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

export class ConfirmModal extends Modal {
	constructor(
		app: App,
		private heading: string,
		private message: string,
		private cta: string,
		private onConfirm: () => void
	) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText(this.heading);
		this.contentEl.createEl("p", { text: this.message });
		new Setting(this.contentEl)
			.addButton((b) =>
				b
					.setButtonText(this.cta)
					.setWarning()
					.onClick(() => {
						this.close();
						this.onConfirm();
					})
			)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()));
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

export class SubjectsModal extends Modal {
	constructor(app: App, private plugin: StudyDashboardPlugin, private dashId: string) {
		super(app);
	}

	onOpen(): void {
		this.titleEl.setText("Subjects");
		this.draw();
	}

	private draw(): void {
		const el = this.contentEl;
		el.empty();
		const dash = this.plugin.getDashboard(this.dashId);
		el.createEl("p", {
			cls: "setting-item-description",
			text: "These appear in the subject dropdown. Removing a subject does not change past sessions.",
		});
		if (dash.subjects.length === 0) el.createEl("p", { text: "No subjects yet." });
		for (const subject of dash.subjects) {
			new Setting(el).setName(subject).addExtraButton((b) =>
				b
					.setIcon("trash-2")
					.setTooltip("Remove")
					.onClick(async () => {
						await this.plugin.removeSubject(this.dashId, subject);
						this.draw();
					})
			);
		}
		let value = "";
		const add = async () => {
			const v = value.trim();
			if (!v) return;
			await this.plugin.ensureSubject(this.dashId, v);
			this.draw();
		};
		new Setting(el)
			.addText((t) => {
				t.setPlaceholder("New subject");
				t.onChange((v) => (value = v));
				t.inputEl.addEventListener("keydown", (e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						void add();
					}
				});
			})
			.addButton((b) => b.setButtonText("Add").setCta().onClick(() => void add()));
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

export class EditSessionModal extends Modal {
	constructor(
		app: App,
		private plugin: StudyDashboardPlugin,
		private session: Session,
		private opts: { mustSetEnd?: boolean } = {}
	) {
		super(app);
	}

	onOpen(): void {
		const s = this.session;
		this.titleEl.setText(`Edit Session ${s.session}`);
		const el = this.contentEl;

		let date = dayKey(s.start);
		let startTime = timeKey(s.start);
		let endTime = s.end && !this.opts.mustSetEnd ? timeKey(s.end) : "";
		let subject = s.subject;
		let note = s.note;

		if (this.opts.mustSetEnd) {
			el.createEl("p", {
				cls: "sd-warn",
				text: "This session has been running for a long time. Set the time it really ended.",
			});
		}
		el.createEl("p", {
			cls: "setting-item-description",
			text: "Changes are saved with a note in the session that records what it was before.",
		});

		new Setting(el).setName("Date").addText((t) => {
			t.inputEl.type = "date";
			t.setValue(date).onChange((v) => (date = v));
		});
		new Setting(el).setName("Start").addText((t) => {
			t.inputEl.type = "time";
			t.setValue(startTime).onChange((v) => (startTime = v));
		});
		new Setting(el)
			.setName("End")
			.setDesc(
				this.opts.mustSetEnd
					? "Required."
					: "Leave empty to keep the session running. If earlier than the start, it ends the next day."
			)
			.addText((t) => {
				t.inputEl.type = "time";
				t.setValue(endTime).onChange((v) => (endTime = v));
			});

		const listId = "sd-subjects-" + Math.random().toString(36).slice(2);
		new Setting(el).setName("Subject").addText((t) => {
			t.setValue(subject).onChange((v) => (subject = v));
			t.inputEl.setAttribute("list", listId);
			const dl = el.createEl("datalist");
			dl.id = listId;
			for (const sub of this.plugin.getDashboard(s.dashboardId).subjects) {
				dl.createEl("option", { value: sub });
			}
		});
		new Setting(el).setName("Note").addText((t) => {
			t.setValue(note).onChange((v) => (note = v));
		});

		const save = async () => {
			if (!date || !startTime) {
				new Notice("Date and start time are required.");
				return;
			}
			if (this.opts.mustSetEnd && !endTime) {
				new Notice("Set an end time to stop this session.");
				return;
			}
			if (endTime && endTime === startTime) {
				new Notice("End time must be different from the start time.");
				return;
			}
			try {
				const changed = await this.plugin.applyEdit(s, {
					date,
					startTime,
					endTime,
					subject: subject.trim(),
					note: note.trim(),
				});
				new Notice(changed ? "Session updated." : "Nothing changed.");
				this.close();
			} catch (e) {
				console.error(e);
				new Notice("Could not save: " + (e as Error).message);
			}
		};

		new Setting(el)
			.addButton((b) => b.setButtonText("Save").setCta().onClick(() => void save()))
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()));
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

export class DashboardPicker extends FuzzySuggestModal<DashboardInfo> {
	constructor(app: App, private items: DashboardInfo[], private onPick: (d: DashboardInfo) => void) {
		super(app);
		this.setPlaceholder("Choose a study dashboard");
	}

	getItems(): DashboardInfo[] {
		return this.items;
	}

	getItemText(item: DashboardInfo): string {
		return item.name;
	}

	onChooseItem(item: DashboardInfo): void {
		this.onPick(item);
	}
}
