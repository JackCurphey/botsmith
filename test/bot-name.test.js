// The bot's name and wake word come from the profile, not from the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addresseeSystem, buildAddresseeMessages } from '../src/addressee.js';
import { toEntry } from '../src/discord.js';
import { parseMemberRename } from '../src/rename.js';
import { createStatusCommand } from '../src/commands/status.js';
import { formatAnnouncement } from '../src/announce.js';
import { formatMemberLeft, formatBulkDelete } from '../src/logging/format.js';

test('the addressee judge is told the bot is called by its profile name', () => {
  const system = addresseeSystem('Pip');
  assert.match(system, /Pip is a bot/);
  assert.doesNotMatch(system, /\bLu\b/);
  assert.ok(system.length <= 500);
});

test("the bot's own lines are labelled with its name for the judge", () => {
  const [, user] = buildAddresseeMessages({ entries: [{ isSelf: true, text: 'hi' }, { name: 'sam', text: 'yo' }], botName: 'Pip' });
  assert.equal(user.content, 'Pip: hi\nsam: yo');
});

test('an @mention of the bot becomes @<its name>', () => {
  const view = {
    id: 'm1', channelId: 'c', author: { id: 'h', bot: false, displayName: 'sam' },
    content: '<@BOT> hi', mentionedUsers: [{ id: 'BOT', displayName: 'Pip' }],
    repliedUserId: null, createdTimestamp: 1, guildId: 'g',
  };
  assert.equal(toEntry(view, { botId: 'BOT', botName: 'Pip' }).text, '@Pip hi');
});

test('a rename naming the bot by its profile name targets the bot', () => {
  const out = parseMemberRename('rename pip to bob', { mentions: [], authorId: 'h', authorName: 'sam', selfId: 'BOT', botName: 'Pip' });
  assert.deepEqual(out.target, { id: 'BOT', name: 'Pip' });
});

test('the status command is named from the wake word and reports the bot name', async () => {
  const cmd = createStatusCommand({ version: '1.9.0', features: {}, databaseOk: true, botName: 'Pip', wakeWord: 'pip' });
  assert.equal(cmd.name, 'pip-status');
  assert.equal(cmd.description, "Pip's version and which server features are switched on");
  const replies = [];
  await cmd.run({ reply: async (body) => { replies.push(body.content); } });
  assert.match(replies[0], /^Pip v1\.9\.0\n/);
});

test('a wake word with spaces or symbols still makes a valid slash command name', () => {
  const cmd = createStatusCommand({ version: '1', features: {}, databaseOk: true, botName: 'Mr Pip', wakeWord: 'Mr Pip!' });
  assert.equal(cmd.name, 'mrpip-status');
});

test('the update announcement uses the wake word', () => {
  assert.match(formatAnnouncement({ version: '1.9.0', notes: [], wakeWord: 'pip' }), /^pip v1\.9\.0 is live/);
});

test('server log text names no particular bot', () => {
  const left = JSON.stringify(formatMemberLeft({ userId: 'u', name: 'sam', roleIds: null }, { now: () => 0 }));
  assert.doesNotMatch(left, /\bLu\b|\bhe\b/);
  assert.match(left, /the bot had not seen this member since it last restarted/);
  assert.doesNotMatch(JSON.stringify(formatBulkDelete({ channelId: 'c', messages: [] }, { now: () => 0 })), /\bLu\b/);
});
