// story.js — deterministic Project Story generation.
//
// No AI, no network, no randomness: the same entries always produce the
// same Markdown. The app structures the reasoning the team actually
// recorded; a human polishes the draft before publishing it.

import { PHASES } from "./store.js";

function sortEntries(entries) {
  return [...entries].sort((a, b) => {
    const ka = a.occurredAt || a.createdAt || "";
    const kb = b.occurredAt || b.createdAt || "";
    if (ka < kb) return -1;
    if (ka > kb) return 1;
    return String(a.id).localeCompare(String(b.id));
  });
}

function fmtDate(iso) {
  if (!iso) return "";
  // Keep the recorded local date (first 10 chars of the ISO string) so the
  // story never shifts a day across timezones.
  return String(iso).slice(0, 10);
}

function outcomeLabel(outcome) {
  if (outcome === "adopted") return "Adopted";
  if (outcome === "rejected") return "Rejected";
  if (outcome === "deferred") return "Deferred";
  return outcome || "";
}

function entryBlock(entry, byId) {
  const lines = [];
  const date = fmtDate(entry.occurredAt);
  const related = entry.relatedId ? byId.get(entry.relatedId) : null;
  const relatedNote = related
    ? `\n\n(Related: ${related.type} — "${related.title}", ${fmtDate(related.occurredAt)})`
    : "";

  if (entry.type === "intent") {
    lines.push(`### Intent: ${entry.title}`);
    lines.push("");
    lines.push(entry.body || "");
    if (date) lines.push(`\n_Recorded ${date}._`);
  } else if (entry.type === "proposal") {
    lines.push(`### Proposal: ${entry.title}`);
    lines.push("");
    if (entry.source) lines.push(`**Proposed by:** ${entry.source}`);
    lines.push("");
    lines.push(entry.body || "");
    if (date) lines.push(`\n_Recorded ${date}._`);
  } else if (entry.type === "decision") {
    const d = entry.decision || {};
    lines.push(`### Decision: ${entry.title} — ${outcomeLabel(d.outcome)}`);
    lines.push("");
    if (d.reason) lines.push(`**Why:** ${d.reason}`);
    if (entry.body) {
      lines.push("");
      lines.push(entry.body);
    }
    const meta = [];
    if (d.decidedBy) meta.push(`Decided by: ${d.decidedBy}`);
    if (date) meta.push(`Decided ${date}`);
    if (meta.length) lines.push(`\n_${meta.join(" · ")}_`);
  } else if (entry.type === "evidence") {
    const ev = entry.evidence || {};
    lines.push(`### Evidence: ${entry.title}`);
    lines.push("");
    lines.push(entry.body || "");
    const meta = [];
    if (ev.kind) meta.push(`Kind: ${ev.kind}`);
    if (ev.measuredAt) meta.push(`Measured ${fmtDate(ev.measuredAt)}`);
    if (meta.length) lines.push(`\n_${meta.join(" · ")}_`);
  }
  return lines.join("\n") + relatedNote;
}

export function generateStory(project, entries) {
  const sorted = sortEntries(entries);
  const byId = new Map(sorted.map((e) => [e.id, e]));

  const decisions = sorted.filter((e) => e.type === "decision");
  const count = (o) => decisions.filter((e) => e.decision && e.decision.outcome === o).length;

  const out = [];
  out.push(`# Project Story: ${project.name}`);
  out.push("");
  if (project.purpose) out.push(`> ${project.purpose}`);
  out.push("");
  if (project.category) out.push(`Category: ${project.category}`);
  out.push("");
  out.push(
    `_${sorted.length} entries recorded · ${decisions.length} decisions ` +
    `(${count("adopted")} adopted / ${count("rejected")} rejected / ${count("deferred")} deferred)._`
  );
  out.push("");
  out.push("> AI doesn't rewrite your history. It structures the reasoning you actually recorded.");
  out.push("");

  for (const phase of PHASES) {
    const inPhase = sorted.filter((e) => e.phase === phase);
    if (!inPhase.length) continue;
    out.push(`## ${phase}`);
    out.push("");
    for (const entry of inPhase) {
      out.push(entryBlock(entry, byId));
      out.push("");
    }
  }

  if (!sorted.length) {
    out.push("_No entries yet. Load the sample data or record your first intent._");
    out.push("");
  }

  return out.join("\n").trimEnd() + "\n";
}
