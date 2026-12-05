import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStatusCommand } from '../src/commands/status.js';
import { createCommandRegistry } from '../src/commands/registry.js';

const BOT = { botName: 'Pip', wakeWord: 'pip' };

const run = async (cmd) => {
  const replies = [];
  await cmd.run({ view: {}, reply: async (body, opts = {}) => { replies.push({ body, opts }); } });
  return replies;
};

// Open to everyone: it shows only the version and
// which switches are on, and a Manage Server default hid it from people
// testing the bot. The moderation commands keep their permission limits.
test('pip-status is open to everyone', () => {
  const cmd = createStatusCommand({ version: '1.2', features: {}, databaseOk: true, ...BOT });
  assert.equal(cmd.name, 'pip-status');
  assert.equal(cmd.permission, null);
});

test('a member with no permissions can run pip-status, and Discord is told no default', async () => {
  const registry = createCommandRegistry();
  registry.register(createStatusCommand({ version: '1.2', features: {}, databaseOk: true, ...BOT }));
  assert.equal(registry.definitions()[0].default_member_permissions, undefined);
  const replies = [];
  await registry.handle(
    { commandName: 'pip-status', guildId: 'g1', channelId: 'c1', user: { id: 'u1', name: 'sam' }, memberPermissions: [], options: {} },
    { reply: async (body) => { replies.push(body); } },
  );
  assert.match(replies[0].content, /Pip v1\.2/);
});

test('pip-status reports the version, each switch and the database, privately', async () => {
  const cmd = createStatusCommand({
    version: '1.2',
    features: { moderation: true, logging: false, welcome: false, roleMenus: false },
    databaseOk: true, ...BOT,
  });
  const [r] = await run(cmd);
  assert.equal(r.opts.ephemeral ?? true, true);
  const text = r.body.content;
  assert.match(text, /v1\.2/);
  assert.match(text, /moderation: on/);
  assert.match(text, /logging: off/);
  assert.match(text, /welcome: off/);
  assert.match(text, /role menus: off/);
  assert.match(text, /database: ok/);
});

test('pip-status says when the database did not open', async () => {
  const [r] = await run(createStatusCommand({ version: '1.2', features: {}, databaseOk: false, ...BOT }));
  assert.match(r.body.content, /database: not available/);
});
