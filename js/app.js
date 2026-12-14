// app.js — Dev Ledger UI: hash routing, timeline, record form, story view.
// All user-supplied text is rendered through escapeHtml (no raw HTML
// injection); the app itself never renders Markdown to HTML.

import {
  TYPES, PHASES, OUTCOMES, EVIDENCE_KINDS,
  loadEntries, addEntry, replaceAllEntries, clearEntries,
  loadMeta, saveMeta, validateEntry, exportJSONText, parseImport,
  newId, nowISO, toISOWithOffset, storageIsPersistent,
} from "./store.js";
import { SAMPLE_ENTRIES, SAMPLE_PROJECT } from "./sample-data.js";
import { generateStory } from "./story.js";

const appEl = document.getElementById("app");
const toastEl = document.getElementById("toast");

/* ---------------- utilities ---------------- */

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

let toastTimer = null;
function toast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
}

function fmtDateTime(iso) {
  if (!iso) return "";
  const s = String(iso);
  return s.slice(0, 10) + " " + s.slice(11, 16);
}

function sortEntries(entries) {
  return [...entries].sort((a, b) => {
    const ka = a.occurredAt || a.createdAt || "";
    const kb = b.occurredAt || b.createdAt || "";
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return String(a.id).localeCompare(String(b.id));
  });
}

function toLocalInputValue(date) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------------- header ---------------- */

function renderHeader() {
  const meta = loadMeta();
  document.getElementById("project-name").textContent = meta.project.name;
  document.getElementById("project-purpose").textContent = meta.project.purpose || "";
  document.getElementById("sample-badge").hidden = !meta.sampleLoaded;
}

function setActiveNav(route) {
  document.querySelectorAll("[data-nav]").forEach((a) => {
    a.classList.toggle("active", a.dataset.nav === route);
  });
}

/* ---------------- timeline view ---------------- */

const filterState = { type: "all", phase: "all" };

function entryCard(entry, byId) {
  const parts = [];
  const chips = [`<span class="chip chip-${entry.type}">${escapeHtml(entry.type)}</span>`];
  if (entry.phase) chips.push(`<span class="chip chip-phase">${escapeHtml(entry.phase)}</span>`);
  if (entry.type === "decision" && entry.decision && entry.decision.outcome) {
    chips.push(`<span class="chip chip-${escapeHtml(entry.decision.outcome)}">${escapeHtml(entry.decision.outcome)}</span>`);
  }
  parts.push(
    `<div class="entry-head">${chips.join("")}` +
    `<time datetime="${escapeHtml(entry.occurredAt || "")}">${escapeHtml(fmtDateTime(entry.occurredAt))}</time></div>`
  );
  parts.push(`<h3>${escapeHtml(entry.title)}</h3>`);
  if (entry.body) parts.push(`<p class="body">${escapeHtml(entry.body)}</p>`);

  if (entry.type === "decision" && entry.decision && entry.decision.reason) {
    parts.push(`<div class="reason"><strong>Why:</strong> ${escapeHtml(entry.decision.reason)}</div>`);
  }

  const meta = [];
  if (entry.type === "proposal" && entry.source) meta.push(`<span>Proposed by: ${escapeHtml(entry.source)}</span>`);
  if (entry.type === "decision" && entry.decision && entry.decision.decidedBy) {
    meta.push(`<span>Decided by: ${escapeHtml(entry.decision.decidedBy)}</span>`);
  }
  if (entry.type === "evidence" && entry.evidence) {
    const ev = entry.evidence;
    const bits = [];
    if (ev.kind) bits.push(escapeHtml(ev.kind));
    if (ev.measuredAt) bits.push("measured " + escapeHtml(fmtDateTime(ev.measuredAt)));
    if (bits.length) meta.push(`<span>Evidence: ${bits.join(" · ")}</span>`);
  }
  if (entry.relatedId && byId.has(entry.relatedId)) {
    const rel = byId.get(entry.relatedId);
    meta.push(`<span>Related: ${escapeHtml(rel.type)} — ${escapeHtml(rel.title)}</span>`);
  }
  if (entry.supersedes && byId.has(entry.supersedes)) {
    const old = byId.get(entry.supersedes);
    meta.push(`<span>Supersedes: ${escapeHtml(old.title)}</span>`);
  }
  if (Array.isArray(entry.tags) && entry.tags.length) {
    meta.push(`<span>${entry.tags.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}</span>`);
  }
  if (meta.length) parts.push(`<div class="meta">${meta.join("")}</div>`);

  return `<article class="entry entry-${escapeHtml(entry.type)}">${parts.join("")}</article>`;
}

function renderTimeline() {
  setActiveNav("timeline");
  const entries = sortEntries(loadEntries());
  const byId = new Map(entries.map((e) => [e.id, e]));

  const decisions = entries.filter((e) => e.type === "decision");
  const nOutcome = (o) => decisions.filter((e) => e.decision && e.decision.outcome === o).length;

  const filtered = entries.filter((e) =>
    (filterState.type === "all" || e.type === filterState.type) &&
    (filterState.phase === "all" || e.phase === filterState.phase)
  );

  const typeOptions = ["all", ...TYPES].map((t) =>
    `<option value="${t}" ${filterState.type === t ? "selected" : ""}>${t === "all" ? "All types" : t}</option>`).join("");
  const phaseOptions = ["all", ...PHASES].map((p) =>
    `<option value="${p}" ${filterState.phase === p ? "selected" : ""}>${p === "all" ? "All phases" : p}</option>`).join("");

  let html = `<h1 class="page-title">Timeline</h1>`;
  html += `<p class="lede">Every intent, proposal, decision — with its reason — and the evidence behind it, in the order it happened.</p>`;
  html += `<div class="stats">
    <span><strong>${entries.length}</strong> entries</span>
    <span><strong>${nOutcome("adopted")}</strong> adopted</span>
    <span><strong>${nOutcome("rejected")}</strong> rejected</span>
    <span><strong>${nOutcome("deferred")}</strong> deferred</span>
  </div>`;
  html += `<div class="filters">
    <label>Type <select id="filter-type">${typeOptions}</select></label>
    <label>Phase <select id="filter-phase">${phaseOptions}</select></label>
    <span class="spacer"></span>
    <a class="btn btn-primary" href="#/record" style="text-decoration:none">+ Record an entry</a>
  </div>`;

  if (!entries.length) {
    html += `<div class="empty">
      <p>No entries yet.</p>
      <p>Load the sample data to see this project's own build log, or record your first intent.</p>
      <button class="btn btn-primary" id="empty-load-sample" type="button">Load sample data</button>
    </div>`;
  } else if (!filtered.length) {
    html += `<div class="empty"><p>No entries match the current filters.</p></div>`;
  } else {
    html += filtered.map((e) => entryCard(e, byId)).join("");
  }

  appEl.innerHTML = html;

  document.getElementById("filter-type").addEventListener("change", (ev) => {
    filterState.type = ev.target.value; renderTimeline();
  });
  document.getElementById("filter-phase").addEventListener("change", (ev) => {
    filterState.phase = ev.target.value; renderTimeline();
  });
  const emptyBtn = document.getElementById("empty-load-sample");
  if (emptyBtn) emptyBtn.addEventListener("click", loadSample);
}

/* ---------------- record view ---------------- */

let recordType = "intent";

function renderRecord() {
  setActiveNav("record");
  const entries = sortEntries(loadEntries());
  const relatedOptions = [`<option value="">— none —</option>`]
    .concat(entries.map((e) =>
      `<option value="${escapeHtml(e.id)}">${escapeHtml(e.type)} · ${escapeHtml(e.title)}</option>`))
    .join("");
  const decisionOptions = entries
    .filter((e) => e.type === "decision")
    .map((e) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.title)}</option>`)
    .join("");

  const typeButtons = TYPES.map((t) =>
    `<button type="button" data-type="${t}" class="${recordType === t ? "selected" : ""}">${t}</button>`).join("");

  appEl.innerHTML = `
  <h1 class="page-title">Record an entry</h1>
  <p class="lede">Short is fine. A decision with no reason cannot be saved — that rule is the product.</p>
  <div class="card">
    <form id="record-form" novalidate>
      <div class="type-picker" role="group" aria-label="Entry type">${typeButtons}</div>
      <div class="error" id="form-error"></div>

      <div class="field">
        <label for="f-title">Title <span class="req">*</span></label>
        <input type="text" id="f-title" maxlength="140" placeholder="One line that says what this is">
      </div>
      <div class="field">
        <label for="f-body">Body <span class="req">*</span></label>
        <textarea id="f-body" placeholder="What happened, what was proposed, or what was measured — a few lines is enough."></textarea>
      </div>

      <div id="sec-proposal" hidden>
        <div class="field">
          <label for="f-source">Source <span class="req">*</span></label>
          <input type="text" id="f-source" list="source-list" placeholder="Advisor (Gemini)">
          <datalist id="source-list">
            <option value="Advisor (Gemini)"></option>
            <option value="Advisor (Copilot)"></option>
            <option value="Advisor (Claude)"></option>
            <option value="Advisor (NotebookLM)"></option>
            <option value="Human (miyu)"></option>
            <option value="Agent (arc)"></option>
          </datalist>
          <p class="hint">Who proposed it — a label, not a quote.</p>
        </div>
      </div>

      <div id="sec-decision" hidden>
        <div class="grid2">
          <div class="field">
            <label for="f-outcome">Outcome <span class="req">*</span></label>
            <select id="f-outcome">
              <option value="">— choose —</option>
              ${OUTCOMES.map((o) => `<option value="${o}">${o}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="f-decidedby">Decided by <span class="req">*</span></label>
            <input type="text" id="f-decidedby" list="decider-list" placeholder="Human (miyu)">
            <datalist id="decider-list">
              <option value="Human (miyu)"></option>
              <option value="Agent (arc)"></option>
              <option value="Joint (miyu + arc)"></option>
            </datalist>
          </div>
        </div>
        <div class="field">
          <label for="f-reason">Reason (one line) <span class="req" id="reason-req">*</span></label>
          <input type="text" id="f-reason" placeholder="Why this call? Required for adopted / rejected.">
          <p class="hint">Adopted and rejected decisions cannot be saved without this.</p>
        </div>
        <div class="field">
          <label for="f-supersedes">Supersedes an earlier decision</label>
          <select id="f-supersedes"><option value="">— none —</option>${decisionOptions}</select>
        </div>
      </div>

      <div id="sec-evidence" hidden>
        <div class="grid2">
          <div class="field">
            <label for="f-evkind">Evidence kind <span class="req">*</span></label>
            <select id="f-evkind">
              ${EVIDENCE_KINDS.map((k) => `<option value="${k}">${k}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="f-measured">Measured at</label>
            <input type="datetime-local" id="f-measured">
          </div>
        </div>
        <p class="hint">For screenshots, store a reference in the body — the file itself is not kept here.</p>
      </div>

      <div class="grid2">
        <div class="field">
          <label for="f-phase">Phase <span class="req">*</span></label>
          <select id="f-phase">${PHASES.map((p) => `<option value="${p}">${p}</option>`).join("")}</select>
        </div>
        <div class="field">
          <label for="f-occurred">Occurred at</label>
          <input type="datetime-local" id="f-occurred" value="${toLocalInputValue(new Date())}">
        </div>
      </div>
      <div class="grid2">
        <div class="field">
          <label for="f-related">Related entry</label>
          <select id="f-related">${relatedOptions}</select>
        </div>
        <div class="field">
          <label for="f-tags">Tags</label>
          <input type="text" id="f-tags" placeholder="comma, separated">
        </div>
      </div>

      <button type="submit" class="btn btn-primary">Save entry</button>
      ${storageIsPersistent() ? "" : `<p class="hint">Note: browser storage is unavailable, so entries are kept for this session only. Export JSON to keep them.</p>`}
    </form>
  </div>`;

  const form = document.getElementById("record-form");
  const sections = {
    proposal: document.getElementById("sec-proposal"),
    decision: document.getElementById("sec-decision"),
    evidence: document.getElementById("sec-evidence"),
  };
  function syncSections() {
    for (const [type, el] of Object.entries(sections)) el.hidden = type !== recordType;
    document.querySelectorAll(".type-picker button").forEach((b) =>
      b.classList.toggle("selected", b.dataset.type === recordType));
  }
  document.querySelectorAll(".type-picker button").forEach((b) =>
    b.addEventListener("click", () => { recordType = b.dataset.type; syncSections(); }));
  syncSections();

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const val = (id) => document.getElementById(id).value.trim();
    const occurredRaw = document.getElementById("f-occurred").value;
    const entry = {
      id: newId(),
      type: recordType,
      title: val("f-title"),
      body: val("f-body"),
      phase: document.getElementById("f-phase").value,
      tags: val("f-tags") ? val("f-tags").split(",").map((t) => t.trim()).filter(Boolean) : [],
      occurredAt: occurredRaw ? toISOWithOffset(new Date(occurredRaw)) : nowISO(),
      createdAt: nowISO(),
    };
    const related = document.getElementById("f-related").value;
    if (related) entry.relatedId = related;

    if (recordType === "proposal") entry.source = val("f-source");
    if (recordType === "decision") {
      entry.decision = {
        outcome: document.getElementById("f-outcome").value,
        reason: val("f-reason"),
        decidedBy: val("f-decidedby"),
      };
      const sup = document.getElementById("f-supersedes").value;
      if (sup) entry.supersedes = sup;
    }
    if (recordType === "evidence") {
      const measuredRaw = document.getElementById("f-measured").value;
      entry.evidence = {
        kind: document.getElementById("f-evkind").value,
        measuredAt: measuredRaw ? toISOWithOffset(new Date(measuredRaw)) : entry.occurredAt,
      };
    }

    const problems = validateEntry(entry);
    const errorEl = document.getElementById("form-error");
    const reasonEl = document.getElementById("f-reason");
    reasonEl.classList.remove("invalid");
    if (problems.length) {
      errorEl.textContent = problems.join(" ");
      errorEl.classList.add("show");
      if (problems.some((p) => p.includes("reason"))) {
        reasonEl.classList.add("invalid");
        reasonEl.focus();
      }
      return;
    }
    errorEl.classList.remove("show");
    addEntry(entry);
    toast("Entry saved.");
    window.location.hash = "#/";
  });
}

/* ---------------- story view ---------------- */

function renderStory() {
  setActiveNav("story");
  const meta = loadMeta();
  const md = generateStory(meta.project, sortEntries(loadEntries()));
  appEl.innerHTML = `
  <h1 class="page-title">Project Story</h1>
  <p class="lede">Generated deterministically from your entries — same records, same story, every time.
  Edit the draft inline, then copy it. Your edits here are not saved back to the entries.</p>
  <div class="story-actions">
    <button class="btn btn-primary" id="btn-copy-story" type="button">Copy Markdown</button>
    <button class="btn" id="btn-regen-story" type="button">Regenerate from entries</button>
  </div>
  <textarea id="story-text" spellcheck="false">${escapeHtml(md)}</textarea>`;

  document.getElementById("btn-regen-story").addEventListener("click", renderStory);
  document.getElementById("btn-copy-story").addEventListener("click", async () => {
    const text = document.getElementById("story-text").value;
    try {
      await navigator.clipboard.writeText(text);
      toast("Story copied to clipboard.");
    } catch {
      const ta = document.getElementById("story-text");
      ta.select();
      document.execCommand("copy");
      toast("Story copied to clipboard.");
    }
  });
}

/* ---------------- sample / export actions ---------------- */

function loadSample() {
  const meta = loadMeta();
  const existing = loadEntries();
  if (existing.length && !meta.sampleLoaded) {
    if (!window.confirm("Loading the sample will replace your current entries. Export JSON first if you need them. Continue?")) return;
  }
  replaceAllEntries(JSON.parse(JSON.stringify(SAMPLE_ENTRIES)));
  saveMeta({ project: { ...SAMPLE_PROJECT }, sampleLoaded: true });
  renderHeader();
  toast("Sample data loaded — this project's own build log.");
  render();
}

function resetSample() {
  const meta = loadMeta();
  if (!meta.sampleLoaded && !loadEntries().length) return;
  if (!window.confirm("Remove all entries? Export JSON first if you need them.")) return;
  clearEntries();
  saveMeta({ project: meta.project, sampleLoaded: false });
  renderHeader();
  toast("Entries cleared.");
  render();
}

function exportJSON() {
  const text = exportJSONText();
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "dev-ledger-export.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Exported dev-ledger-export.json");
}

/* ---------------- import view ---------------- */

function renderImport() {
  setActiveNav("");
  appEl.innerHTML = `
  <h1 class="page-title">Import JSON</h1>
  <p class="lede">Bring back a ledger you exported — or one an AI agent handed you in the same format.
  Importing replaces the entries currently in this browser, and every imported entry must pass the
  same checks as a hand-recorded one, including the reason rule.</p>
  <div class="card">
    <div class="error" id="import-error"></div>
    <div class="field">
      <label for="import-file">Export file (.json)</label>
      <input type="file" id="import-file" accept="application/json,.json">
    </div>
    <div class="field">
      <label for="import-text">…or paste the export JSON</label>
      <textarea id="import-text" spellcheck="false" placeholder='{"schemaVersion": 1, "app": "dev-ledger", …}'></textarea>
    </div>
    <button class="btn btn-primary" id="btn-do-import" type="button">Import</button>
    <p class="hint">Nothing is imported until every entry validates. Your current entries are replaced only after a successful import.</p>
  </div>`;

  const errorEl = document.getElementById("import-error");
  const fileEl = document.getElementById("import-file");
  const textEl = document.getElementById("import-text");

  fileEl.addEventListener("change", async () => {
    const file = fileEl.files && fileEl.files[0];
    if (!file) return;
    try {
      textEl.value = await file.text();
      errorEl.classList.remove("show");
    } catch {
      errorEl.textContent = "That file could not be read.";
      errorEl.classList.add("show");
    }
  });

  document.getElementById("btn-do-import").addEventListener("click", () => {
    const text = textEl.value.trim();
    if (!text) {
      errorEl.textContent = "Choose an export file or paste its JSON first.";
      errorEl.classList.add("show");
      return;
    }
    let parsed;
    try {
      parsed = parseImport(text);
    } catch (err) {
      errorEl.textContent = err.message;
      errorEl.classList.add("show");
      return;
    }
    const existing = loadEntries();
    if (existing.length) {
      if (!window.confirm(`Importing will replace your current ${existing.length} entries. Export JSON first if you need them. Continue?`)) return;
    }
    replaceAllEntries(parsed.entries);
    saveMeta({ project: parsed.project, sampleLoaded: false });
    renderHeader();
    toast(`Imported ${parsed.entries.length} entries.`);
    window.location.hash = "#/";
  });
}

/* ---------------- router ---------------- */

function render() {
  const hash = window.location.hash || "#/";
  if (hash.startsWith("#/record")) renderRecord();
  else if (hash.startsWith("#/story")) renderStory();
  else if (hash.startsWith("#/import")) renderImport();
  else renderTimeline();
  appEl.focus({ preventScroll: true });
}

document.getElementById("btn-load-sample").addEventListener("click", loadSample);
document.getElementById("btn-reset-sample").addEventListener("click", resetSample);
document.getElementById("btn-export").addEventListener("click", exportJSON);
document.getElementById("btn-import").addEventListener("click", () => { window.location.hash = "#/import"; });
window.addEventListener("hashchange", render);

renderHeader();
render();
