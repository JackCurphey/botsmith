// "<wake word> stop" / "<wake word> you can talk": telling the bot to be quiet in a channel for a
// while. Only a whole message that is the command counts, and only when it is
// aimed at it (its name at the start or end, an @mention, or a reply to it),
// so the failure mode is "didn't stop", never "stopped by accident".
const STOP_RE = /^(?:stop(?: talking)?|shut up|be quiet|quiet|hush|shh+)$/;
const RESUME_RE = /^(?:you can (?:talk|speak)(?: again)?(?: now)?|(?:talk|speak) again|come back|unmute)$/;

// Punctuation becomes space, so "Pip, shut up!" reads as "pip shut up".
const normalise = (text) => String(text ?? '').toLowerCase().replace(/[!.?,:;]+/g, ' ').replace(/\s+/g, ' ').trim();

export function parseQuietCommand(entry, { keywords, wakeWord, botName = wakeWord }) {
  // "please" can sit either side of its name: "please pip stop", "pip stop please".
  let t = normalise(entry.text).replace(/^please /, '').replace(/ please$/, '');
  let addressed = Boolean(entry.mentionsSelf || entry.repliesToSelf);
  // An @mention of the bot is rendered as "@Pip" in the entry's text.
  // Normalised like the message, so a name or wake word with punctuation in it
  // ("c3p.o") still compares equal. The @mention renders as the bot's display
  // name, which need not be its wake word ("@C-3PO" for "threepio").
  const names = [...new Set([`@${botName}`, `@${wakeWord}`, ...keywords].map(normalise))];
  for (const n of names) {
    if (t.startsWith(`${n} `)) { t = t.slice(n.length + 1); addressed = true; break; }
  }
  for (const n of names) {
    if (t.endsWith(` ${n}`)) { t = t.slice(0, -(n.length + 1)); addressed = true; break; }
  }
  t = t.replace(/^please /, '').replace(/ please$/, '').trim();
  if (!addressed) return null;
  if (STOP_RE.test(t)) return 'stop';
  if (RESUME_RE.test(t)) return 'resume';
  return null;
}

// Fixed lines, never written by the model: the person asking needs to know
// it worked, and nothing else.
export const QUIET_LINES = {
  stopped: (minutes) => `fine. i'll be quiet for ${minutes} minute${minutes === 1 ? '' : 's'}.`,
  resumed: () => "i'm back.",
};
