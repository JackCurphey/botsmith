// Command words follow the profile's wake word: "pip explain", not "max explain".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explainRe } from '../src/decisions.js';
import { isCreditsCommand, leaderboardRe } from '../src/credits/commands.js';
import { parseSuggestion } from '../src/suggestions.js';
import { parseQuietCommand } from '../src/quiet.js';
import { loadConfig } from '../src/config.js';
import { VALID_ENV } from './helpers/env.js';

const pip = { wakeWord: 'pip' };
const entry = (text) => ({ text, mentions: [], mentionsSelf: false, repliesToSelf: false });

test('explain follows the wake word, in any case', () => {
  assert.equal(explainRe('pip').test('pip explain 2'), true);
  assert.equal(explainRe('pip').test('PIP, explain'), true);
  assert.equal(explainRe('pip').test('max explain'), false);
});

test('credits and leaderboard follow the wake word', () => {
  assert.equal(isCreditsCommand(entry('PIP, credits'), pip), true);
  assert.equal(isCreditsCommand(entry('max credits'), pip), false);
  assert.equal(leaderboardRe('pip').test('pip leaderboard'), true);
  assert.equal(leaderboardRe('pip').test('max leaderboard'), false);
});

test('suggestions follow the wake word, mention or not', () => {
  assert.deepEqual(parseSuggestion('pip suggest: x', pip), { text: 'x' });
  assert.deepEqual(parseSuggestion('@pip idea: y', pip), { text: 'y' });
  assert.equal(parseSuggestion('max suggest: x', pip), null);
});

test('quiet mode follows the wake word and the @mention form', () => {
  assert.equal(parseQuietCommand(entry('pip stop'), { keywords: ['pip'], wakeWord: 'pip' }), 'stop');
  assert.equal(parseQuietCommand(entry('@pip stop'), { keywords: [], wakeWord: 'pip' }), 'stop');
  assert.equal(parseQuietCommand(entry('@max stop'), { keywords: [], wakeWord: 'pip' }), null);
});

test('a wake word with pattern characters matches only itself', () => {
  assert.equal(explainRe('c3p.o').test('c3pxo explain'), false);
  assert.equal(explainRe('c3p.o').test('c3p.o explain'), true);
  assert.equal(leaderboardRe('bot+').test('bottt leaderboard'), false);
  assert.equal(parseSuggestion('c3pxo suggest: x', { wakeWord: 'c3p.o' }), null);
});

test('trigger keywords default to the profile, and TRIGGER_KEYWORDS still wins', () => {
  assert.deepEqual(loadConfig(VALID_ENV, { profile: { keywords: ['pip'] } }).trigger.keywords, ['pip']);
  assert.deepEqual(
    loadConfig({ ...VALID_ENV, TRIGGER_KEYWORDS: 'robin' }, { profile: { keywords: ['pip'] } }).trigger.keywords,
    ['robin'],
  );
});

// Review fix: a mention renders as "@<profile name>", which need not be the
// wake word ("@C-3PO" for a bot woken by "threepio").
const threepio = { wakeWord: 'threepio', botName: 'C-3PO' };

test('quiet mode accepts an @mention of the bot by its name when that differs from the wake word', () => {
  assert.equal(parseQuietCommand(entry('@C-3PO stop'), { keywords: ['threepio'], ...threepio }), 'stop');
  assert.equal(parseQuietCommand(entry('threepio stop'), { keywords: ['threepio'], ...threepio }), 'stop');
});

test('suggestions accept an @mention of the bot by its name when that differs from the wake word', () => {
  assert.deepEqual(parseSuggestion('@C-3PO suggest: x', threepio), { text: 'x' });
  assert.deepEqual(parseSuggestion('threepio suggest: y', threepio), { text: 'y' });
  assert.equal(parseSuggestion('C-3POx suggest: y', threepio), null);
});

test('wake words with punctuation still match themselves in suggestions and quiet mode', () => {
  assert.deepEqual(parseSuggestion('bot+ suggest: x', { wakeWord: 'bot+', botName: 'Bot+' }), { text: 'x' });
  assert.equal(parseQuietCommand(entry('c3p.o stop'), { keywords: ['c3p.o'], wakeWord: 'c3p.o', botName: 'C3P.O' }), 'stop');
  assert.equal(parseQuietCommand(entry('C3P.O, stop'), { keywords: ['c3p.o'], wakeWord: 'c3p.o', botName: 'C3P.O' }), 'stop');
});
