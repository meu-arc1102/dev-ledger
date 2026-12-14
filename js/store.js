// store.js — local-first persistence for Dev Ledger.
//
// Entries live in localStorage. If localStorage is unavailable or throws
// (private mode, quota, disabled storage), the store transparently falls
// back to an in-memory map so the app keeps working for the session.
// Design note (from the design review): IndexedDB was considered, but a
// localStorage wrapper with an in-memory fallback keeps the MVP dependency
// free and still honours "keep working when storage fails".

export const SCHEMA_VERSION = 1;

const ENTRIES_KEY = "devledger.entries.v1";
const META_KEY = "devledger.meta.v1";

export const TYPES = ["intent", "proposal", "decision", "evidence"];
export const PHASES = ["Idea", "Design", "Build", "Verify", "Submit"];
export const OUTCOMES = ["adopted", "rejected", "deferred"];
export const EVIDENCE_KINDS = ["metric", "link", "screenshot", "log"];

export const DEFAULT_PROJECT = {
  name: "Dev Ledger — building the AI & Human Build Journal",
  purpose: "Dogfooding log: this very hackathon project, recorded with the tool it is building.",
  category: "#workplace-efficiency",
};

/* ---------------- storage backend ---------------- */

function makeMemoryBackend() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    persistent: false,
  };
}

function detectBackend() {
  try {
    const ls = window.localStorage;
    const probe = "__devledger_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return {
      getItem: (k) => ls.getItem(k),
      setItem: (k, v) => ls.setItem(k, v),
      removeItem: (k) => ls.removeItem(k),
      persistent: true,
    };
  } catch {
    return makeMemoryBackend();
  }
}

// In non-browser contexts (tests) there is no window.localStorage.
const backend = typeof window !== "undefined" && window.localStorage
  ? detectBackend()
  : makeMemoryBackend();

export function storageIsPersistent() {
  return backend.persistent;
}

function readJSON(key, fallback) {
  try {
    const raw = backend.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    backend.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------------- time helpers ---------------- */

// ISO 8601 with the local UTC offset, e.g. 2026-12-08T13:10:00+09:00
export function toISOWithOffset(date) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  const offsetMin = -d.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const offset = `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${offset}`
  );
}

export function nowISO() {
  return toISOWithOffset(new Date());
}

export function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "e-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

/* ---------------- entries ---------------- */

export function loadEntries() {
  const list = readJSON(ENTRIES_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveEntries(entries) {
  return writeJSON(ENTRIES_KEY, entries);
}

export function addEntry(entry) {
  const entries = loadEntries();
  entries.push(entry);
  saveEntries(entries);
  return entry;
}

export function replaceAllEntries(entries) {
  saveEntries(entries);
}

export function clearEntries() {
  try { backend.removeItem(ENTRIES_KEY); } catch { /* ignore */ }
}

/* ---------------- meta (project + flags) ---------------- */

export function loadMeta() {
  const meta = readJSON(META_KEY, null);
  if (meta && typeof meta === "object") {
    return {
      project: { ...DEFAULT_PROJECT, ...(meta.project || {}) },
      sampleLoaded: Boolean(meta.sampleLoaded),
    };
  }
  return { project: { ...DEFAULT_PROJECT }, sampleLoaded: false };
}

export function saveMeta(meta) {
  return writeJSON(META_KEY, meta);
}

/* ---------------- validation ---------------- */

// Returns an array of human-readable problems. Empty array = valid.
// Core rule of the product: an adopted or rejected decision cannot be
// saved without a one-line reason.
export function validateEntry(entry) {
  const problems = [];
  if (!entry || typeof entry !== "object") return ["Entry is missing."];
  if (!TYPES.includes(entry.type)) problems.push("Type must be intent, proposal, decision, or evidence.");
  if (!entry.title || !String(entry.title).trim()) problems.push("Title is required.");
  if (!entry.body || !String(entry.body).trim()) problems.push("Body is required.");
  if (!PHASES.includes(entry.phase)) problems.push("Phase must be one of: " + PHASES.join(", ") + ".");

  if (entry.type === "proposal") {
    if (!entry.source || !String(entry.source).trim()) {
      problems.push("A proposal needs its source (who proposed it).");
    }
  }
  if (entry.type === "decision") {
    const d = entry.decision || {};
    if (!OUTCOMES.includes(d.outcome)) {
      problems.push("A decision needs an outcome: adopted, rejected, or deferred.");
    }
    if ((d.outcome === "adopted" || d.outcome === "rejected") &&
        (!d.reason || !String(d.reason).trim())) {
      problems.push("An adopted or rejected decision cannot be saved without a reason.");
    }
    if (!d.decidedBy || !String(d.decidedBy).trim()) {
      problems.push("A decision needs decidedBy (who made the call).");
    }
  }
  if (entry.type === "evidence") {
    const ev = entry.evidence || {};
    if (!EVIDENCE_KINDS.includes(ev.kind)) {
      problems.push("Evidence needs a kind: metric, link, screenshot, or log.");
    }
  }
  return problems;
}

/* ---------------- export ---------------- */

export function buildExport() {
  const meta = loadMeta();
  return {
    schemaVersion: SCHEMA_VERSION,
    app: "dev-ledger",
    exportedAt: nowISO(),
    project: meta.project,
    entries: loadEntries(),
  };
}

export function exportJSONText() {
  return JSON.stringify(buildExport(), null, 2);
}

/* ---------------- import ---------------- */

// Parses the text of a Dev Ledger export file. Returns { project, entries }
// on success; throws an Error with a human-readable message otherwise.
// Every entry must pass the same validation as a hand-recorded one —
// including the reason rule — so imported data cannot smuggle in a
// decision the UI itself would refuse to save.
export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That is not valid JSON.");
  }
  if (!data || typeof data !== "object") {
    throw new Error("That file does not look like a Dev Ledger export.");
  }
  if (data.app !== "dev-ledger") {
    throw new Error("That file does not look like a Dev Ledger export (missing app marker).");
  }
  if (data.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Unsupported schema version: ${data.schemaVersion} (this app uses ${SCHEMA_VERSION}).`);
  }
  if (!Array.isArray(data.entries)) {
    throw new Error("The export has no entries list.");
  }
  const problems = [];
  data.entries.forEach((entry, i) => {
    for (const p of validateEntry(entry)) problems.push(`Entry ${i + 1}: ${p}`);
  });
  if (problems.length) {
    throw new Error("Some entries are not valid — nothing was imported. " + problems.slice(0, 5).join(" "));
  }
  const project = data.project && typeof data.project === "object"
    ? { ...DEFAULT_PROJECT, ...data.project }
    : { ...DEFAULT_PROJECT };
  return { project, entries: data.entries };
}
