import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuietCommand, QUIET_LINES } from '../src/quiet.js';

const keywords = ['pip', 'ai bot'];
const parse = (text, over = {}) => parseQuietCommand({ text, mentionsSelf: false, repliesToSelf: false, ...over }, { keywords, wakeWord: 'pip' });

test('a stop that starts with his name is a stop', () => {
  for (const text of ['pip stop', 'Pip, shut up!', 'pip be quiet please', 'PIP STOP TALKING', 'pip hush', 'ai bot stop', 'pip shhh']) {
    assert.equal(parse(text), 'stop', text);
  }
});

test('please is allowed before his name as well as after it', () => {
  assert.equal(parse('please pip stop'), 'stop');
  assert.equal(parse('please, pip, stop'), 'stop');
  assert.equal(parse('please pip you can talk'), 'resume');
  assert.equal(parse('please stop'), null);
});

test('his name at the end counts too', () => {
  assert.equal(parse('stop talking pip'), 'stop');
  assert.equal(parse('shut up, pip.'), 'stop');
});

test('an @mention or a reply to him counts as aimed at him', () => {
  assert.equal(parse('@Pip stop', { mentionsSelf: true }), 'stop');
  assert.equal(parse('be quiet', { repliesToSelf: true }), 'stop');
});

// The failure mode must be "didn't stop", never "stopped by accident".
test('a stop that is not aimed at him, or is part of a sentence, is nothing', () => {
  assert.equal(parse('stop'), null);
  assert.equal(parse('shut up'), null);
  assert.equal(parse("don't stop believing"), null);
  assert.equal(parse('pip stop spamming the channel sam'), null);
  assert.equal(parse('pip'), null);
  assert.equal(parse('lucky stop'), null);
});

test('a resume aimed at him is a resume', () => {
  for (const text of ['pip you can talk', 'pip you can talk again', 'Pip, you can speak now', 'pip talk again', 'pip come back', 'pip unmute']) {
    assert.equal(parse(text), 'resume', text);
  }
  assert.equal(parse('you can talk', { repliesToSelf: true }), 'resume');
  assert.equal(parse('you can talk'), null);
});

test('the lines, with the number of minutes', () => {
  assert.equal(QUIET_LINES.stopped(5), "fine. i'll be quiet for 5 minutes.");
  assert.equal(QUIET_LINES.stopped(1), "fine. i'll be quiet for 1 minute.");
  assert.equal(QUIET_LINES.resumed(), "i'm back.");
});
