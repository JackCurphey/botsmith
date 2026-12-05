import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickMode, moodInstruction as moodInstructionFor } from '../src/mood.js';
import { testProfile } from './helpers/profiles.js';

// Pip's moods, from his profile. test/mood-profile.test.js covers other profiles.
const LU_MOODS = testProfile().moods;
const MODE_IDS = Object.keys(LU_MOODS.modes);
const SHARED_MODE_RULES = LU_MOODS.sharedRules;
const moodInstruction = (id) => moodInstructionFor(LU_MOODS, id);

// --- The roster ----------------------------------------------------------------

test('the four modes are declared in a fixed order', () => {
  assert.deepEqual(MODE_IDS, ['cheerful', 'teasing', 'deadpan', 'curious']);
});

test('every mode has an instruction that names the mode and tells him to commit', () => {
  for (const id of MODE_IDS) {
    const text = moodInstruction(id);
    assert.ok(text.length > 0, `${id} has no instruction`);
    assert.match(text, /this reply only/i, `${id} does not scope itself to one reply`);
  }
});

test('every mode instruction carries the shared rules', () => {
  for (const id of MODE_IDS) {
    assert.ok(
      moodInstruction(id).includes(SHARED_MODE_RULES),
      `${id} is missing the shared rules — an off-limits line added there would not reach it`,
    );
  }
});

test('the modes are actually different from one another', () => {
  const bodies = MODE_IDS.map((id) => moodInstruction(id).replace(SHARED_MODE_RULES, ''));
  assert.equal(new Set(bodies).size, MODE_IDS.length);
});

test('an unknown mode is a programming error, not a silent empty fragment', () => {
  assert.throws(() => moodInstruction('sarcastic'), /sarcastic/);
});

// --- Selection -----------------------------------------------------------------
//
// Weights are walked in MODE_IDS order, so a given random value always lands
// on the same mode. Tests pin the boundaries rather than sampling, because a
// distribution test that passes 95% of the time is a flaky test.

const WEIGHTS = { cheerful: 35, teasing: 30, deadpan: 20, curious: 15 };

test('a random value at the bottom of a band picks that band', () => {
  const at = (r) => pickMode({ weights: WEIGHTS, ids: MODE_IDS, random: () => r });
  assert.equal(at(0), 'cheerful');
  assert.equal(at(0.35), 'teasing');
  assert.equal(at(0.65), 'deadpan');
  assert.equal(at(0.85), 'curious');
});

test('a random value just below a boundary stays in the lower band', () => {
  const at = (r) => pickMode({ weights: WEIGHTS, ids: MODE_IDS, random: () => r });
  assert.equal(at(0.3499), 'cheerful');
  assert.equal(at(0.6499), 'teasing');
  assert.equal(at(0.8499), 'deadpan');
  assert.equal(at(0.9999), 'curious');
});

test('weights need not sum to 100', () => {
  const weights = { cheerful: 1, teasing: 1, deadpan: 1, curious: 1 };
  assert.equal(pickMode({ weights, ids: MODE_IDS, random: () => 0 }), 'cheerful');
  assert.equal(pickMode({ weights, ids: MODE_IDS, random: () => 0.75 }), 'curious');
});

test('a mode weighted zero is never picked', () => {
  const weights = { cheerful: 0, teasing: 1, deadpan: 0, curious: 0 };
  for (const r of [0, 0.25, 0.5, 0.75, 0.9999]) {
    assert.equal(pickMode({ weights, ids: MODE_IDS, random: () => r }), 'teasing');
  }
});

test('all-zero weights select no mode at all', () => {
  const weights = { cheerful: 0, teasing: 0, deadpan: 0, curious: 0 };
  assert.equal(pickMode({ weights, ids: MODE_IDS, random: () => 0.5 }), null);
});

test('an unknown key in the weights does not shift the bands', () => {
  const weights = { ...WEIGHTS, sarcastic: 1000 };
  assert.equal(pickMode({ weights, ids: MODE_IDS, random: () => 0.9999 }), 'curious');
});

// Shared rules that set a big theme instead made every mode come out as a
// lecture that ignored the message.
test('the shared rules aim every mode at what was actually said', () => {
  assert.match(SHARED_MODE_RULES, /what was just said/i);
  assert.doesNotMatch(SHARED_MODE_RULES, /the frame is/i);
});
