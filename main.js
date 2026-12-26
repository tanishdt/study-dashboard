var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// src/model.cjs
var require_model = __commonJS({
  "src/model.cjs"(exports2, module2) {
    var ALL_SUBJECTS = "@all";
    var statuses = ["Not started", "In progress", "Done"];
    var sections = ["workbench", "revisions", "overview", "syllabus", "materials", "banks"];
    var widths = { workbench: 12, revisions: 12, overview: 12, syllabus: 12, materials: 6, banks: 6 };
    var colors = ["#2674d4", "#087e5e", "#a35403", "#8c45b5", "#bd3d62"];
    var day = (d = /* @__PURE__ */ new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v, i) => String(v).padStart(i ? 2 : 4, "0")).join("-");
    function afterDays(delta, from = /* @__PURE__ */ new Date()) {
      const d = new Date(from);
      d.setDate(d.getDate() + delta);
      return day(d);
    }
    var str = (x, max = 100) => typeof x === "string" ? x.trim().slice(0, max) : "";
    var isDate = (x) => /^\d{4}-\d\d-\d\d$/.test(x ?? "") && Number.isFinite(Date.parse(x + "T12:00:00")) && day(/* @__PURE__ */ new Date(x + "T12:00:00")) === x;
    var clamp = (x, lo, hi, def = lo) => Number.isFinite(Number(x)) ? Math.min(hi, Math.max(lo, Math.round(Number(x)))) : def;
    var prefs = () => ({ label: "Subject", levels: ["Chapter", "Topic", "Subtopic", "Learning outcome"], revisionDays: [1, 7, 30], order: [...sections], hidden: [], widths: { ...widths }, height: 210, showPercent: true, color: "#2674d4" });
    var fresh = (name = "My study plan") => ({ name, nodes: [], banks: [], materials: [], cycles: [], prefs: prefs() });
    var id = () => Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, "0")).join("");
    function normalize(raw) {
      const output = { version: 5, active: "", plans: {}, notePlans: {} };
      if (raw && typeof raw === "object" && raw.plans && typeof raw.plans === "object") {
        for (const [key, p] of Object.entries(raw.plans)) {
          if (!/^[\w-]{1,80}$/.test(key) || !Object.hasOwn(raw.plans, key) || ["__proto__", "constructor", "prototype"].includes(key) || !p || typeof p !== "object") continue;
          const out = fresh(str(p.name) || "My study plan"), q = p.prefs ?? {}, d = out.prefs;
          d.label = str(q.label, 24) || d.label;
          if (Array.isArray(q.levels)) {
            const l = q.levels.slice(0, 8).map((x) => str(x, 24)).filter(Boolean);
            if (l.length) d.levels = l;
          }
          if (Array.isArray(q.revisionDays)) {
            const a = [...new Set(q.revisionDays.filter((x) => Number.isInteger(x) && x > 0 && x <= 3650))].sort((a2, b) => a2 - b).slice(0, 12);
            if (a.length) d.revisionDays = a;
          }
          const oldOrder = Array.isArray(q.order) ? q.order.filter((s) => sections.includes(s)) : [];
          d.order = [.../* @__PURE__ */ new Set([...oldOrder.includes("workbench") ? [] : ["workbench"], ...oldOrder, ...sections])];
          d.hidden = Array.isArray(q.hidden) ? sections.filter((s) => q.hidden.includes(s)) : [];
          if (Number(q.columns) === 1) d.widths.materials = d.widths.banks = 12;
          for (const section of sections) {
            const width = Number(q.widths?.[section]);
            if ([4, 6, 8, 12].includes(width)) d.widths[section] = width;
          }
          d.height = clamp(q.height ?? 210, 120, 420, 210);
          d.showPercent = q.showPercent !== false;
          if (colors.includes(q.color)) d.color = q.color;
          const cycleIds = /* @__PURE__ */ new Set();
          for (const c of Array.isArray(p.cycles) ? p.cycles : []) {
            if (!c || !str(c.id) || !str(c.name) || !isDate(c.start) || cycleIds.has(c.id)) continue;
            cycleIds.add(c.id);
            const offsets = cleanOffsets(c.offsets);
            out.cycles.push({ id: c.id, name: str(c.name), start: c.start, offsets: offsets.length ? offsets : [...d.revisionDays], scope: str(c.scope), archived: c.archived === true });
          }
          const seen = /* @__PURE__ */ new Set();
          for (const n of Array.isArray(p.nodes) ? p.nodes : []) {
            if (!n || !str(n.title) || !str(n.id) || seen.has(n.id)) continue;
            seen.add(n.id);
            const rounds = /* @__PURE__ */ new Set(), reviews = /* @__PURE__ */ new Set();
            out.nodes.push({
              id: n.id,
              parent: typeof n.parent === "string" && n.parent !== n.id ? n.parent : "",
              title: str(n.title),
              status: statuses.includes(n.status) ? n.status : statuses[0],
              revisionOffset: clamp(n.revisionOffset ?? 0, -1e6, 1e6, 0),
              reviews: (Array.isArray(n.reviews) ? n.reviews : []).filter((r) => r && str(r.id) && !reviews.has(r.id) && reviews.add(r.id) && isDate(r.done)).map((r) => ({ id: r.id, done: r.done })),
              rounds: (Array.isArray(n.rounds) ? n.rounds : []).filter((r) => r && str(r.id) && !rounds.has(r.id) && rounds.add(r.id) && isDate(r.due)).map((r) => ({ id: r.id, due: r.due, done: isDate(r.done) ? r.done : "", cycle: cycleIds.has(r.cycle) ? r.cycle : "", number: clamp(r.number ?? 0, 0, 999) }))
            });
          }
          const nodes = new Map(out.nodes.map((n) => [n.id, n]));
          for (const n of out.nodes) {
            const visited = /* @__PURE__ */ new Set([n.id]);
            let at = n.parent;
            while (at) {
              if (!nodes.has(at) || visited.has(at)) {
                n.parent = "";
                break;
              }
              visited.add(at);
              at = nodes.get(at).parent;
            }
          }
          const ids = /* @__PURE__ */ new Set();
          out.banks = (Array.isArray(p.banks) ? p.banks : []).filter((b) => b && str(b.id) && str(b.name) && !ids.has(b.id) && ids.add(b.id)).map((b) => {
            const total = b.total == null ? null : clamp(b.total, 1, 1e5, 1);
            return { id: b.id, topic: subjectId(b.topic, nodes), name: str(b.name), total, done: clamp(b.done, 0, total), notes: str(b.notes, 500), checks: cleanChecks(b.checks, b.topic === ALL_SUBJECTS ? "" : subjectId(b.topic, nodes)) };
          });
          const materialIds = /* @__PURE__ */ new Set();
          out.materials = (Array.isArray(p.materials) ? p.materials : []).filter((m) => m && str(m.id) && str(m.name) && !materialIds.has(m.id) && materialIds.add(m.id)).map((m) => ({ id: m.id, name: str(m.name), topic: subjectId(m.topic, nodes), total: m.total == null ? null : clamp(m.total, 1, 1e5, 1), notes: str(m.notes, 500), checks: cleanChecks(m.checks, m.topic === ALL_SUBJECTS ? "" : subjectId(m.topic, nodes)) }));
          output.plans[key] = out;
        }
      }
      if (!Object.keys(output.plans).length) output.plans.default = fresh();
      output.active = typeof raw?.active === "string" && Object.hasOwn(output.plans, raw.active) ? raw.active : Object.keys(output.plans)[0];
      output.notePlans = Object.fromEntries(Object.entries(raw?.notePlans ?? {}).filter(([path, k]) => path && typeof k === "string" && Object.hasOwn(output.plans, k)));
      return output;
    }
    function subjectId(id2, nodes) {
      if (id2 === ALL_SUBJECTS) return ALL_SUBJECTS;
      let n = nodes.get(id2);
      while (n?.parent) n = nodes.get(n.parent);
      return n?.id ?? "";
    }
    var validStage = /^(?:baseline|(?:one|[\w-]{1,100}):[0-9]+)$/;
    function checkKey(subject, stage) {
      return encodeURIComponent(subject) + "|" + stage;
    }
    function matchesSubject(resource, subject) {
      return !!subject && (resource.topic === subject || resource.topic === ALL_SUBJECTS);
    }
    function cleanChecks(value, legacySubject) {
      const result = [];
      for (const [key, date] of Object.entries(value && typeof value === "object" ? value : {})) {
        if (!isDate(date)) continue;
        const separator = key.indexOf("|"), stage = separator < 0 ? key : key.slice(separator + 1);
        if (!validStage.test(stage)) continue;
        if (separator < 0) result.push([legacySubject ? checkKey(legacySubject, stage) : key, date]);
        else if (separator > 0 && /^[A-Za-z0-9%_.~!*'()-]+$/.test(key.slice(0, separator))) result.push([key, date]);
      }
      return Object.fromEntries(result);
    }
    function stages(plan, subject) {
      const ids = subtree(plan, subject), groups = /* @__PURE__ */ new Map(), cycles = new Map(plan.cycles.map((c) => [c.id, c]));
      for (const r of dueRounds(plan)) {
        if (!ids.has(r.node.id) || cycles.get(r.cycle)?.archived) continue;
        const num = r.number || r.node.rounds.filter((x) => x.cycle === r.cycle).findIndex((x) => x.id === r.id) + 1;
        const key = (r.cycle || "one") + ":" + num;
        if (!groups.has(key)) groups.set(key, { key, name: (cycles.get(r.cycle)?.name ?? "One-off") + " \xB7 Round " + num, rows: [] });
        groups.get(key).rows.push(r);
      }
      const list = [...groups.values()];
      return { active: (list.find((stage) => stage.rows.some((r) => !r.done)) ?? list.at(-1))?.key ?? "baseline", list };
    }
    function children(plan, node) {
      return plan.nodes.filter((n) => n.parent === node);
    }
    function subtree(plan, node) {
      const list = /* @__PURE__ */ new Set([node]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const n of plan.nodes) if (n.parent && list.has(n.parent) && !list.has(n.id)) {
          list.add(n.id);
          changed = true;
        }
      }
      return list;
    }
    function tally(plan, list = plan.nodes) {
      const parents = new Set(plan.nodes.map((n) => n.parent).filter(Boolean));
      const leaves = list.filter((n) => !parents.has(n.id));
      const results = statuses.map((status) => leaves.filter((n) => n.status === status).length);
      return { total: leaves.length, results, percent: leaves.length ? Math.round(results[2] * 100 / leaves.length) : 0 };
    }
    function dueRounds(plan) {
      return plan.nodes.flatMap((n) => n.rounds.map((r) => ({ ...r, node: n }))).sort((a, b) => a.due.localeCompare(b.due));
    }
    function cleanOffsets(values) {
      return Array.isArray(values) ? [...new Set(values.filter((n) => Number.isInteger(n) && n >= 0 && n <= 3650))].sort((a, b) => a - b).slice(0, 12) : [];
    }
    function addRounds(node, intervals, now = /* @__PURE__ */ new Date(), cycle = "") {
      if (node.rounds.some((r) => (r.cycle || "") === cycle)) return false;
      node.rounds.push(...cleanOffsets(intervals).map((delta, i) => ({ id: id(), due: afterDays(delta, now), done: "", cycle, number: i + 1 })));
      return true;
    }
    function leavesIn(plan, scope = "") {
      const ids = scope ? subtree(plan, scope) : null;
      const parents = new Set(plan.nodes.map((n) => n.parent).filter(Boolean));
      return plan.nodes.filter((n) => !parents.has(n.id) && (!ids || ids.has(n.id)));
    }
    function createCycle(plan, { name, start, offsets, scope = "", nodes = null }) {
      const appliedOffsets = cleanOffsets(offsets);
      const targets = nodes ? plan.nodes.filter((n) => nodes.includes(n.id)) : leavesIn(plan, scope);
      if (!str(name) || !isDate(start) || !appliedOffsets.length || !targets.length) return null;
      const cycle = { id: id(), name: str(name), start, offsets: appliedOffsets, scope, archived: false };
      plan.cycles.push(cycle);
      for (const n of targets) addRounds(n, appliedOffsets, /* @__PURE__ */ new Date(start + "T12:00:00"), cycle.id);
      return cycle;
    }
    function attachSubject(plan, cycleId, subjectId2) {
      const cycle = plan.cycles.find((c) => c.id === cycleId);
      const subject = plan.nodes.find((n) => n.id === subjectId2 && !n.parent);
      if (!cycle || !subject) return 0;
      let added = 0;
      for (const n of leavesIn(plan, subject.id)) {
        if (addRounds(n, cycle.offsets, /* @__PURE__ */ new Date(cycle.start + "T12:00:00"), cycle.id)) added++;
      }
      return added;
    }
    function cycleStats(rows, today = day()) {
      const pending = rows.filter((r) => !r.done);
      return {
        all: rows.length,
        complete: rows.length - pending.length,
        overdue: pending.filter((r) => r.due < today).length,
        dueToday: pending.filter((r) => r.due === today).length,
        next: pending.map((r) => r.due).sort()[0] ?? "",
        topics: new Set(rows.map((r) => r.node.id)).size,
        completeTopics: new Set(rows.filter((r) => r.done && !pending.some((p) => p.node.id === r.node.id)).map((r) => r.node.id)).size
      };
    }
    function bankTotals(plan) {
      return plan.banks.reduce((r, b) => ({ done: r.done + b.done, total: r.total + b.total }), { done: 0, total: 0 });
    }
    function reviewCount(node) {
      return (node.rounds ?? []).filter((r) => r.done).length + (node.reviews ?? []).length;
    }
    function currentRevision(node) {
      return Math.max(1, reviewCount(node) + 1 + (node.revisionOffset ?? 0));
    }
    function setRevision(node, number) {
      if (!Number.isInteger(number) || number < 1 || number > 9999) return false;
      node.revisionOffset = number - 1 - reviewCount(node);
      return true;
    }
    function nextReview(plan, node) {
      const archived = new Set(plan.cycles.filter((c) => c.archived).map((c) => c.id));
      return (node.rounds ?? []).filter((r) => !r.done && !archived.has(r.cycle)).sort((a, b) => a.due.localeCompare(b.due) || (a.number ?? 0) - (b.number ?? 0))[0];
    }
    function completeReview(plan, node, today = day()) {
      if (!isDate(today)) return null;
      const pending = nextReview(plan, node);
      if (pending) {
        pending.done = today;
        return { kind: "round", id: pending.id };
      }
      node.reviews ??= [];
      const record = { id: id(), done: today };
      node.reviews.push(record);
      return { kind: "review", id: record.id };
    }
    function undoReview(node, record) {
      if (!record) return false;
      if (record.kind === "round") {
        const r = node.rounds.find((r2) => r2.id === record.id && r2.done);
        if (!r) return false;
        r.done = "";
        return true;
      }
      if (record.kind === "review") {
        const before = node.reviews?.length ?? 0;
        node.reviews = (node.reviews ?? []).filter((r) => r.id !== record.id);
        return node.reviews.length !== before;
      }
      return false;
    }
    function revisionRange(plan, node) {
      const leaves = leavesIn(plan, node.id), values = leaves.map(currentRevision);
      return { min: Math.min(...values), max: Math.max(...values), count: values.length };
    }
    module2.exports = { reviewCount, currentRevision, setRevision, nextReview, completeReview, undoReview, revisionRange, ALL_SUBJECTS, checkKey, matchesSubject, attachSubject, stages, subjectId, statuses, sections, colors, day, afterDays, str, isDate, clamp, prefs, fresh, id, normalize, children, subtree, tally, dueRounds, addRounds, cleanOffsets, leavesIn, createCycle, cycleStats, bankTotals };
  }
});

// src/notes.cjs
var require_notes = __commonJS({
  "src/notes.cjs"(exports2, module2) {
    var lang = "study-planner-dashboard";
    var planId = (body) => /^\s*plan:\s*([\w-]{1,80})\s*$/m.exec(body)?.[1] ?? "";
    function block(key, name) {
      const clean = JSON.stringify(name).replaceAll("`", "\\u0060");
      return "```" + lang + "\nplan: " + key + "\nexam: " + clean + "\n```";
    }
    function fences(text) {
      let current = null, at = 0, all = [];
      for (const line of text.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
        const raw = line.replace(/\r?\n$/, "");
        const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(raw);
        if (m && !current) current = { from: at, bodyFrom: at + line.length, mark: m[1][0], len: m[1].length, dashboard: m[2].trim() === lang };
        else if (m && current && m[1][0] === current.mark && m[1].length >= current.len && !m[2].trim()) {
          if (current.dashboard) {
            const body = text.slice(current.bodyFrom, at);
            all.push({ from: current.from, to: at + raw.length, body, key: planId(body), blank: !body.trim() });
          }
          current = null;
        }
        at += line.length;
      }
      return { all, unclosed: !!current };
    }
    function nextEdit(text, key, name, { relink = false, bound = "" } = {}) {
      const { all, unclosed } = fences(text), value = block(key, name).replaceAll("\n", text.includes("\r\n") ? "\r\n" : "\n");
      const eol = text.includes("\r\n") ? "\r\n" : "\n";
      if (unclosed || all.length > 1) return null;
      if (all.length === 1) {
        if (!relink && (!all[0].blank || bound)) return null;
        return { from: all[0].from, to: all[0].to, value };
      }
      return { from: text.length, to: text.length, value: (text.length ? text.endsWith(eol) ? eol : eol + eol : "") + value + eol };
    }
    function nameStem(value) {
      return value.replace(/[<>:"/\\|?*\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().replace(/^[. ]+|[. ]+$/g, "").slice(0, 90).trim() || "Exam";
    }
    module2.exports = { block, planId, fences, nextEdit, nameStem };
  }
});

// src/main.cjs
var { Plugin, MarkdownRenderChild, Modal, Notice, MarkdownView } = require("obsidian");
var M = require_model();
var N = require_notes();
var titles = { workbench: "Current revisions by subject", overview: "Progress", syllabus: "Syllabus", revisions: "Revision cycles", materials: "Reading Material", banks: "Question banks" };
function el(p, t, text, cls) {
  const e = p.ownerDocument.createElement(t);
  if (text !== void 0) e.textContent = text;
  if (cls) e.className = cls;
  p.append(e);
  return e;
}
function btn(p, text, run, cls) {
  const b = el(p, "button", text, cls);
  b.type = "button";
  b.addEventListener("click", run);
  return b;
}
function field(p, label, value = "", type = "text") {
  const w = el(p, "label", void 0, "spl-field");
  el(w, "span", label);
  const x = el(w, type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") x.type = type;
  x.value = value;
  return x;
}
function select(p, label, options, value) {
  const w = el(p, "label", void 0, "spl-field");
  el(w, "span", label);
  const s = el(w, "select");
  s.setAttribute("aria-label", label);
  for (const [v, t] of options) {
    const o = el(s, "option", t);
    o.value = v;
  }
  s.value = value;
  return s;
}
function toggle(p, label, value) {
  const w = el(p, "label", void 0, "spl-check");
  const x = el(w, "input");
  x.type = "checkbox";
  x.checked = value;
  el(w, "span", label);
  return x;
}
var Editor = class extends Modal {
  constructor(app, title, build) {
    super(app);
    this.title = title;
    this.build = build;
  }
  onOpen() {
    const c = this.contentEl;
    c.replaceChildren();
    c.classList.add("spl-editor");
    el(c, "h2", this.title);
    const f = el(c, "form");
    const save = this.build(f, this);
    const foot = el(f, "div", void 0, "spl-actions");
    btn(foot, "Cancel", () => this.close());
    const b = el(foot, "button", "Save", "mod-cta");
    b.type = "submit";
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      b.disabled = true;
      try {
        if (await save() !== false) this.close();
      } catch {
        new Notice("Study Dashboard could not save. Try again.");
      } finally {
        b.disabled = false;
      }
    });
    f.querySelector("input,select")?.focus();
  }
  onClose() {
    this.contentEl.replaceChildren();
  }
};
module.exports = class StudyPlanner extends Plugin {
  async onload() {
    this.data = M.normalize(await this.loadData());
    this.views = /* @__PURE__ */ new Set();
    this.writes = Promise.resolve();
    this.registerMarkdownCodeBlockProcessor("study-planner-dashboard", (source, root, ctx) => {
      const fixed = N.planId(source);
      ctx.addChild(new Board(root, this, fixed, ctx.sourcePath));
    });
    this.addCommand({ id: "insert-dashboard", name: "Insert Study Dashboard", editorCallback: (ed) => {
      const snapshot = { from: ed.getCursor?.("from"), to: ed.getCursor?.("to"), selection: ed.getSelection?.() };
      this.setupPlan(async (key) => {
        const block = "\n" + N.block(key, this.data.plans[key].name) + "\n";
        if (snapshot.from && snapshot.to && ed.replaceRange) {
          if (ed.getRange(snapshot.from, snapshot.to) !== snapshot.selection) {
            new Notice("The selected text changed. Run Insert Study Dashboard again.");
            return false;
          }
          ed.replaceRange(block, snapshot.from, snapshot.to);
        } else ed.replaceSelection(block);
      });
    } });
    if (this.app.vault?.on && this.registerEvent) this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      const affected = (e) => e === oldPath || e.startsWith(oldPath + "/");
      const rename = (path) => file.path + path.slice(oldPath.length);
      for (const view of this.views) if (view.path && affected(view.path)) view.path = rename(view.path);
      if (Object.keys(this.data.notePlans).some(affected)) this.write((d) => {
        for (const [path, key] of Object.entries(d.notePlans)) if (affected(path)) {
          delete d.notePlans[path];
          Object.defineProperty(d.notePlans, rename(path), { value: key, enumerable: true, configurable: true, writable: true });
        }
      }).catch(() => new Notice("Could not move this note\u2019s dashboard link."));
    }));
    const command = (id, name, run) => this.addCommand({ id, name, callback: () => Promise.resolve().then(run).catch(() => new Notice("Study Dashboard could not open this note.")) });
    command("open-dashboard-note", "Open Study Dashboard", () => this.openHere());
    command("new-dashboard-note", "New Study Dashboard", () => this.addPlanHere({ newOnly: true }));
    command("manage-dashboard-notes", "Manage Study Dashboards", () => this.managePlans());
  }
  currentNote() {
    const view = this.app.workspace.getActiveViewOfType?.(MarkdownView);
    const file = view?.file ?? this.app.workspace.getActiveFile?.();
    return file?.extension === "md" ? { file, editor: view?.getMode?.() === "preview" ? null : view?.editor } : null;
  }
  async readNote(target) {
    return target.editor?.getValue?.() ?? await this.app.vault.cachedRead(target.file);
  }
  async applyPlan(target, key, name, relink = false) {
    const flags = { relink, bound: this.data.notePlans[target.file.path] };
    const apply = (text) => N.nextEdit(text, key, name, flags);
    if (target.editor?.getValue && target.editor?.replaceRange && this.currentNote()?.editor === target.editor && this.currentNote()?.file === target.file) {
      const text = target.editor.getValue(), edit = apply(text);
      if (!edit) return false;
      const from = target.editor.offsetToPos(edit.from), to = target.editor.offsetToPos(edit.to);
      target.editor.replaceRange(edit.value, from, to);
      return true;
    }
    if (target.editor) {
      new Notice("Return to the original note before saving.");
      return false;
    }
    let changed = false;
    await this.app.vault.process(target.file, (text) => {
      const edit = apply(text);
      if (!edit) return text;
      changed = true;
      return text.slice(0, edit.from) + edit.value + text.slice(edit.to);
    });
    return changed;
  }
  async uniqueNote(name, key, { exportText } = {}) {
    const stem = N.nameStem(name) + (exportText ? " Study Dashboard snapshot" : " Study Dashboard");
    for (let i = 1; i <= 100; i++) {
      const path = stem + (i === 1 ? "" : " " + i) + ".md";
      if (this.app.vault.getAbstractFileByPath(path)) continue;
      try {
        return await this.app.vault.create(path, exportText ?? N.block(key, name) + "\n");
      } catch (err) {
        if (!this.app.vault.getAbstractFileByPath(path)) throw err;
      }
    }
    throw Error("No unique note name available");
  }
  async addPlanHere({ newOnly = false, target = this.currentNote() } = {}) {
    let allowHere = !!target;
    if (target) {
      const flags = { bound: this.data.notePlans[target.file.path] };
      allowHere = !!N.nextEdit(await this.readNote(target), "probe", "Probe", flags);
    }
    this.setupPlan(async (key, name) => {
      if (target && allowHere) {
        if (!await this.applyPlan(target, key, name)) {
          new Notice("This note changed or already has a dashboard. Nothing was overwritten.");
          return false;
        }
      } else {
        const file = await this.uniqueNote(name, key);
        await this.app.workspace.getLeaf(false).openFile(file);
      }
      return true;
    }, { newOnly, where: target ? allowHere ? "Add the dashboard to " + target.file.path + " without changing its title or notes." : "This note already has a dashboard or unfinished code block. Save to create a separate note instead; this one will not change." : "Save to create a new exam note. If the name exists, the new note gets a numbered suffix." });
  }
  async openHere() {
    const target = this.currentNote();
    if (!target) {
      this.managePlans();
      return;
    }
    if (N.fences(await this.readNote(target)).all.length) {
      const active = this.app.workspace.activeLeaf?.view?.containerEl;
      const board = [...this.views].find((v) => v.path === target.file.path && v.root.isConnected && (!active || active.contains(v.root)));
      if (board) {
        board.root.scrollIntoView({ block: "nearest" });
        board.root.tabIndex = -1;
        board.root.focus({ preventScroll: true });
      } else new Notice("This note already has a dashboard. Switch to Live Preview or Reading view to use it.");
      return;
    }
    await this.addPlanHere({ target });
  }
  managePlans() {
    const target = this.currentNote(), modal = new Modal(this.app);
    modal.onClose = () => modal.contentEl.replaceChildren();
    modal.onOpen = () => {
      const f = modal.contentEl;
      f.classList.add("spl-editor");
      el(f, "h2", "Manage Study Dashboards");
      const options = Object.entries(this.data.plans).map(([key, p]) => [key, p.name]);
      const plan = select(f, "Study dashboard", options, options[0]?.[0]);
      const actions = el(f, "div", void 0, "spl-actions");
      const run = (fn) => async () => {
        try {
          await fn(plan.value);
        } catch {
          new Notice("Study Dashboard could not finish that action. Your notes were not overwritten.");
        }
      };
      btn(actions, "Open dashboard note", run(async (key) => {
        const files = this.app.vault.getMarkdownFiles?.() ?? [];
        const ordered = target ? [target.file, ...files.filter((file) => file !== target.file)] : files;
        for (const file of ordered) {
          const text = await this.readNote(file === target?.file ? target : { file });
          if (N.fences(text).all.some((f2) => f2.key === key || !f2.key && this.data.notePlans[file.path] === key)) {
            modal.close();
            if (file !== target?.file) await this.app.workspace.getLeaf(false).openFile(file);
            else await this.openHere();
            return;
          }
        }
        el(f, "p", "No note is linked to this plan. Use Link or relink current note, or Create a linked note.", "spl-muted");
      }));
      btn(actions, "Create a linked note", run(async (key) => {
        const file = await this.uniqueNote(this.data.plans[key].name, key);
        await this.app.workspace.getLeaf(false).openFile(file);
        modal.close();
      }));
      const relink = btn(actions, "Link or relink current note", run(async (key) => {
        if (!target) return;
        const name = this.data.plans[key].name;
        modal.close();
        new Editor(this.app, "Link " + name + " here", (form) => {
          el(form, "p", "Only the dashboard block in " + target.file.path + " will change. The previous plan and the rest of the note will be kept.");
          const ok = toggle(form, "Confirm this note should display " + name, false);
          ok.required = true;
          return async () => {
            if (!await this.applyPlan(target, key, name, true)) {
              new Notice("This note has multiple dashboard blocks or an unfinished code block. Nothing changed.");
              return false;
            }
            return true;
          };
        }).open();
      }));
      relink.disabled = !target;
      btn(actions, "Rename plan", run(async (key) => {
        modal.close();
        new Editor(this.app, "Rename exam plan", (form) => {
          const input = field(form, "Exam name", this.data.plans[key].name);
          input.required = true;
          input.maxLength = 100;
          el(form, "p", "Renames the plan, not any note. To refresh the exam label stored inside a note\u2019s block, relink that note to this same plan.", "spl-muted");
          return () => {
            const name = M.str(input.value);
            if (!name) return false;
            return this.write((d) => {
              d.plans[key].name = name;
            });
          };
        }).open();
      }));
      btn(actions, "Export Markdown snapshot", run(async (key) => {
        const p = this.data.plans[key];
        const safe = (s) => String(s).replace(/[\r\n]+/g, " ").replace(/[\\<>]/g, "\\$&");
        const out = ["# " + safe(p.name) + " Study Dashboard snapshot", "", "Exported " + M.day() + ". This is a static copy; it does not edit the dashboard.", "", "## Syllabus"];
        const walk = (id, depth) => {
          for (const n of M.children(p, id)) {
            out.push("  ".repeat(depth) + "- " + safe(n.title) + " (" + safe(n.status) + ", current revision " + M.currentRevision(n) + ")");
            for (const review of n.reviews ?? []) out.push("  ".repeat(depth + 1) + "- Review completed " + review.done);
            walk(n.id, depth + 1);
          }
        };
        walk("", 0);
        out.push("", "## Scheduled revisions");
        for (const r of M.dueRounds(p)) {
          const cycle = p.cycles.find((x) => x.id === r.cycle);
          out.push("- " + safe(r.node.title) + " \xB7 " + safe(cycle?.name ?? "One-off") + " \xB7 Round " + (r.number || "\u2014") + " \xB7 Due " + r.due + (r.done ? " \xB7 Done " + r.done : ""));
        }
        for (const [key2, heading] of [["materials", "Reading material"], ["banks", "Question banks"]]) {
          out.push("", "## " + heading);
          for (const b of p[key2]) {
            const subject = b.topic === M.ALL_SUBJECTS ? "All subjects" : p.nodes.find((n) => n.id === b.topic)?.title ?? "Unlinked";
            out.push("- " + safe(b.name) + " \xB7 " + safe(subject) + (b.total ? key2 === "banks" ? " \xB7 " + b.done + "/" + b.total + " questions" : " \xB7 " + b.total + " units" : "") + (b.notes ? " \xB7 " + safe(b.notes) : ""));
            for (const n of M.children(p, "")) {
              if (!M.matchesSubject(b, n.id)) continue;
              const prefix = M.checkKey(n.id, "");
              for (const [k, date] of Object.entries(b.checks)) if (k.startsWith(prefix)) {
                const stage = k.slice(prefix.length), [cycle, num] = stage.split(":");
                out.push("  - " + safe(n.title) + " \xB7 " + (stage === "baseline" ? "Before first revision" : safe(p.cycles.find((c) => c.id === cycle)?.name ?? "One-off") + " \xB7 Round " + num) + " \xB7 Done " + date);
              }
            }
          }
        }
        const file = await this.uniqueNote(p.name, key, { exportText: out.join("\n") + "\n" });
        await this.app.workspace.getLeaf(false).openFile(file);
        modal.close();
      }));
    };
    modal.open();
  }
  setupPlan(attach, { newOnly = false, where = "" } = {}) {
    const entries = Object.entries(this.data.plans);
    new Editor(this.app, newOnly ? "New Study Dashboard" : "Set up this dashboard", (f) => {
      if (where) el(f, "p", where, "spl-muted");
      const mode = select(f, "Dashboard setup", [["new", "Create a new dashboard"], ["link", "Link an existing plan"]], "new");
      const name = field(f, newOnly ? "Exam name" : "Dashboard name", "");
      name.maxLength = 100;
      const existing = select(f, "Existing plan", entries.map(([id, p]) => [id, p.name]), entries[0]?.[0]);
      const sync = () => {
        name.parentElement.hidden = mode.value !== "new";
        name.required = mode.value === "new";
        existing.parentElement.hidden = mode.value !== "link";
      };
      mode.parentElement.hidden = newOnly;
      mode.addEventListener("change", sync);
      sync();
      return async () => {
        if (mode.value === "link") return this.data.plans[existing.value] ? attach(existing.value, this.data.plans[existing.value].name) : false;
        const title = M.str(name.value);
        if (!title) return false;
        const key = M.id();
        await this.write((d) => {
          d.plans[key] = M.fresh(title);
        });
        return attach(key, title);
      };
    }).open();
  }
  bindNote(path, key) {
    return this.write((d) => {
      Object.defineProperty(d.notePlans, path, { value: key, enumerable: true, configurable: true, writable: true });
    });
  }
  write(mutator) {
    const job = this.writes.then(async () => {
      const copy = JSON.parse(JSON.stringify(this.data));
      mutator(copy);
      const next = M.normalize(copy);
      await this.saveData(next);
      this.data = next;
      for (const view of this.views) view.draw();
    });
    this.writes = job.catch(() => {
    });
    return job;
  }
};
var Board = class extends MarkdownRenderChild {
  constructor(root, plugin, fixed, path) {
    super(root);
    this.root = root;
    this.plugin = plugin;
    this.fixed = fixed;
    this.path = path;
    this.collapsed = /* @__PURE__ */ new Set();
    this.query = "";
    this.status = "";
    this.rev = "pending";
    this.cycle = "active";
    this.bank = "all";
    this.stage = /* @__PURE__ */ new Map();
    this.advanced = false;
    this.glanceCollapsed = /* @__PURE__ */ new Set();
    this.undoRecords = /* @__PURE__ */ new Map();
  }
  onload() {
    this.plugin.views.add(this);
    this.draw();
  }
  onunload() {
    this.plugin.views.delete(this);
  }
  edit(title, form) {
    new Editor(this.plugin.app, title, form).open();
  }
  change(fn) {
    const key = this.key;
    return this.plugin.write((data) => {
      if (data.plans[key]) fn(data.plans[key], data);
    });
  }
  choose(fn) {
    void fn.catch(() => new Notice("Study Dashboard could not save. Try again."));
  }
  draw() {
    const r = this.root;
    const focus = r.ownerDocument.activeElement;
    const fieldKey = r.contains(focus) ? focus.dataset.splFocus : null;
    const cursor = fieldKey === "search" ? focus.selectionStart : null;
    r.replaceChildren();
    r.classList.add("spl-root");
    const d = this.plugin.data, bound = this.path && Object.hasOwn(d.notePlans, this.path) ? d.notePlans[this.path] : "";
    this.key = this.fixed || bound || "";
    const p = Object.hasOwn(d.plans, this.key) ? d.plans[this.key] : null;
    this.plan = p;
    if (!p) {
      const empty = el(r, "section", void 0, "spl-workbench");
      el(empty, "h2", this.fixed ? "Dashboard plan unavailable" : "Set up this dashboard");
      el(empty, "p", this.fixed ? "The plan linked in this block is missing. Reinsert a dashboard block to choose another plan." : "Create a separate dashboard for this note, or link an existing plan without losing its data.");
      if (!this.fixed && this.path) btn(empty, "Set up dashboard", () => this.plugin.setupPlan(async (key, name) => {
        const target = this.plugin.currentNote();
        if (target?.file.path === this.path && await this.plugin.applyPlan(target, key, name)) return true;
        return this.plugin.bindNote(this.path, key);
      }), "mod-cta");
      else if (!this.fixed) el(empty, "p", "Open a Markdown note and run Insert Study Dashboard to link a plan.", "spl-muted");
      return;
    }
    r.style.setProperty("--spl-accent", p.prefs.color);
    const tools = el(r, "div", void 0, "spl-layout-tools");
    if (!this.advanced) {
      this.glance(r);
      return;
    }
    btn(tools, "Back to revision tracker", () => {
      this.advanced = false;
      this.draw();
    }, "spl-layout-button");
    btn(tools, "Customize layout", () => this.customize(), "spl-layout-button");
    const grid = el(r, "div", void 0, "spl-grid spl-layout-grid");
    for (const sec of p.prefs.order) {
      if (p.prefs.hidden.includes(sec)) continue;
      if (sec === "workbench") {
        const board = this.workbench(grid);
        board.dataset.panel = sec;
        board.style.setProperty("--spl-panel-width", p.prefs.widths[sec]);
        continue;
      }
      const card = el(grid, "section", void 0, "spl-card spl-" + sec);
      card.setAttribute("aria-label", titles[sec]);
      card.dataset.panel = sec;
      card.style.setProperty("--spl-panel-width", p.prefs.widths[sec]);
      const head = el(card, "div", void 0, "spl-card-head");
      el(head, "h3", titles[sec]);
      this[sec](card, head);
    }
    if (grid.childElementCount === 0) el(r, "p", "All panels are hidden. Open Customize layout to show them.", "spl-muted");
    if (fieldKey) {
      const f = [...r.querySelectorAll("[data-spl-focus]")].find((x) => x.dataset.splFocus === fieldKey);
      if (f) {
        f.focus({ preventScroll: true });
        if (cursor !== null) f.setSelectionRange(cursor, cursor);
      }
    }
  }
  glance(root) {
    const p = this.plan, board = el(root, "section", void 0, "spl-glance");
    board.setAttribute("aria-label", "Revision tracker");
    const header = el(board, "header", void 0, "spl-glance-header");
    const title = el(header, "div");
    el(title, "span", p.name, "spl-kicker");
    el(title, "h2", "Revision tracker");
    el(title, "p", "See your current revision cycle. Mark it done to move to the next.", "spl-muted");
    const toolbar = el(header, "div", void 0, "spl-glance-actions");
    btn(toolbar, "+ Subject", () => this.glanceEditor(""), "mod-cta");
    btn(toolbar, "More", () => {
      this.advanced = true;
      this.draw();
    }, "spl-glance-more").setAttribute("aria-label", "More: scheduling, resources and settings");
    const subjects = M.children(p, "");
    if (!subjects.length) {
      const empty = el(board, "div", void 0, "spl-glance-empty");
      el(empty, "strong", "Start with a subject");
      el(empty, "p", "Topics are optional. Track a whole subject or individual topics.", "spl-muted");
      return;
    }
    const list = el(board, "div", void 0, "spl-glance-list");
    for (const subject of subjects) {
      const card = el(list, "article", void 0, "spl-glance-card");
      card.setAttribute("aria-label", subject.title);
      this.glanceRow(card, subject, 0);
    }
  }
  glanceRow(parent, node, depth) {
    const children = M.children(this.plan, node.id);
    const row = el(parent, "div", void 0, "spl-glance-row" + (depth ? " spl-glance-topic" : " spl-glance-subject"));
    row.dataset.node = node.id;
    const name = el(row, "div", void 0, "spl-glance-name");
    if (children.length) {
      const collapse = btn(name, this.glanceCollapsed.has(node.id) ? "\u25B8" : "\u25BE", () => {
        this.glanceCollapsed.has(node.id) ? this.glanceCollapsed.delete(node.id) : this.glanceCollapsed.add(node.id);
        this.draw();
      }, "spl-glance-icon");
      collapse.setAttribute("aria-label", (this.glanceCollapsed.has(node.id) ? "Expand " : "Collapse ") + node.title);
      collapse.setAttribute("aria-expanded", String(!this.glanceCollapsed.has(node.id)));
    }
    const label = el(name, depth ? "strong" : "h3", node.title);
    label.title = this.breadcrumb(node);
    const status = el(row, "div", void 0, "spl-glance-state");
    const actions = el(row, "div", void 0, "spl-glance-row-actions");
    if (children.length) {
      const { min, max, count } = M.revisionRange(this.plan, node);
      const badge = el(status, "span", min === max ? "Cycle " + min : "Cycles " + min + "\u2013" + max, "spl-cycle-badge" + (min !== max ? " spl-mixed" : ""));
      badge.dataset.cycle = String(min);
      badge.title = "Current cycle range across " + count + " topics";
      el(status, "small", count + " " + (count === 1 ? "topic" : "topics"), "spl-muted");
    } else {
      const cycle = M.currentRevision(node), badge = el(status, "span", "Cycle " + cycle, "spl-cycle-badge");
      badge.dataset.cycle = String(cycle);
      const done = M.nextReview(this.plan, node);
      if (done) el(status, "small", "Due " + done.due, "spl-muted");
      const complete = btn(actions, "Done", () => {
        complete.disabled = true;
        let record;
        this.choose(this.change((p) => {
          const n = p.nodes.find((x) => x.id === node.id);
          if (n) {
            record = M.completeReview(p, n);
            if (record) this.undoRecords.set(node.id, record);
          }
        }));
      }, "spl-glance-done");
      complete.setAttribute("aria-label", "Complete revision for " + node.title);
      if (this.undoRecords.has(node.id)) {
        const undo = btn(actions, "\u21B6", () => {
          const rec = this.undoRecords.get(node.id);
          this.undoRecords.delete(node.id);
          this.choose(this.change((p) => {
            const n = p.nodes.find((x) => x.id === node.id);
            if (n) M.undoReview(n, rec);
          }));
        }, "spl-glance-icon");
        undo.setAttribute("aria-label", "Undo last revision for " + node.title);
        undo.title = "Undo last revision";
      }
    }
    if (!depth || children.length) {
      const add = btn(actions, "+ Topic", () => this.glanceEditor(node.id), "spl-glance-add");
      add.setAttribute("aria-label", "Add topic to " + node.title);
    }
    const edit = btn(actions, "\u22EF", () => this.glanceEditor(node.parent, node), "spl-glance-icon");
    edit.setAttribute("aria-label", "Edit " + node.title);
    edit.title = "Edit " + node.title;
    if (children.length && !this.glanceCollapsed.has(node.id)) {
      const list = el(parent, "div", void 0, "spl-glance-children");
      for (const child of children) this.glanceRow(list, child, depth + 1);
    }
  }
  glanceEditor(parent, existing) {
    const branch = existing && M.children(this.plan, existing.id).length;
    const type = parent ? "Topic" : "Subject";
    this.edit(existing ? "Edit " + type : "Add " + type, (f, modal) => {
      const name = field(f, type + " name", existing?.title ?? "");
      name.required = true;
      name.maxLength = 100;
      let cycle = null;
      if (!branch) {
        cycle = field(f, "Current revision cycle", String(existing ? M.currentRevision(existing) : 1), "number");
        cycle.min = 1;
        cycle.max = 9999;
        cycle.step = 1;
        cycle.required = true;
        el(f, "p", "Cycle 1 is your first revision. Changing this number keeps your previous revision records.", "spl-muted");
      } else el(f, "p", "This subject shows the range of current cycles across its topics. Edit or complete each topic individually.", "spl-muted");
      if (existing) {
        const history = el(f, "details", void 0, "spl-optional");
        el(history, "summary", "Revision history");
        const completed = [...(existing.reviews ?? []).map((r) => ({ done: r.done, label: "Review" })), ...existing.rounds.filter((r) => r.done).map((r) => ({ done: r.done, label: "Scheduled review" }))].sort((a, b) => b.done.localeCompare(a.done));
        if (!completed.length) el(history, "p", "No dated completions recorded.", "spl-muted");
        for (const record of completed) el(history, "p", record.done + " \xB7 " + record.label, "spl-muted");
        btn(f, "Delete " + type.toLowerCase() + "\u2026", () => {
          modal.close();
          this.confirmDelete(existing);
        });
      }
      return () => {
        const title = M.str(name.value), value = cycle ? Number(cycle.value) : null;
        if (!title || cycle && (!Number.isInteger(value) || value < 1 || value > 9999)) return false;
        return this.change((p) => {
          let n = existing ? p.nodes.find((x) => x.id === existing.id) : null;
          if (existing && !n) return;
          if (!n) {
            n = { id: M.id(), parent, title, status: M.statuses[0], rounds: [], reviews: [], revisionOffset: 0 };
            p.nodes.push(n);
          }
          n.title = title;
          if (cycle && value !== M.currentRevision(n)) M.setRevision(n, value);
        });
      };
    });
  }
  customize() {
    const current = this.plan.prefs;
    this.edit("Customize layout", (f) => {
      el(f, "p", "Drag panels into order, or use the arrows. Choose a width for wider panes; on mobile panels stack.", "spl-muted");
      const order = [...current.order], hidden = new Set(current.hidden), widths = { ...current.widths };
      const holder = el(f, "div", void 0, "spl-order");
      let dragging = null;
      const drawOrder = (focusPanel, action) => {
        holder.replaceChildren();
        order.forEach((sec, i) => {
          const row = el(holder, "div", void 0, "spl-order-row");
          row.dataset.panel = sec;
          row.dataset.hidden = String(hidden.has(sec));
          const title = el(row, "div", void 0, "spl-order-title");
          const handle = el(title, "span", "\u283F", "spl-drag-handle");
          handle.draggable = true;
          handle.title = "Drag " + titles[sec];
          handle.setAttribute("aria-hidden", "true");
          el(title, "strong", titles[sec]);
          handle.addEventListener("dragstart", (e) => {
            dragging = sec;
            e.dataTransfer?.setData("text/plain", sec);
            if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
          });
          handle.addEventListener("dragend", () => {
            dragging = null;
            holder.querySelectorAll(".spl-drop").forEach((x) => x.classList.remove("spl-drop"));
          });
          row.addEventListener("dragover", (e) => {
            if (!dragging || dragging === sec) return;
            e.preventDefault();
            row.classList.add("spl-drop");
          });
          row.addEventListener("dragleave", (e) => {
            if (!row.contains(e.relatedTarget)) row.classList.remove("spl-drop");
          });
          row.addEventListener("drop", (e) => {
            if (!dragging || dragging === sec) return;
            e.preventDefault();
            const from = order.indexOf(dragging), to = order.indexOf(sec);
            const moving = order.splice(from, 1)[0];
            order.splice(to, 0, moving);
            dragging = null;
            drawOrder();
          });
          const size = select(row, titles[sec] + " width", [["4", "\u2153 \xB7 One third"], ["6", "\xBD \xB7 One half"], ["8", "\u2154 \xB7 Two thirds"], ["12", "Full width"]], String(widths[sec]));
          size.addEventListener("change", () => {
            widths[sec] = Number(size.value);
          });
          const actions = el(row, "div", void 0, "spl-order-actions");
          for (const offset of [-1, 1]) {
            const direction = offset === -1 ? "up" : "down";
            const arrow = btn(actions, offset === -1 ? "\u2191" : "\u2193", () => {
              [order[i], order[i + offset]] = [order[i + offset], order[i]];
              drawOrder(sec, direction);
            });
            arrow.setAttribute("aria-label", "Move " + titles[sec] + " " + direction);
            arrow.disabled = i + offset < 0 || i + offset >= order.length;
            if (focusPanel === sec && action === direction) queueMicrotask(() => {
              (arrow.disabled ? actions.querySelector("button:not(:disabled)") : arrow)?.focus();
            });
          }
          const hid = hidden.has(sec), visibility = btn(actions, hid ? "Show" : "Hide", () => {
            hid ? hidden.delete(sec) : hidden.add(sec);
            drawOrder(sec, "visibility");
          });
          visibility.setAttribute("aria-label", (hid ? "Show " : "Hide ") + titles[sec]);
          if (focusPanel === sec && action === "visibility") queueMicrotask(() => visibility.focus());
        });
      };
      drawOrder();
      const settings = el(f, "details", void 0, "spl-optional");
      el(settings, "summary", "Labels, progress chart and revision defaults");
      const rootLabel = field(settings, "Top-level label", current.label);
      rootLabel.required = true;
      rootLabel.maxLength = 24;
      const levels = field(settings, "Nested labels, separated by commas", current.levels.join(", "));
      const intervals = field(settings, "Revision offsets in days, separated by commas", current.revisionDays.join(", "));
      const height = field(settings, "Progress chart height (120\u2013420 px)", String(current.height), "number");
      height.min = 120;
      height.max = 420;
      const percent = toggle(settings, "Show percentages on the chart", current.showPercent);
      const color = select(settings, "Progress accent", M.colors.map((c, i) => [c, ["Blue", "Green", "Amber", "Purple", "Rose"][i]]), current.color);
      return async () => {
        const nextLevels = levels.value.split(",").map((v) => M.str(v, 24)).filter(Boolean);
        const nextDays = intervals.value.split(",").map((v) => Number(v.trim()));
        if (!M.str(rootLabel.value) || !nextLevels.length || nextLevels.length > 8 || !nextDays.length || nextDays.length > 12 || nextDays.some((v) => !Number.isInteger(v) || v < 1 || v > 3650)) {
          settings.open = true;
          new Notice("Enter a top-level label, up to eight nested labels, and 1\u201312 revision offsets from 1 to 3,650 days.");
          return false;
        }
        return this.change((p) => {
          p.prefs = { label: rootLabel.value, levels: nextLevels, revisionDays: nextDays, widths, height: Number(height.value), showPercent: percent.checked, color: color.value, order, hidden: [...hidden] };
        });
      };
    });
  }
  label(depth) {
    return depth === 0 ? this.plan.prefs.label : this.plan.prefs.levels[depth - 1] ?? this.plan.prefs.levels.at(-1);
  }
  breadcrumb(n) {
    const list = [n.title];
    let parent = n.parent;
    while (parent) {
      const a = this.plan.nodes.find((x) => x.id === parent);
      if (!a) break;
      list.unshift(a.title);
      parent = a.parent;
    }
    return list.join(" \u203A ");
  }
  overview(card) {
    const p = this.plan, t = M.tally(p), rev = M.dueRounds(p).filter((r) => !p.cycles.some((c) => c.id === r.cycle && c.archived)), bank = M.bankTotals(p);
    const cards = el(card, "div", void 0, "spl-tiles");
    for (const [label, value] of [["Syllabus", t.results[2] + " / " + t.total + " complete"], ["Revisions", M.cycleStats(rev).overdue + " overdue \xB7 " + M.cycleStats(rev).dueToday + " today"], ["Practice", bank.done + " / " + bank.total + " questions"]]) {
      const tile = el(cards, "div");
      el(tile, "span", label, "spl-muted");
      el(tile, "strong", value);
    }
    const graph = el(card, "div", void 0, "spl-chart");
    graph.style.minHeight = p.prefs.height + "px";
    el(graph, "div", "Progress by " + p.prefs.label.toLowerCase(), "spl-muted");
    if (!M.children(p, "").length) el(graph, "p", "Add a syllabus item to see progress here.", "spl-muted");
    for (const n of M.children(p, "")) {
      const set = M.subtree(p, n.id), by = M.tally(p, p.nodes.filter((x) => set.has(x.id)));
      const row = el(graph, "div", void 0, "spl-chart-row");
      el(row, "span", n.title);
      const bar = el(row, "progress");
      bar.max = 100;
      bar.value = by.percent;
      bar.setAttribute("aria-label", n.title + " completion:" + by.percent + " percent");
      el(row, "span", p.prefs.showPercent ? by.percent + "%" : by.results[2] + "/" + by.total, "spl-chart-score");
    }
  }
  syllabus(card, head) {
    const filters = el(card, "div", void 0, "spl-actions");
    const search = field(filters, "Find a syllabus item", this.query, "search");
    search.dataset.splFocus = "search";
    search.addEventListener("input", () => {
      this.query = search.value;
      this.draw();
    });
    const filter = select(filters, "Status", [["", "All statuses"], ...M.statuses.map((s) => [s, s])], this.status);
    filter.addEventListener("change", () => {
      this.status = filter.value;
      this.draw();
    });
    const accepted = /* @__PURE__ */ new Set();
    const needle = this.query.trim().toLocaleLowerCase();
    if (needle || this.status) for (const n of this.plan.nodes) {
      if (needle && !n.title.toLocaleLowerCase().includes(needle) || this.status && this.status !== n.status) continue;
      let a = n;
      while (a && !accepted.has(a.id)) {
        accepted.add(a.id);
        a = this.plan.nodes.find((x) => x.id === a.parent);
      }
    }
    const list = el(card, "ul", void 0, "spl-branches");
    const draw = (parent, depth, target) => {
      for (const n of M.children(this.plan, parent)) {
        if ((needle || this.status) && !accepted.has(n.id)) continue;
        const item = el(target, "li", void 0, "spl-node");
        const line = el(item, "div", void 0, "spl-node-row");
        const children = M.children(this.plan, n.id);
        if (children.length) {
          const expanded = !!(needle || this.status) || !this.collapsed.has(n.id);
          const b = btn(line, expanded ? "\u25BE" : "\u25B8", () => {
            this.collapsed.has(n.id) ? this.collapsed.delete(n.id) : this.collapsed.add(n.id);
            this.draw();
          });
          b.setAttribute("aria-label", (expanded ? "Collapse " : "Expand ") + n.title);
          b.setAttribute("aria-expanded", String(expanded));
          b.disabled = !!(needle || this.status);
        }
        el(line, "span", n.title, "spl-item-title").title = this.breadcrumb(n);
        el(line, "span", this.label(depth), "spl-type");
        const status = select(line, "Status for " + n.title, M.statuses.map((s) => [s, s]), n.status);
        status.dataset.splFocus = "node-" + n.id;
        status.addEventListener("change", () => this.choose(this.change((p) => {
          const item2 = p.nodes.find((x) => x.id === n.id);
          if (item2) item2.status = status.value;
        })));
        const actions = el(item, "div", void 0, "spl-actions spl-node-actions");
        btn(actions, "Add " + this.label(depth + 1), () => this.nodeEditor(n.id, depth + 1));
        btn(actions, "Edit", () => this.nodeEditor(parent, depth, n));
        btn(actions, n.rounds.some((r) => !r.cycle) ? "Add one-off revision" : "Schedule one-off revisions", () => this.revisionEditor(n));
        if (children.length && (needle || this.status || !this.collapsed.has(n.id))) {
          const nest = el(item, "ul", void 0, "spl-branches");
          draw(n.id, depth + 1, nest);
        }
      }
    };
    draw("", 0, list);
    if (!list.childElementCount) el(card, "p", needle || this.status ? "No matching items." : "No syllabus items yet.", "spl-muted");
  }
  nodeEditor(parent, depth, existing) {
    const name = this.label(depth);
    this.edit(existing ? "Edit " + name : "Add " + name, (f, modal) => {
      const title = field(f, name, existing?.title ?? "");
      title.required = true;
      title.maxLength = 100;
      const s = select(f, "Status", M.statuses.map((x) => [x, x]), existing?.status ?? M.statuses[0]);
      const exclude = existing ? M.subtree(this.plan, existing.id) : /* @__PURE__ */ new Set();
      const move = existing ? select(f, "Parent", [["", "Top level"], ...this.plan.nodes.filter((n) => !exclude.has(n.id)).map((n) => [n.id, this.breadcrumb(n)])], existing.parent) : null;
      if (existing) btn(f, "Delete item\u2026", () => {
        modal.close();
        this.confirmDelete(existing);
      });
      return () => {
        if (!M.str(title.value)) return false;
        if (existing && M.subtree(this.plan, existing.id).has(move.value)) {
          new Notice("A topic cannot move inside itself.");
          return false;
        }
        return this.change((p) => {
          if (existing) {
            const n = p.nodes.find((x) => x.id === existing.id);
            if (n) {
              n.title = M.str(title.value);
              n.status = s.value;
              n.parent = move.value;
            }
          } else p.nodes.push({ id: M.id(), parent, title: M.str(title.value), status: s.value, rounds: [] });
        });
      };
    });
  }
  confirmDelete(node) {
    this.edit("Delete " + node.title + "?", (f) => {
      el(f, "p", "This deletes the item, its nested items, and their revision rounds. Linked question banks stay in the plan, but become unlinked.");
      const okay = toggle(f, "Confirm deletion", false);
      okay.required = true;
      return () => this.change((p) => {
        const set = M.subtree(p, node.id);
        p.nodes = p.nodes.filter((n) => !set.has(n.id));
      });
    });
  }
  revisionEditor(node, round) {
    this.edit(round ? "Edit revision" : node.rounds.some((r) => !r.cycle) ? "Add one-off revision" : "Schedule one-off revisions", (f) => {
      if (!round && !node.rounds.some((r) => !r.cycle)) {
        el(f, "p", "Create revision rounds for " + node.title + " at +" + this.plan.prefs.revisionDays.join(", +") + " days from the starting date.");
        const anchor = field(f, "Starting date", M.day(), "date");
        anchor.required = true;
        return () => {
          if (!M.isDate(anchor.value)) return false;
          return this.change((p) => {
            const n = p.nodes.find((n2) => n2.id === node.id);
            if (n) M.addRounds(n, p.prefs.revisionDays, /* @__PURE__ */ new Date(anchor.value + "T12:00:00"));
          });
        };
      }
      const due = field(f, "Due date", round?.due ?? M.day(), "date");
      due.required = true;
      if (round) {
        const del = toggle(f, "Remove this revision round", false);
        return () => {
          if (!M.isDate(due.value)) return false;
          return this.change((p) => {
            const n = p.nodes.find((n2) => n2.id === node.id);
            if (!n) return;
            if (del.checked) n.rounds = n.rounds.filter((x) => x.id !== round.id);
            else {
              const x = n.rounds.find((x2) => x2.id === round.id);
              if (x) x.due = due.value;
            }
          });
        };
      }
      return () => {
        if (!M.isDate(due.value)) return false;
        return this.change((p) => {
          p.nodes.find((n) => n.id === node.id)?.rounds.push({ id: M.id(), due: due.value, done: "", cycle: "", number: 0 });
        });
      };
    });
  }
  revisions(card, head) {
    btn(head, "New revision cycle", () => this.cycleEditor(), "mod-cta");
    const p = this.plan, today = M.day(), all = M.dueRounds(p), byCycle = new Map(p.cycles.map((c) => [c.id, c]));
    const active = all.filter((r) => !byCycle.get(r.cycle)?.archived);
    const overall = M.cycleStats(active, today);
    const tiles = el(card, "div", void 0, "spl-tiles");
    for (const [label, value] of [["Overdue", overall.overdue], ["Due today", overall.dueToday], ["Next pending", overall.next || "None"], ["Rounds done", overall.complete + " / " + overall.all]]) {
      const tile = el(tiles, "div");
      el(tile, "span", label, "spl-muted");
      el(tile, "strong", String(value));
    }
    if (p.cycles.length) {
      const catalog = el(card, "details", void 0, "spl-cycles");
      catalog.open = true;
      el(catalog, "summary", "Revision cycle progress");
      for (const c of p.cycles) {
        const stat = M.cycleStats(all.filter((r) => r.cycle === c.id), today);
        const row = el(catalog, "div", void 0, "spl-record");
        const info = el(row, "div", void 0, "spl-record-details");
        el(info, "strong", c.name + (c.archived ? " \xB7 Archived" : ""));
        el(info, "span", stat.complete + " / " + stat.all + " rounds \xB7 " + stat.completeTopics + " / " + stat.topics + " topics fully revised \xB7 " + stat.overdue + " overdue", "spl-muted");
        el(info, "span", "Started " + c.start + " \xB7 offsets " + c.offsets.map((v) => "+" + v + "d").join(", ") + (stat.next ? " \xB7 Next " + stat.next : ""), "spl-muted");
        if (stat.all) {
          const bar = el(info, "progress");
          bar.max = stat.all;
          bar.value = stat.complete;
          bar.setAttribute("aria-label", c.name + " completed rounds");
        }
        btn(row, "View rounds", () => {
          this.cycle = c.id;
          this.rev = "all";
          this.draw();
        });
        btn(row, "Edit cycle", () => this.cycleEditor(c));
        btn(row, "Repeat", () => this.cycleEditor(void 0, c));
      }
    } else el(card, "p", "Start a named revision cycle for all topics, one subject, or a chosen topic. You can run several cycles at the same time.", "spl-muted");
    const filters = el(card, "div", void 0, "spl-actions");
    const filter = select(filters, "Rounds", [["pending", "Pending"], ["due", "Due now"], ["overdue", "Overdue"], ["upcoming", "Upcoming"], ["done", "Completion history"], ["all", "All"]], this.rev);
    filter.addEventListener("change", () => {
      this.rev = filter.value;
      this.draw();
    });
    const cycles = [["active", "Active cycles and one-offs"], ["all", "All cycles and one-offs"], ["one", "One-offs"], ...p.cycles.map((c) => [c.id, c.name + (c.archived ? " (archived)" : "")])];
    if (!cycles.some(([key]) => key === this.cycle)) this.cycle = "active";
    const chosen = select(filters, "Cycle", cycles, this.cycle);
    chosen.addEventListener("change", () => {
      this.cycle = chosen.value;
      this.draw();
    });
    const q = all.filter((r) => this.cycle === "all" || (this.cycle === "active" ? !byCycle.get(r.cycle)?.archived : this.cycle === "one" ? !r.cycle : r.cycle === this.cycle));
    const list = q.filter((r) => this.rev === "all" || (this.rev === "done" ? !!r.done : !r.done && (this.rev === "due" ? r.due <= today : this.rev === "overdue" ? r.due < today : this.rev === "upcoming" ? r.due > today : true)));
    if (this.rev === "done") list.sort((a, b) => b.done.localeCompare(a.done));
    if (!list.length) el(card, "p", "No rounds match these filters.", "spl-muted");
    for (const r of list) {
      const row = el(card, "div", void 0, "spl-record");
      const c = byCycle.get(r.cycle);
      const no = r.number || r.node.rounds.filter((x) => x.cycle === r.cycle).findIndex((x) => x.id === r.id) + 1;
      const details = el(row, "div", void 0, "spl-record-details");
      el(details, "strong", r.node.title + " \xB7 Round " + no);
      el(details, "span", [c?.name ?? "One-off", this.breadcrumb(r.node), r.done ? "Completed " + r.done + " (due " + r.due + ")" : (r.due < today ? "Overdue \xB7 " : r.due === today ? "Due today \xB7 " : "Due ") + r.due].join(" \xB7 "), !r.done && r.due < today ? "spl-overdue" : "spl-muted");
      btn(row, r.done ? "Undo" : "Done", () => this.choose(this.change((p2) => {
        const found = p2.nodes.find((n) => n.id === r.node.id)?.rounds.find((q2) => q2.id === r.id);
        if (found) found.done = found.done ? "" : M.day();
      })));
      btn(row, "Edit", () => this.revisionEditor(r.node, r));
    }
  }
  cycleEditor(old, template) {
    const sample = old ?? template;
    this.edit(old ? "Edit revision cycle" : template ? "Repeat revision cycle" : "New revision cycle", (f) => {
      const name = field(f, "Cycle name", old?.name ?? (template ? template.name + " (repeat)" : ""));
      name.required = true;
      name.maxLength = 100;
      if (old) {
        const archived = toggle(f, "Archive cycle (keep its completion history)", old.archived);
        el(f, "p", "Archiving removes the cycle from the active queue but never deletes its rounds. To move an upcoming round, use its Edit button.", "spl-muted");
        const available = M.children(this.plan, "").filter((x) => M.leavesIn(this.plan, x.id).some((n) => !n.rounds.some((r) => r.cycle === old.id)));
        const subject = select(f, "Attach existing subject", [["", "No change"], ...available.map((x) => [x.id, x.title])], "");
        subject.disabled = !available.length;
        if (available.length) el(f, "p", "Schedules missing topics from this subject using the original cycle start and offsets. Existing rounds do not change. New rounds can already be overdue.", "spl-muted");
        return () => {
          if (!M.str(name.value)) return false;
          return this.change((p) => {
            const c = p.cycles.find((x) => x.id === old.id);
            if (c) {
              c.name = name.value;
              c.archived = archived.checked;
              if (subject.value) M.attachSubject(p, c.id, subject.value);
            }
          });
        };
      }
      const start = field(f, "Cycle start", M.day(), "date");
      start.required = true;
      const offsets = field(f, "Round offsets in days", (sample?.offsets ?? this.plan.prefs.revisionDays).join(", "));
      offsets.required = true;
      el(f, "p", "Example: 0, 7, 30 means on the start date, 7 days later, and 30 days later.", "spl-muted");
      const scope = select(
        f,
        "Build cycle for",
        [["", "All syllabus topics"], ...this.plan.nodes.map((n) => [n.id, this.breadcrumb(n)])],
        this.plan.nodes.some((n) => n.id === sample?.scope) ? sample.scope : ""
      );
      const preview = el(f, "p", void 0, "spl-muted");
      const fill = () => {
        const n = M.leavesIn(this.plan, scope.value).length;
        const count = M.cleanOffsets(offsets.value.trim().split(",").filter((x) => x.trim()).map(Number)).length;
        preview.textContent = n + " topics \xD7 " + count + " rounds = " + n * count + " scheduled reviews.";
      };
      offsets.addEventListener("input", fill);
      scope.addEventListener("change", fill);
      fill();
      return () => {
        const parts = offsets.value.split(",");
        const next = parts.map((x) => Number(x.trim()));
        if (!M.str(name.value) || !M.isDate(start.value) || !next.length || next.length > 12 || parts.some((x) => !x.trim()) || next.some((v) => !Number.isInteger(v) || v < 0 || v > 3650)) {
          new Notice("Enter a cycle name, start date and up to 12 whole-number offsets (0\u20133,650).");
          return false;
        }
        if (!M.leavesIn(this.plan, scope.value).length) {
          new Notice("Add a syllabus topic before creating a revision cycle.");
          return false;
        }
        return this.change((p) => {
          const c = M.createCycle(p, { name: name.value, start: start.value, offsets: next, scope: scope.value });
          if (c) {
            this.cycle = c.id;
            this.rev = "all";
          }
        });
      };
    });
  }
  workbench(root, controls) {
    const p = this.plan;
    const top = el(root, "section", void 0, "spl-workbench");
    top.setAttribute("aria-label", "Current revisions by subject");
    const h = el(top, "div", void 0, "spl-hero");
    const text = el(h, "div");
    el(text, "span", "REVISION WORKSPACE", "spl-kicker");
    el(text, "h2", "What to revise next");
    el(text, "p", "See what is due, what to read, and what to practise for each subject.");
    const all = el(h, "div", void 0, "spl-hero-tally"), rows = M.dueRounds(p).filter((r) => !p.cycles.some((c) => c.id === r.cycle && c.archived));
    const stat = M.cycleStats(rows);
    for (const [value, label] of [[stat.overdue, "Overdue"], [stat.dueToday, "Due today"], [stat.complete, "Rounds done"]]) {
      const box = el(all, "div");
      el(box, "strong", String(value));
      el(box, "small", label);
    }
    const quick = el(top, "div", void 0, "spl-quick spl-actions");
    btn(quick, "+ " + this.label(0), () => this.nodeEditor("", 0), "mod-cta");
    btn(quick, "+ Reading material", () => this.resourceEditor("materials"));
    btn(quick, "+ Question bank", () => this.resourceEditor("banks"));
    const cards = el(top, "div", void 0, "spl-work-grid");
    for (const subject of M.children(p, "")) {
      const data = M.stages(p, subject.id), selection = this.stage.get(this.key + ":" + subject.id) ?? "", selected = data.list.find((v) => v.key === selection) || data.list.find((v) => v.key === data.active);
      const card = el(cards, "article", void 0, "spl-subject");
      el(card, "h3", subject.title);
      const opt = select(card, "Revision stage for " + subject.title, [["", "Follow next pending round"], ...data.list.map((v) => [v.key, v.name])], selection && data.list.some((v) => v.key === selection) ? selection : "");
      opt.disabled = !data.list.length;
      opt.addEventListener("change", () => {
        this.stage.set(this.key + ":" + subject.id, opt.value);
        this.draw();
      });
      const info = el(card, "div", void 0, "spl-stage");
      el(info, "strong", selected?.name ?? "Before first revision");
      if (selected) {
        const done = selected.rows.filter((r) => r.done).length;
        el(info, "span", done + " / " + selected.rows.length + " topic rounds done", "spl-muted");
      } else el(info, "span", "No revision rounds scheduled", "spl-muted");
      const stage = selected?.key ?? "baseline", reading = p.materials.filter((x) => M.matchesSubject(x, subject.id)), questions = p.banks.filter((x) => M.matchesSubject(x, subject.id));
      const check = M.checkKey(subject.id, stage);
      const nextReading = reading.find((x) => !x.checks[check]), nextBank = questions.find((x) => !x.checks[check]);
      const next = nextReading ?? nextBank, step = el(info, "div", void 0, "spl-milestone");
      el(step, "span", nextReading ? "Reading material" : nextBank ? "Question banks" : reading.length || questions.length ? "Done" : "No resources linked", "spl-kicker");
      if (next) el(step, "strong", next.name);
      else if (reading.length || questions.length) el(step, "strong", "Reading and practice complete");
      for (const [key, title] of [["materials", "Reading material"], ["banks", "Question banks"]]) {
        const group = el(card, "div", void 0, "spl-subject-resources");
        el(group, "span", title, "spl-kicker");
        const resources = key === "materials" ? reading : questions;
        if (resources.length) {
          const done = resources.filter((x) => x.checks[check]).length;
          el(group, "small", done === resources.length ? "Done" : done + " / " + resources.length + " done", "spl-muted");
        }
        if (!resources.length) {
          el(group, "small", "Nothing linked yet", "spl-muted");
          continue;
        }
        for (const b of resources) this.checkResource(group, key, b, subject, stage);
      }
    }
    if (!cards.childElementCount) el(cards, "p", "Add a subject to get started. Then link reading material and question banks and set up a revision cycle.", "spl-muted");
    return top;
  }
  checkResource(parent, key, b, subject, stage, label = b.name) {
    const check = M.checkKey(subject.id, stage), checked = !!b.checks[check];
    const row = el(parent, "div", void 0, "spl-resource-check");
    const cb = toggle(row, label, checked);
    cb.setAttribute("aria-label", "Mark " + b.name + " done for " + subject.title + " \xB7 " + (stage === "baseline" ? "before first revision" : "this round"));
    cb.addEventListener("change", () => this.choose(this.change((p) => {
      const found = p[key].find((x) => x.id === b.id);
      if (found && M.matchesSubject(found, subject.id)) {
        if (cb.checked) found.checks[check] = M.day();
        else delete found.checks[check];
      }
    })));
    el(row, "span", checked ? "Done" : "Not done", checked ? "spl-indicator is-done" : "spl-indicator");
  }
  materials(card, head) {
    this.resources(card, head, "materials");
  }
  banks(card, head) {
    this.resources(card, head, "banks");
  }
  resources(card, head, key) {
    const isBank = key === "banks";
    if (this.plan.prefs.hidden.includes("workbench")) btn(head, isBank ? "Add question bank" : "Add reading material", () => this.resourceEditor(key));
    if (!this.plan[key].length) el(card, "p", isBank ? "No question banks yet." : "No reading material yet.", "spl-muted");
    for (const b of this.plan[key]) {
      const row = el(card, "div", void 0, "spl-record"), detail = el(row, "div", void 0, "spl-record-details");
      const all = b.topic === M.ALL_SUBJECTS, subjects = M.children(this.plan, "").filter((s) => M.matchesSubject(b, s.id));
      if (all) {
        el(detail, "span", "All subjects", "spl-kicker");
        el(detail, "strong", b.name);
        const list = el(detail, "details", void 0, "spl-shared-checks");
        el(list, "summary", "Completion by subject");
        list.open = true;
        for (const subject of subjects) this.lowerCheck(list, key, b, subject, subject.title);
        if (!subjects.length) el(list, "small", "Completion appears as subjects are added.", "spl-muted");
      } else if (subjects.length) {
        el(detail, "span", subjects[0].title, "spl-kicker");
        this.lowerCheck(detail, key, b, subjects[0]);
      } else {
        el(detail, "span", "Unlinked", "spl-kicker");
        el(detail, "strong", b.name);
      }
      if (b.total != null) {
        el(detail, "span", isBank ? b.done + " / " + b.total + " done" : b.total + " units", "spl-muted");
        if (isBank) {
          const bar = el(detail, "progress");
          bar.max = b.total;
          bar.value = b.done;
          bar.setAttribute("aria-label", b.name + " question progress");
          const increment = btn(row, "+1", () => this.choose(this.change((p) => {
            const x = p.banks.find((x2) => x2.id === b.id);
            if (x && x.total != null) x.done = Math.min(x.total, x.done + 1);
          })));
          increment.disabled = b.done >= b.total;
        }
      }
      if (b.notes) el(detail, "span", b.notes, "spl-muted");
      btn(row, "Edit", () => this.resourceEditor(key, b));
    }
  }
  lowerCheck(parent, key, b, subject, label) {
    const data = M.stages(this.plan, subject.id);
    const pick = data.list.find((v) => v.key === this.stage.get(this.key + ":" + subject.id)) ?? data.list.find((v) => v.key === data.active);
    this.checkResource(parent, key, b, subject, pick?.key ?? "baseline", label);
  }
  resourceEditor(key, old) {
    const bank = key === "banks", label = bank ? "question bank" : "reading material";
    this.edit((old ? "Edit " : "Add ") + label, (f) => {
      const n = field(f, bank ? "Question-bank name" : "Reading material name", old?.name ?? "");
      n.required = true;
      n.maxLength = 100;
      const subjects = M.children(this.plan, "");
      const topic = select(f, "Linked subject", [["", "Select a subject"], [M.ALL_SUBJECTS, "All subjects"], ...subjects.map((s) => [s.id, s.title])], old?.topic ?? "");
      topic.required = true;
      el(f, "p", "All subjects includes subjects you add later. Completion is separate for each subject and round.", "spl-muted");
      const opt = el(f, "details", void 0, "spl-optional");
      el(opt, "summary", "Optional");
      opt.open = old?.total != null;
      const total = field(opt, bank ? "Total questions" : "Total units", String(old?.total ?? ""), "number");
      total.min = 1;
      total.max = 1e5;
      const done = bank ? field(opt, "Completed questions", String(old?.done ?? 0), "number") : null;
      if (done) {
        done.min = 0;
        done.max = Number(total.value) || 0;
        total.addEventListener("input", () => {
          done.max = Number(total.value) || 0;
          opt.open = true;
          if (!total.value) done.value = "0";
        });
      }
      const notes = field(opt, "Notes", old?.notes ?? "", "textarea");
      notes.maxLength = 500;
      const del = old ? toggle(f, "Remove this " + label, false) : null;
      if (del) del.addEventListener("change", () => {
        topic.required = !del.checked;
      });
      return () => {
        if (!M.str(n.value) || !del?.checked && topic.value !== M.ALL_SUBJECTS && !subjects.some((s) => s.id === topic.value)) return false;
        return this.change((p) => {
          if (del?.checked) {
            p[key] = p[key].filter((b) => b.id !== old.id);
            return;
          }
          const value = { id: old?.id ?? M.id(), name: n.value, total: total.value ? Number(total.value) : null, done: Number(done?.value ?? 0), topic: topic.value, notes: notes.value, checks: p[key].find((x) => x.id === old?.id)?.checks ?? {} };
          if (old) p[key] = p[key].map((x) => x.id === old.id ? value : x);
          else p[key].push(value);
        });
      };
    });
  }
};
