// Stop hook: warn the owner when this session's context passes the cap in
// docs/context/model-routing.md (session rule 2). It only reads the transcript;
// it never changes anything. Output is a JSON systemMessage shown in the UI.
import fs from "node:fs";

const SOFT = 200_000; // start a fresh session at the next break
const HARD = 350_000; // stop adding work to this session

function lastContextTokens(path) {
  const size = fs.statSync(path).size;
  const len = Math.min(size, 2 * 1024 * 1024); // the tail is enough
  const buf = Buffer.alloc(len);
  const fd = fs.openSync(path, "r");
  fs.readSync(fd, buf, 0, len, size - len);
  fs.closeSync(fd);
  const lines = buf.toString("utf8").split("\n").reverse();
  for (const line of lines) {
    if (!line.includes('"usage"')) continue;
    try {
      const d = JSON.parse(line);
      const u = d?.message?.usage;
      if (d.type !== "assistant" || d.isSidechain || !u) continue;
      return {
        tokens: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0),
        model: String(d.message.model || ""),
      };
    } catch {
      // a partial first line from the tail cut; skip it
    }
  }
  return null;
}

try {
  const input = JSON.parse(fs.readFileSync(0, "utf8") || "{}");
  const ctx = input.transcript_path && lastContextTokens(input.transcript_path);
  if (ctx && ctx.tokens >= SOFT) {
    const k = Math.round(ctx.tokens / 1000);
    const opus = ctx.model.includes("opus");
    const level = ctx.tokens >= HARD ? "STOP adding work here" : "start a new session at the next break";
    const tip = opus
      ? "If the next phase is running a plan, use Sonnet + medium; keep Opus + high only for writing a plan."
      : "Next session: plan work = Opus + high; running a plan = Sonnet + medium.";
    console.log(JSON.stringify({
      systemMessage: `Context is ${k}k tokens (cap 200k): ${level}. Update docs/status/progress-data.js, then start the next session from its card (or paste the "Next session" block if there is no card). ${tip}`,
    }));
  }
} catch {
  // never block or break a reply because of this check
}
