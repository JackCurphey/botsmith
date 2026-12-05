// Which mood the bot replies in. The moods come from the bot profile
// (profiles/<name>/profile.json); one is picked per reply and committed to fully.
//
// Why moods are picked here rather than all described in personality.md: a prompt that
// describes four personalities at once does not produce four personalities, it
// produces the average of them, which is the flat register this exists to fix.
// Picking one here means the model never sees the other three and has nothing
// to hedge against. It also makes the weights tunable from .env without a
// deploy, keeps selection deterministic under test, and lets the decision log
// record which mood answered so "<wake word> explain" can say.

// The profile's shared rules are appended to every mood: they are the seam for
// restrictions that must reach all of them at once.
export function moodInstruction(moods, id) {
  const mode = moods.modes[id];
  if (mode === undefined) throw new Error(`Unknown mood mode: ${id}`);
  return `${mode.instruction}\n\n${moods.sharedRules}`;
}

// Returns a mode id, or null when nothing is weighted above zero — a caller
// that gets null adds no fragment at all, leaving the reply as it was before
// modes existed. Unknown keys in `weights` are ignored rather than trusted, so
// a stale .env cannot silently shift every band. `ids` is the profile's mood
// order, which is load-bearing: the walk lays out the weight bands in that
// order, so a given random value always lands on the same mood.
export function pickMode({ weights, ids, random = Math.random }) {
  const total = ids.reduce((sum, id) => sum + Math.max(0, weights[id] ?? 0), 0);
  if (total <= 0) return null;

  let r = random() * total;
  for (const id of ids) {
    r -= Math.max(0, weights[id] ?? 0);
    if (r < 0) return id;
  }
  // Floating-point drift only: random() < 1, so the walk above all but always
  // returns. The last weighted mode is the correct home for the remainder.
  return ids.findLast((id) => (weights[id] ?? 0) > 0);
}
