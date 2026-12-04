// Someone tells the bot what they want built, and the bot writes it down. The file is
// append-only and read outside the bot (by a developer on the host), never by
// the bot itself.
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { escapeRegExp, fillTemplate } from './profile.js';

// The bot has to be named, and a suggestion word has to follow it almost
// immediately. Both halves matter: without the name, "we should suggest a name
// for the channel" files a suggestion; without the adjacency, "pip what do you
// think of daves idea" does. A mention arrives in the text as "@Pip"
// (src/discord.js), so the @ is optional rather than required.
// Lookarounds rather than \b, so a wake word that starts or ends in
// punctuation ("bot+") can still match; for word-character wake words they
// behave exactly like \b. The display name is accepted too, because an
// @mention renders as "@<name>" (src/discord.js).
const suggestionRe = (wakeWord, botName) => new RegExp(
  String.raw`(?<!\w)@?(?:${[...new Set([wakeWord, botName])].map(escapeRegExp).join('|')})(?!\w)[\s,]*(?:suggest(?:ion)?|idea|feature\s+request)\b[\s:,.\-–—]*(?:that\s+)?([\s\S]*)$`,
  'i',
);

// Returns null when the message is not a suggestion, otherwise { text }. An
// empty text is a real outcome, not a non-match: the person named the bot and said
// "suggest" but gave nothing to record, and the bot answers rather than ignoring it.
export function parseSuggestion(text, { wakeWord, botName = wakeWord }) {
  const match = suggestionRe(wakeWord, botName).exec(String(text ?? ''));
  return match ? { text: match[1].trim() } : null;
}

// Every field comes from the Discord message itself. The jump link is built
// from the three ids, so it only exists where all three do -- a DM has no
// guild and therefore no link, rather than a link that goes nowhere.
export function formatEntry({
  text, authorId, authorName, guildId, channelId, messageId, at = Date.now(),
}) {
  return {
    at: new Date(at).toISOString(),
    text,
    authorId,
    authorName,
    guildId: guildId ?? null,
    channelId,
    messageId,
    link: guildId ? `https://discord.com/channels/${guildId}/${channelId}/${messageId}` : null,
  };
}

// One JSON object per line, appended. A suggestion's own newlines survive
// inside the JSON string, so a line of the file is always exactly one
// suggestion. Append-only means a bad write damages at most its own line
// rather than everything recorded before it. Failures propagate: the caller
// must not tell anyone their idea was written down when it was not.
export async function appendSuggestion({ path, entry }) {
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `${JSON.stringify(entry)}\n`, 'utf8');
}

// In character, so from the bot profile's lines block.
export function suggestionLines(lines, wakeWord) {
  return {
    noted: lines.suggestionNoted,
    empty: fillTemplate(lines.suggestionEmpty, { wake: wakeWord }),
    failed: lines.suggestionFailed,
  };
}
