// Stop hook: a reply that hands off to a new Sonnet or Haiku session must come
// with the one-click card (start_session), not only the text block. The rule in
// CLAUDE.md "Phase handoff" alone was skipped by 4 sessions in a row on
// 2026-12-09. It blocks once, then lets the reply through.
// Opus handoffs pass: a Sonnet session cannot start an Opus session.
import fs from "node:fs";

// The block's heading on its own line, then its Model line.
const HANDOFF = /^[ \t]*NEXT SESSION[ \t]*[—–-].*\r?\n(?:.*\r?\n){0,2}?[ \t]*Model:[ \t]*(?:Sonnet|Haiku)/m;

function transcriptEvents(path) {
  const events = [];
  for (const line of fs.readFileSync(path, "utf8").split("\n")) {
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      continue;
    }
    if (d.type !== "assistant" || d.isSidechain || !Array.isArray(d.message?.content)) continue;
    for (const part of d.message.content) {
      if (part.type === "text") events.push({ text: part.text.trim() });
      if (part.type === "tool_use" && part.name?.endsWith("start_session")) events.push({ card: true });
    }
  }
  return events;
}

try {
  const input = JSON.parse(fs.readFileSync(0, "utf8"));
  if (!input.stop_hook_active) {
    const events = transcriptEvents(input.transcript_path);
    const reply = (input.last_assistant_message ?? events.findLast((e) => e.text)?.text ?? "").trim();
    if (HANDOFF.test(reply)) {
      // Walk back to the previous handoff: a card made before it was for that one.
      let carded = false;
      for (const e of events.toReversed()) {
        if (e.card) carded = true;
        if (carded || (e.text && HANDOFF.test(e.text) && !reply.includes(e.text))) break;
      }
      if (!carded) {
        console.log(JSON.stringify({
          decision: "block",
          reason:
            "You printed a NEXT SESSION block but made no one-click card. Load mcp__ccd_session__start_session with ToolSearch if needed, " +
            'then call it with initiation "own_initiative", the model and effort from the block, and a brief that says to finish with both the card and the block. ' +
            "If you cannot (the tool is not available, or a card for this handoff already exists), say so in one line. CLAUDE.md: Phase handoff.",
        }));
      }
    }
  }
} catch {
  // never break a reply because of this check
}
