// Moods come from the bot profile: their ids, instructions and default weights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moodInstruction, pickMode } from '../src/mood.js';
import { loadConfig, startupWarnings } from '../src/config.js';
import { testProfile, defaultProfile } from './helpers/profiles.js';
import { VALID_ENV } from './helpers/env.js';


test('an unknown mood id is refused by name', () => {
  assert.throws(() => moodInstruction(testProfile().moods, 'sarcastic'), /sarcastic/);
});

test('every mood in both shipped profiles carries its shared rules', () => {
  for (const profile of [testProfile(), defaultProfile()]) {
    for (const id of Object.keys(profile.moods.modes)) {
      assert.ok(moodInstruction(profile.moods, id).endsWith(`\n\n${profile.moods.sharedRules}`), `${profile.name}/${id}`);
    }
  }
});

test('the default weights come from the profile', () => {
  assert.deepEqual(loadConfig(VALID_ENV, { profile: testProfile() }).mood.weights, { cheerful: 35, teasing: 30, deadpan: 20, curious: 15 });
  assert.deepEqual(loadConfig(VALID_ENV, { profile: defaultProfile() }).mood.weights, { playful: 50, helpful: 50 });
});

test('MOOD_WEIGHT_<ID> overrides a profile mood', () => {
  const cfg = loadConfig({ ...VALID_ENV, MOOD_WEIGHT_TEASING: '0' }, { profile: testProfile() });
  assert.equal(cfg.mood.weights.teasing, 0);
  assert.equal(cfg.mood.weights.cheerful, 35);
});

test('a MOOD_WEIGHT for a mood the profile does not have is ignored, with a warning', () => {
  const cfg = loadConfig({ ...VALID_ENV, MOOD_WEIGHT_GRUMPY: '90' }, { profile: defaultProfile() });
  assert.deepEqual(cfg.mood.weights, { playful: 50, helpful: 50 });
  assert.ok(startupWarnings(cfg).some((w) => w === 'MOOD_WEIGHT_GRUMPY is set but the profile has no mood "grumpy"'));
});

test('pickMode walks the profile order and ignores ids it was not given', () => {
  const weights = { playful: 50, helpful: 50, stray: 1000 };
  const ids = ['playful', 'helpful'];
  assert.equal(pickMode({ weights, ids, random: () => 0.1 }), 'playful');
  assert.equal(pickMode({ weights, ids, random: () => 0.9 }), 'helpful');
});
