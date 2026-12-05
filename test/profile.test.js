import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadProfile, fillTemplate, escapeRegExp } from '../src/profile.js';
import { loadConfig, startupWarnings } from '../src/config.js';
import { VALID_ENV } from './helpers/env.js';

const root = join(import.meta.dirname, '..');

// A copy of the test bot's profile with one change, written to a temp folder.
function tempProfile(mutate) {
  const json = JSON.parse(readFileSync(join(root, 'test', 'fixtures', 'profiles', 'pip', 'profile.json'), 'utf8'));
  mutate(json);
  const dir = mkdtempSync(join(tmpdir(), 'profile-'));
  writeFileSync(join(dir, 'profile.json'), JSON.stringify(json));
  writeFileSync(join(dir, 'personality.md'), 'You are a test bot.\n');
  return dir;
}

test('the default profile loads and every field has something in it', () => {
  const p = loadProfile(join(root, 'profiles', 'default'));
  for (const key of ['name', 'wakeWord', 'personality']) assert.ok(p[key].trim(), key);
  assert.ok(p.keywords.length > 0);
  assert.ok(Object.keys(p.moods.modes).length > 0);
  for (const [k, v] of Object.entries(p.points)) assert.ok(Array.isArray(v) ? v.length : v.trim(), `points.${k}`);
  for (const [k, v] of Object.entries(p.lines)) assert.ok(v.trim(), `lines.${k}`);
});

test('the wake word is lowercased on load', () => {
  assert.equal(loadProfile(tempProfile((j) => { j.wakeWord = 'PIP'; })).wakeWord, 'pip');
});

test('a missing field is named, with the file it belongs in', () => {
  assert.throws(() => loadProfile(tempProfile((j) => { delete j.wakeWord; })), /profile\.json: "wakeWord" is missing/);
});

test('a missing points or lines entry is named by its full path', () => {
  assert.throws(() => loadProfile(tempProfile((j) => { delete j.points.levelUp; })), /"points\.levelUp" is missing/);
  assert.throws(() => loadProfile(tempProfile((j) => { delete j.lines.replyFailed; })), /"lines\.replyFailed" is missing/);
});

test('a negative mood weight is refused in plain words', () => {
  assert.throws(
    () => loadProfile(tempProfile((j) => { j.moods.modes.x = { weight: -1, instruction: 'hi' }; })),
    /"moods\.modes\.x\.weight" must be 0 or more/,
  );
});

test('a profile with no moods is refused', () => {
  assert.throws(() => loadProfile(tempProfile((j) => { j.moods.modes = {}; })), /"moods\.modes" needs at least one mood/);
});

test('a folder with no profile says so', () => {
  assert.throws(() => loadProfile(join(tmpdir(), 'no-such-profile-xyz')), /no profile found at/);
});

test('a profile.json that is not valid JSON says so', () => {
  const dir = mkdtempSync(join(tmpdir(), 'profile-'));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'profile.json'), '{ nope');
  writeFileSync(join(dir, 'personality.md'), 'x');
  assert.throws(() => loadProfile(dir), /profile\.json is not valid JSON/);
});

test('fillTemplate swaps known placeholders and leaves unknown ones as written', () => {
  assert.equal(fillTemplate('{name} has {n}', { name: 'sam', n: 3 }), 'sam has 3');
  assert.equal(fillTemplate('{x}', {}), '{x}');
});

test('escapeRegExp escapes characters that mean something in a pattern', () => {
  assert.equal(escapeRegExp('c3p.o+'), 'c3p\\.o\\+');
});

test('the profile folder defaults to profiles/default and follows BOT_PROFILE_DIR', () => {
  assert.equal(loadConfig({ ...VALID_ENV }).profile.dir, 'profiles/default');
  assert.equal(loadConfig({ ...VALID_ENV, BOT_PROFILE_DIR: 'profiles/pip' }).profile.dir, 'profiles/pip');
});

// Review fix: an install that forgets BOT_PROFILE_DIR (Pip's, say) would start
// as the plain default bot in a live server. Say so as a warning, not just an
// info line.
test('startup warns when BOT_PROFILE_DIR is not set, and not when it is', () => {
  const warns = (env) => startupWarnings(loadConfig(env)).filter((w) => /BOT_PROFILE_DIR/.test(w));
  assert.deepEqual(warns({ ...VALID_ENV }), [
    'BOT_PROFILE_DIR is not set, so the plain default bot (profiles/default) is running. Set it to your bot\'s profile folder, e.g. BOT_PROFILE_DIR=profiles/my-bot.',
  ]);
  assert.deepEqual(warns({ ...VALID_ENV, BOT_PROFILE_DIR: 'profiles/default' }), []);
});

test('the neutral test bot loads with its four moods', async () => {
  const { testProfile } = await import('./helpers/profiles.js');
  const p = testProfile();
  assert.equal(p.name, 'Pip');
  assert.deepEqual(Object.keys(p.moods.modes), ['cheerful', 'teasing', 'deadpan', 'curious']);
});
