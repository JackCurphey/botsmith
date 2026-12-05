// A bot profile is a folder: profile.json (name, wake word, keywords, moods,
// points wording, in-character lines) and personality.md (the standing system
// prompt). Everything that makes one bot different from another lives there,
// so the engine in src/ has no particular bot built into it.
//
// Loaded once at startup, synchronously, and validated up front: a mistake in
// a hand-edited profile should stop the bot with a plain message, not surface
// as a crash halfway through a conversation.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const POINTS_TEXT = ['disabled', 'ledgerEmpty', 'leaderboardTitle', 'standingRule', 'balance', 'levelUp', 'speakerInstruction'];
const LINES = ['replyFailed', 'nicknameNoPermission', 'suggestionNoted', 'suggestionEmpty', 'suggestionFailed'];

export function loadProfile(dir) {
  const jsonPath = join(dir, 'profile.json');
  const personalityPath = join(dir, 'personality.md');
  if (!existsSync(jsonPath)) throw new Error(`no profile found at ${dir} (expected profile.json there)`);
  if (!existsSync(personalityPath)) throw new Error(`${personalityPath} is missing`);

  let raw;
  try {
    raw = JSON.parse(readFileSync(jsonPath, 'utf8'));
  } catch (err) {
    throw new Error(`${jsonPath} is not valid JSON: ${err.message}`);
  }

  const fail = (msg) => { throw new Error(`${jsonPath}: ${msg}`); };
  const text = (value, path) => {
    if (value === undefined || value === null) fail(`"${path}" is missing`);
    if (typeof value !== 'string' || value.trim() === '') fail(`"${path}" must be some text`);
    return value;
  };
  const words = (value, path) => {
    if (value === undefined) fail(`"${path}" is missing`);
    if (!Array.isArray(value) || value.length === 0 || value.some((w) => typeof w !== 'string' || !w.trim())) {
      fail(`"${path}" must be a list of words`);
    }
    return value;
  };

  const moods = raw.moods ?? fail('"moods" is missing');
  const modesIn = moods.modes ?? fail('"moods.modes" is missing');
  if (typeof modesIn !== 'object' || Object.keys(modesIn).length === 0) fail('"moods.modes" needs at least one mood');
  const modes = {};
  for (const [id, mode] of Object.entries(modesIn)) {
    const weight = mode?.weight;
    if (typeof weight !== 'number' || Number.isNaN(weight)) fail(`"moods.modes.${id}.weight" must be a number`);
    if (weight < 0) fail(`"moods.modes.${id}.weight" must be 0 or more, got ${weight}`);
    modes[id] = { weight, instruction: text(mode.instruction, `moods.modes.${id}.instruction`) };
  }

  const pointsIn = raw.points ?? fail('"points" is missing');
  const points = { words: words(pointsIn.words, 'points.words') };
  for (const key of POINTS_TEXT) points[key] = text(pointsIn[key], `points.${key}`);

  const linesIn = raw.lines ?? fail('"lines" is missing');
  const lines = {};
  for (const key of LINES) lines[key] = text(linesIn[key], `lines.${key}`);

  return {
    name: text(raw.name, 'name'),
    wakeWord: text(raw.wakeWord, 'wakeWord').trim().toLowerCase(),
    keywords: words(raw.keywords, 'keywords').map((k) => k.trim().toLowerCase()),
    personality: readFileSync(personalityPath, 'utf8'),
    moods: { sharedRules: text(moods.sharedRules, 'moods.sharedRules'), modes },
    points,
    lines,
  };
}

// "{name} has {n}" with { name: 'sam', n: 3 } -> "sam has 3". A placeholder
// with no value is left as written, so a typo shows up in the reply where it
// can be noticed rather than vanishing.
export function fillTemplate(template, vars) {
  return template.replace(/\{(\w+)\}/g, (whole, key) => (key in vars ? String(vars[key]) : whole));
}

export function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
