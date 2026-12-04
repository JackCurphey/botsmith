import { progress } from './levels.js';
import { matchKeyword } from '../attention.js';
import { escapeRegExp, fillTemplate } from '../profile.js';

// Isolates the "<wake word> credits" prefix and captures whatever follows. This alone
// cannot gate the command: a rendered display name can contain spaces
// ("@SAM THE GREAT" is one member), so no regex can tell a two-word name from
// a two-word sentence following it. isCreditsCommand is the real gate -- it
// checks the captured tail against the names actually mentioned on the entry.
// The wake word comes from the bot profile.
export function creditsRe(wakeWord) {
  return new RegExp(String.raw`^\s*${escapeRegExp(wakeWord)}[\s,:]+credits\b(.*)$`, 'i');
}
export function leaderboardRe(wakeWord) {
  return new RegExp(String.raw`^\s*${escapeRegExp(wakeWord)}[\s,:]+leaderboard\b\s*[!.?]*\s*$`, 'i');
}

// Anchored as EXPLAIN_RE is (src/decisions.js:6): only the command itself,
// optionally naming someone actually mentioned, so "<wake word> credits are a stupid
// idea" and "<wake word> credits @Bob what a stupid idea" both stay conversation and
// reach the model.
export function isCreditsCommand(entry, { wakeWord }) {
  const match = creditsRe(wakeWord).exec(entry.text);
  if (!match) return false;
  const tail = match[1].trim().replace(/[!.?]+$/, '').trim();
  if (tail === '') return true;
  const named = /^@(.+)$/.exec(tail);
  if (!named) return false;
  const name = named[1].trim().toLowerCase();
  // Defaulted like every other field added to toEntry in this branch: a
  // future entry producer that omits `mentions` must not turn a credits
  // command into a caught-and-dropped TypeError (F6).
  return (entry.mentions ?? []).some((m) => m.name.toLowerCase() === name);
}

// The wording below (balance, leaderboard, level-up, standing rule, the
// switched-off line) comes from the bot profile's "points" block. With credits
// configured but switched off, a credits command is answered with
// points.disabled rather than reaching the model with nothing to anchor it,
// free to invent a balance (the spec forbids fabricated user-facing values, F7).

const n = (x) => x.toLocaleString('en-GB');

// The bot counts too: "<wake word> credits @Pip" asks about the bot, and answering about the asker
// instead would answer a question nobody asked.
export function resolveTarget(entry, botId) {
  const others = entry.mentions.filter((m) => m.id !== botId);
  return others[0] ?? entry.mentions[0] ?? null;
}

export function formatCredits(points, { name, credits }) {
  const { level, into, needed } = progress(credits);
  return fillTemplate(points.balance, {
    name, credits: n(credits), level, remaining: n(needed - into), next: level + 1,
  });
}

export function formatLeaderboard(points, rows) {
  if (rows.length === 0) return points.ledgerEmpty;
  const lines = rows.map((r, i) => {
    // A member who earned credits before their display name was ever captured
    // is shown by id. Inventing a name would be fabricating data.
    const who = r.name || `<${r.userId}>`;
    return `${i + 1}. ${who} — ${n(r.credits)} (level ${progress(r.credits).level})`;
  });
  return [points.leaderboardTitle, ...lines].join('\n');
}

export function formatLevelUp(points, { name, level }) {
  return fillTemplate(points.levelUp, { name, level });
}

// Words that mean somebody has raised the ledger themselves. Whole-word
// matching is borrowed from attention.js rather than reimplemented, for the
// reason recorded there: a substring match fires on "accreditation" and
// "levelling".
//
// Two words are deliberately absent. "rank" -- "rank and file" is ordinary
// speech. And the singular "credit" -- "the credit crunch", "credit where it
// is due" and "creditor" are all ordinary things to say, and none of them are
// about points. Losing "what is
// my credit" to that is the cheaper mistake: a miss means the balance is
// absent, and the standing rule (points.standingRule) already forbids inventing one.
// The words themselves are the profile's points.words.
export function mentionsLedger(points, text) {
  return matchKeyword(points.words, String(text ?? '')) !== null;
}

// Always in the prompt while credits are switched on, balance or no balance.
// It is what stops a reply that raises the ledger without one from inventing a
// figure -- so it must never carry a number itself.
// (points.standingRule in the profile.)

// Read-only context. Deterministic scoring in code, generative commentary from
// the model. Note the codebase contains both patterns
// and this one is chosen on purpose: nicknames let the model emit a marker
// code acts on, but a model that can emit a credit marker can fabricate a
// balance.
//
// Added only when someone has raised the subject or the occasional unprompted
// roll comes up (see src/conversation.js). It used to be injected into every
// reply while asking the bot not to force it in -- an instruction with no chance
// against a number sitting in its context every single time, which is why it
// mentioned it constantly.
export function creditsInstruction(points, { name, credits }) {
  const { level } = progress(credits);
  return fillTemplate(points.speakerInstruction, { name, credits: n(credits), level });
}
