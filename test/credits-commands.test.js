import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  creditsRe, leaderboardRe, resolveTarget, isCreditsCommand as isCreditsCommandFor,
  formatCredits as formatCreditsFor, formatLeaderboard as formatLeaderboardFor,
  formatLevelUp as formatLevelUpFor, creditsInstruction as creditsInstructionFor,
  mentionsLedger as mentionsLedgerFor,
} from '../src/credits/commands.js';
import { testProfile } from './helpers/profiles.js';

// Pip's wording; test/points-wording.test.js covers other profiles.
const LU_POINTS = testProfile().points;
const EMPTY_LEADERBOARD = LU_POINTS.ledgerEmpty;
const CREDITS_STANDING_RULE = LU_POINTS.standingRule;
const formatCredits = (args) => formatCreditsFor(LU_POINTS, args);
const formatLeaderboard = (rows) => formatLeaderboardFor(LU_POINTS, rows);
const formatLevelUp = (args) => formatLevelUpFor(LU_POINTS, args);
const creditsInstruction = (args) => creditsInstructionFor(LU_POINTS, args);
const mentionsLedger = (text) => mentionsLedgerFor(LU_POINTS, text);

// Pip's wake word; test/wake-word.test.js covers other wake words.
const CREDITS_RE = creditsRe('pip');
const LEADERBOARD_RE = leaderboardRe('pip');
const isCreditsCommand = (entry) => isCreditsCommandFor(entry, { wakeWord: 'pip' });

// --- Anchoring ---
// Matched as "pip explain" is: only the command itself, so a message that
// merely talks about credits stays conversation and reaches the model.
// CREDITS_RE only isolates the "pip credits" prefix and captures the rest --
// isCreditsCommand is the real gate, since a display name can contain spaces
// and no regex can tell a two-word name from a two-word sentence.

test('the credits command matches its forms', () => {
  assert.ok(CREDITS_RE.test('pip credits'));
  assert.ok(CREDITS_RE.test('Pip, credits'));
  assert.ok(CREDITS_RE.test('  pip credits  '));
  assert.ok(CREDITS_RE.test('pip credits?'));
  assert.ok(CREDITS_RE.test('pip credits @Bob'));
  assert.ok(CREDITS_RE.test('pip credits @SAM THE GREAT'));
});

test('isCreditsCommand: bare forms are commands', () => {
  assert.ok(isCreditsCommand({ text: 'pip credits', mentions: [] }));
  assert.ok(isCreditsCommand({ text: 'Pip, credits', mentions: [] }));
  assert.ok(isCreditsCommand({ text: 'pip credits?', mentions: [] }));
});

test('isCreditsCommand: naming a mentioned member is a command', () => {
  const mentions = [{ id: '1', name: 'Bob' }];
  assert.ok(isCreditsCommand({ text: 'pip credits @Bob', mentions }));
  assert.ok(isCreditsCommand({ text: 'pip credits @Bob.', mentions }));
});

test('isCreditsCommand: a multi-word display name is still a command', () => {
  const mentions = [{ id: '1', name: 'SAM THE GREAT' }];
  assert.ok(isCreditsCommand({ text: 'pip credits @SAM THE GREAT', mentions }));
});

test('isCreditsCommand: trailing prose after a real mention is conversation', () => {
  const mentions = [{ id: '1', name: 'Bob' }];
  assert.ok(!isCreditsCommand({ text: 'pip credits @Bob thanks', mentions }));
  assert.ok(!isCreditsCommand({ text: 'pip credits @Bob what a stupid idea', mentions }));
});

test('isCreditsCommand: talking about credits is conversation, not a command', () => {
  assert.ok(!isCreditsCommand({ text: 'pip credits are a stupid idea', mentions: [] }));
  assert.ok(!isCreditsCommand({ text: 'how many stars do i have', mentions: [] }));
  assert.ok(!isCreditsCommand({ text: 'pip, what are stars', mentions: [] }));
});

test('isCreditsCommand: near-miss prefixes are not commands', () => {
  assert.ok(!isCreditsCommand({ text: 'pip credit', mentions: [] }));
  assert.ok(!isCreditsCommand({ text: 'lucredits', mentions: [] }));
  assert.ok(!isCreditsCommand({ text: 'pip', mentions: [] }));
});

// F6: every other field added to toEntry in this branch is defensively
// defaulted with a comment saying why; `mentions` was not. A future entry
// producer that omits it must not turn this into a caught-and-dropped
// TypeError.
test('isCreditsCommand: an entry with no mentions field is still a valid bare command', () => {
  assert.ok(isCreditsCommand({ text: 'pip credits' }));
});

test('isCreditsCommand: an entry with no mentions field naming someone is not a command', () => {
  assert.ok(!isCreditsCommand({ text: 'pip credits @Bob' }));
});

// An "@Bob" tail with nobody actually mentioned is not distinguishable from
// prose that happens to start with @ -- without a real mention to check
// against, it must not be treated as a command.
test('isCreditsCommand: an @-tail with no matching mention is not a command', () => {
  assert.ok(!isCreditsCommand({ text: 'pip credits @Bob', mentions: [] }));
});

test('the leaderboard command matches only itself', () => {
  assert.ok(LEADERBOARD_RE.test('pip leaderboard'));
  assert.ok(LEADERBOARD_RE.test('Pip: leaderboard!'));
  assert.ok(!LEADERBOARD_RE.test('pip leaderboard is wrong'));
});

// --- Target resolution ---

test('no mention means the asker', () => {
  assert.equal(resolveTarget({ mentions: [] }, 'bot'), null);
});

test('a mentioned member is the target', () => {
  assert.deepEqual(
    resolveTarget({ mentions: [{ id: '42', name: 'Bob' }] }, 'bot'),
    { id: '42', name: 'Bob' },
  );
});

// Saying "pip credits @Pip" is asking Pip about itself, not about you. Skipping
// Pip and falling through to the asker would answer a different question than
// the one asked.
test('mentioning Pip alone still resolves to Pip, not the asker', () => {
  assert.deepEqual(
    resolveTarget({ mentions: [{ id: 'bot', name: 'Pip' }] }, 'bot'),
    { id: 'bot', name: 'Pip' },
  );
});

test('with Pip and a member mentioned, the member wins', () => {
  assert.deepEqual(
    resolveTarget({ mentions: [{ id: 'bot', name: 'Pip' }, { id: '42', name: 'Bob' }] }, 'bot'),
    { id: '42', name: 'Bob' },
  );
});

// --- Formatting ---
// Every number shown is one we hold. Nothing is estimated, rounded up, or
// invented; somebody with no record reads as zero, which is true.

test('a balance shows credits, level and what is left to the next', () => {
  const out = formatCredits({ name: 'Bob', credits: 1200 });
  assert.match(out, /Bob/);
  assert.match(out, /1,200/);
  assert.match(out, /level 5/);
  assert.match(out, /425/); // 475 needed for level 5, 50 into it
});

test('someone with no record reads as zero, not as missing', () => {
  const out = formatCredits({ name: 'Ann', credits: 0 });
  assert.match(out, /Ann/);
  assert.match(out, /0 stars/);
  assert.match(out, /level 0/);
});

test('the leaderboard is numbered, ordered and shows levels', () => {
  const out = formatLeaderboard([
    { userId: 'a', name: 'Ann', credits: 4675 },
    { userId: 'b', name: 'Bob', credits: 1150 },
  ]);
  assert.match(out, /1\. Ann/);
  assert.match(out, /2\. Bob/);
  assert.match(out, /4,675/);
  assert.match(out, /level 10/);
  assert.ok(out.indexOf('Ann') < out.indexOf('Bob'));
});

test('an empty leaderboard says so rather than showing nothing', () => {
  assert.equal(formatLeaderboard([]), EMPTY_LEADERBOARD);
});

// A member who has earned credits but whose display name was never captured
// is shown by id. Inventing a name would be fabricating data.
test('a missing name falls back to the id', () => {
  const out = formatLeaderboard([{ userId: '9911', name: '', credits: 100 }]);
  assert.match(out, /<9911>/);
});

test('a level-up names the person and the level', () => {
  const out = formatLevelUp({ name: 'Bob', level: 3 });
  assert.match(out, /Bob/);
  assert.match(out, /level 3/);
});

// --- Persona fragment ---
// Pip is told the number so it can tease the asker about it, and told plainly
// that it cannot change it. This is chosen over a marker the model emits, and
// that is right for a number: a model that can emit a credit marker can
// fabricate a balance.

test('the persona fragment carries the number and forbids changing it', () => {
  const out = creditsInstruction({ name: 'Bob', credits: 1200 });
  assert.match(out, /Bob/);
  assert.match(out, /1,200/);
  assert.match(out, /level 5/);
  assert.match(out, /never|not|cannot|don't/i);
});

// --- When the ledger reaches the prompt ----------------------------------------
//
// The balance used to be injected into every single reply, with the fragment
// itself asking Pip not to force it in -- a losing instruction, since the number
// was sitting in his context every time. It now arrives when someone raises the
// subject, or on an occasional unprompted roll.

test('mentionsLedger catches the words people actually use', () => {
  for (const text of [
    'how many stars do i have',
    'what level am i',
    'show me the leaderboard',
    'the scoreboard is rigged',
    'i have more Stars than you',
    'my XP is embarrassing',
  ]) {
    assert.ok(mentionsLedger(text), `should have matched: ${text}`);
  }
});

test('mentionsLedger ignores ordinary conversation', () => {
  for (const text of [
    'i just want a quiet weekend',
    'the credit crunch hit everyone',
    'levelling the playing field',
    'what do you think of pizza',
  ]) {
    assert.ok(!mentionsLedger(text), `should not have matched: ${text}`);
  }
});

// Whole words only, the same rule attention.js applies to its keywords --
// otherwise "levelling" and "accreditation" drag the ledger into the prompt.
test('mentionsLedger does not fire on a word that merely contains one', () => {
  assert.ok(!mentionsLedger('accreditation is a racket'));
  assert.ok(!mentionsLedger('levelling the playing field'));
});

test('the standing rule forbids inventing a number', () => {
  assert.match(CREDITS_STANDING_RULE, /never/i);
  assert.ok(CREDITS_STANDING_RULE.length > 0);
});

// The full fragment carries a real balance; the standing rule must not, or a
// reply with no balance in context could still quote one.
test('the standing rule states no balance of its own', () => {
  assert.ok(!/\d/.test(CREDITS_STANDING_RULE));
});
