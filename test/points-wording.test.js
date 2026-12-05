// Points wording and in-character lines come from the bot profile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCredits, formatLeaderboard, formatLevelUp, mentionsLedger, creditsInstruction,
} from '../src/credits/commands.js';
import { progress } from '../src/credits/levels.js';
import { nicknameLines } from '../src/nickname.js';
import { suggestionLines } from '../src/suggestions.js';

const points = {
  disabled: 'points are off.',
  ledgerEmpty: 'no points yet.',
  leaderboardTitle: 'top points:',
  standingRule: 'rule',
  balance: '{name} has {credits} points, level {level}, {remaining} to level {next}',
  levelUp: '{name} hit level {level}!',
  speakerInstruction: '{name} has {credits} points (level {level}).',
  words: ['points'],
};

test('a balance is written in the profile wording, with numbers formatted', () => {
  const { level, into, needed } = progress(1234);
  assert.equal(
    formatCredits(points, { name: 'sam', credits: 1234 }),
    `sam has 1,234 points, level ${level}, ${(needed - into).toLocaleString('en-GB')} to level ${level + 1}`,
  );
});

test('the leaderboard uses the profile title, and its empty line', () => {
  assert.equal(formatLeaderboard(points, []), 'no points yet.');
  assert.equal(
    formatLeaderboard(points, [{ userId: '1', name: 'sam', credits: 1234 }]).split('\n')[0],
    'top points:',
  );
});

test('level-ups and the speaker instruction use the profile wording', () => {
  assert.equal(formatLevelUp(points, { name: 'sam', level: 3 }), 'sam hit level 3!');
  assert.equal(creditsInstruction(points, { name: 'sam', credits: 50 }), `sam has 50 points (level ${progress(50).level}).`);
});

test('the words that raise the subject come from the profile', () => {
  assert.equal(mentionsLedger(points, 'my points'), true);
  assert.equal(mentionsLedger(points, 'my credits'), false);
});

test('the no-permission line comes from the profile; the generic nickname lines stay', () => {
  const lines = nicknameLines({ nicknameNoPermission: 'nope' });
  assert.equal(lines.noPermission, 'nope');
  assert.equal(lines.notInGuild, 'i can only change my name inside a server');
});

test('suggestion lines come from the profile, with the wake word filled in', () => {
  const lines = suggestionLines(
    { suggestionNoted: 'saved', suggestionEmpty: 'say it after "{wake} suggest"', suggestionFailed: 'broke' },
    'pip',
  );
  assert.deepEqual(lines, { noted: 'saved', empty: 'say it after "pip suggest"', failed: 'broke' });
});
