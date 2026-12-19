var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// src/model.cjs
var require_model = __commonJS({
  "src/model.cjs"(exports2, module2) {
    var statuses = ["Not started", "In progress", "Done"];
    var sections = ["revisions", "overview", "syllabus", "banks"];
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
    var prefs = () => ({ label: "Subject", levels: ["Chapter", "Topic", "Subtopic", "Learning outcome"], revisionDays: [1, 7, 30], order: [...sections], hidden: [], columns: 2, height: 210, showPercent: true, color: "#2674d4" });
    var fresh = (name = "My study plan") => ({ name, nodes: [], banks: [], cycles: [], prefs: prefs() });
    var id = () => Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, "0")).join("");
    function normalize(raw) {
      const output = { version: 1, active: "", plans: {} };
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
          d.order = [.../* @__PURE__ */ new Set([...Array.isArray(q.order) ? q.order.filter((s) => sections.includes(s)) : [], ...sections])];
          d.hidden = Array.isArray(q.hidden) ? sections.filter((s) => q.hidden.includes(s)) : [];
          d.columns = Number(q.columns) === 1 ? 1 : 2;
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
            const rounds = /* @__PURE__ */ new Set();
            out.nodes.push({
              id: n.id,
              parent: typeof n.parent === "string" && n.parent !== n.id ? n.parent : "",
              title: str(n.title),
              status: statuses.includes(n.status) ? n.status : statuses[0],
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
            const total = clamp(b.total, 1, 1e5, 1);
            return { id: b.id, topic: nodes.has(b.topic) ? b.topic : "", name: str(b.name), total, done: clamp(b.done, 0, total), notes: str(b.notes, 500) };
          });
          output.plans[key] = out;
        }
      }
      if (!Object.keys(output.plans).length) output.plans.default = fresh();
      output.active = typeof raw?.active === "string" && Object.hasOwn(output.plans, raw.active) ? raw.active : Object.keys(output.plans)[0];
      return output;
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
    module2.exports = { statuses, sections, colors, day, afterDays, str, isDate, clamp, prefs, fresh, id, normalize, children, subtree, tally, dueRounds, addRounds, cleanOffsets, leavesIn, createCycle, cycleStats, bankTotals };
  }
});

// src/main.cjs
var { Plugin, MarkdownRenderChild, Modal, Notice } = require("obsidian");
var M = require_model();
var titles = { overview: "Progress", syllabus: "Syllabus", revisions: "Revision cycles", banks: "Question banks" };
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
      const fixed = /^\s*plan:\s*([\w-]{1,80})\s*$/m.exec(source)?.[1];
      ctx.addChild(new Board(root, this, fixed));
    });
    this.addCommand({ id: "insert-dashboard", name: "Insert syllabus dashboard", editorCallback: (ed) => ed.replaceSelection("\n```study-planner-dashboard\n```\n") });
    this.addCommand({ id: "open-dashboard-note", name: "Open Study Dashboard", callback: async () => {
      try {
        let file = this.app.vault.getAbstractFileByPath("Study Dashboard.md");
        if (!file) file = await this.app.vault.create("Study Dashboard.md", "# Study Dashboard\n\n```study-planner-dashboard\n```\n");
        await this.app.workspace.getLeaf(false).openFile(file);
      } catch {
        new Notice("Could not open the dashboard note. Use Insert syllabus dashboard in a Markdown note.");
      }
    } });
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
  constructor(root, plugin, fixed) {
    super(root);
    this.root = root;
    this.plugin = plugin;
    this.fixed = fixed;
    this.collapsed = /* @__PURE__ */ new Set();
    this.query = "";
    this.status = "";
    this.rev = "pending";
    this.cycle = "active";
    this.bank = "all";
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
    return this.plugin.write((data) => {
      if (data.plans[this.key]) fn(data.plans[this.key], data);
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
    const d = this.plugin.data;
    this.key = this.fixed && Object.hasOwn(d.plans, this.fixed) ? this.fixed : d.active;
    const p = d.plans[this.key];
    this.plan = p;
    if (this.fixed && !Object.hasOwn(d.plans, this.fixed)) el(r, "p", "This pinned plan no longer exists. Showing the active plan instead.", "spl-muted");
    r.style.setProperty("--spl-accent", p.prefs.color);
    const top = el(r, "header", void 0, "spl-head");
    const name = el(top, "div");
    el(name, "h2", "Study Dashboard");
    el(name, "p", "Syllabus \xB7 revision \xB7 practice", "spl-muted");
    const controls = el(top, "div", void 0, "spl-actions");
    const choices = Object.entries(d.plans).map(([k, v]) => [k, v.name]);
    const chosen = select(controls, "Study plan", choices, this.key);
    chosen.disabled = !!this.fixed && Object.hasOwn(d.plans, this.fixed);
    chosen.addEventListener("change", () => {
      this.query = "";
      this.status = "";
      this.cycle = "active";
      this.choose(this.plugin.write((x) => {
        x.active = chosen.value;
      }));
    });
    btn(controls, "New plan", () => this.planEditor(false));
    btn(controls, "Rename", () => this.planEditor(true));
    btn(controls, "Customize", () => this.customize());
    const grid = el(r, "div", void 0, "spl-grid");
    grid.dataset.columns = p.prefs.columns;
    for (const sec of p.prefs.order) {
      if (p.prefs.hidden.includes(sec)) continue;
      const card = el(grid, "section", void 0, "spl-card spl-" + sec);
      card.setAttribute("aria-label", titles[sec]);
      const head = el(card, "div", void 0, "spl-card-head");
      el(head, "h3", titles[sec]);
      this[sec](card, head);
    }
    if (grid.childElementCount === 0) el(r, "p", "All panels are hidden. Open Customize to show them.", "spl-muted");
    if (fieldKey) {
      const f = [...r.querySelectorAll("[data-spl-focus]")].find((x) => x.dataset.splFocus === fieldKey);
      if (f) {
        f.focus({ preventScroll: true });
        if (cursor !== null) f.setSelectionRange(cursor, cursor);
      }
    }
  }
  planEditor(rename) {
    this.edit(rename ? "Rename plan" : "New study plan", (form) => {
      const name = field(form, "Plan name", rename ? this.plan.name : "");
      name.required = true;
      name.maxLength = 100;
      return async () => {
        if (!M.str(name.value)) return false;
        await (rename ? this.change((p) => {
          p.name = M.str(name.value);
        }) : this.plugin.write((d) => {
          const k = M.id();
          d.plans[k] = M.fresh(M.str(name.value));
          d.active = k;
        }));
      };
    });
  }
  customize() {
    const current = this.plan.prefs;
    this.edit("Customize dashboard", (f) => {
      const rootLabel = field(f, "Top-level label", current.label);
      rootLabel.required = true;
      rootLabel.maxLength = 24;
      const levels = field(f, "Nested labels, separated by commas", current.levels.join(", "));
      el(f, "p", "Example: Reading, LOS, Concept. These labels change the interface, not your existing topics.", "spl-muted");
      const intervals = field(f, "Revision offsets in days, separated by commas", current.revisionDays.join(", "));
      el(f, "p", "Offsets count from the day you schedule a topic. Existing revision dates do not change.", "spl-muted");
      const cols = select(f, "Desktop columns", [["1", "One"], ["2", "Two"]], String(current.columns));
      const height = field(f, "Progress chart height (120\u2013420 px)", String(current.height), "number");
      height.min = 120;
      height.max = 420;
      const percent = toggle(f, "Show percentages on the chart", current.showPercent);
      const color = select(f, "Progress accent", M.colors.map((c, i) => [c, ["Blue", "Green", "Amber", "Purple", "Rose"][i]]), current.color);
      const order = [...current.order], hidden = new Set(current.hidden);
      const holder = el(f, "div", void 0, "spl-order");
      el(f, "p", "Use the panel arrows to reorder. Uncheck a panel to hide it.", "spl-muted");
      const drawOrder = () => {
        holder.replaceChildren();
        order.forEach((sec, i) => {
          const row = el(holder, "div", void 0, "spl-actions");
          const cb = toggle(row, titles[sec], !hidden.has(sec));
          cb.addEventListener("change", () => cb.checked ? hidden.delete(sec) : hidden.add(sec));
          for (const offset of [-1, 1]) {
            const b = btn(row, offset === -1 ? "\u2191" : "\u2193", () => {
              [order[i], order[i + offset]] = [order[i + offset], order[i]];
              drawOrder();
            });
            b.setAttribute("aria-label", "Move " + titles[sec] + (offset === -1 ? " up" : " down"));
            b.disabled = i + offset < 0 || i + offset >= order.length;
          }
        });
      };
      drawOrder();
      return async () => {
        const nextLevels = levels.value.split(",").map((v) => M.str(v, 24)).filter(Boolean);
        const nextDays = intervals.value.split(",").map((v) => Number(v.trim()));
        if (!M.str(rootLabel.value) || !nextLevels.length || nextLevels.length > 8 || !nextDays.length || nextDays.length > 12 || nextDays.some((v) => !Number.isInteger(v) || v < 1 || v > 3650)) {
          new Notice("Enter a top-level label, up to eight nested labels, and 1\u201312 revision offsets from 1 to 3,650 days.");
          return false;
        }
        return this.change((p) => {
          p.prefs = { label: rootLabel.value, levels: nextLevels, revisionDays: nextDays, columns: Number(cols.value), height: Number(height.value), showPercent: percent.checked, color: color.value, order, hidden: [...hidden] };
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
    btn(head, "Add " + this.label(0), () => this.nodeEditor("", 0));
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
        return () => {
          if (!M.str(name.value)) return false;
          return this.change((p) => {
            const c = p.cycles.find((x) => x.id === old.id);
            if (c) {
              c.name = name.value;
              c.archived = archived.checked;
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
  banks(card, head) {
    btn(head, "Add question bank", () => this.bankEditor());
    const f = select(head, "Practice", [["all", "All banks"], ["open", "In progress"], ["done", "Completed"]], this.bank);
    f.addEventListener("change", () => {
      this.bank = f.value;
      this.draw();
    });
    const list = this.plan.banks.filter((b) => this.bank === "all" || (this.bank === "done" ? b.done === b.total : b.done < b.total));
    if (!list.length) el(card, "p", "No question banks in this view.", "spl-muted");
    for (const b of list) {
      const row = el(card, "div", void 0, "spl-record");
      const detail = el(row, "div", void 0, "spl-record-details");
      const topic = this.plan.nodes.find((n) => n.id === b.topic);
      el(detail, "strong", b.name);
      el(detail, "span", b.done + " / " + b.total + " done" + (topic ? " \xB7 " + this.breadcrumb(topic) : "") + (b.done === b.total ? " \xB7 Completed" : ""), "spl-muted");
      if (b.notes) el(detail, "span", b.notes, "spl-muted");
      const bar = el(detail, "progress");
      bar.max = b.total;
      bar.value = b.done;
      bar.setAttribute("aria-label", b.name + " question progress");
      const increment = btn(row, "+1", () => this.choose(this.change((p) => {
        const x = p.banks.find((x2) => x2.id === b.id);
        if (x) x.done = Math.min(x.total, x.done + 1);
      })));
      increment.disabled = b.done >= b.total;
      btn(row, "Edit", () => this.bankEditor(b));
    }
  }
  bankEditor(old) {
    this.edit(old ? "Edit question bank" : "Add question bank", (f) => {
      const n = field(f, "Question-bank name", old?.name ?? "");
      n.required = true;
      n.maxLength = 100;
      const t = field(f, "Total questions", String(old?.total ?? 1), "number");
      t.min = 1;
      t.max = 1e5;
      t.required = true;
      const d = field(f, "Completed questions", String(old?.done ?? 0), "number");
      d.min = 0;
      d.max = Number(t.value);
      d.required = true;
      t.addEventListener("input", () => {
        d.max = Number(t.value);
      });
      const topic = select(f, "Linked syllabus item", [["", "None"], ...this.plan.nodes.map((n2) => [n2.id, this.breadcrumb(n2)])], old?.topic ?? "");
      const notes = field(f, "Notes", old?.notes ?? "", "textarea");
      notes.maxLength = 500;
      const del = old ? toggle(f, "Remove this question bank", false) : null;
      return () => {
        if (!M.str(n.value)) return false;
        return this.change((p) => {
          if (del?.checked) {
            p.banks = p.banks.filter((b) => b.id !== old.id);
            return;
          }
          const value = { id: old?.id ?? M.id(), name: n.value, total: Number(t.value), done: Number(d.value), topic: topic.value, notes: notes.value };
          if (old) p.banks = p.banks.map((x) => x.id === old.id ? value : x);
          else p.banks.push(value);
        });
      };
    });
  }
};
