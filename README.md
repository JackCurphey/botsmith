# Botsmith

Botsmith is a free, open-source kit for making your own Discord chatbot. You
give it a name and a personality, connect it to a language model running on
your own computer, and it joins the conversation in your server: it follows
the chat, answers when it's spoken to, and now and then joins in on its own.
It's meant for people with no coding background, with a technical route for
people who want one.

## Status: early

This is the engine, ready to run from source. The parts that make it easy for
non-technical people come next and aren't built yet:

- a setup page in your browser that walks you through everything
- downloads for Windows and Mac that you can just open
- `npm create botsmith`, planned but not live yet

Until those exist, running Botsmith means using a terminal, as described below.

## Run it from source

You need [Node.js](https://nodejs.org) 26 or newer, a Discord bot, and a model
server that speaks the OpenAI chat format on your own machine (the example
settings use [Ollama](https://ollama.com)).

1. Download or clone this repository, open a terminal in its folder, and run:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env`. It holds every setting, each with a comment.
   `.env` holds your bot token, so never share or commit it.
3. In the [Discord Developer Portal](https://discord.com/developers/applications),
   create an application and add a bot to it. Copy the bot's token into
   `DISCORD_BOT_TOKEN`. Under **Bot → Privileged Gateway Intents**, turn on
   **Message Content**: without it the bot can't read what people say.
4. Invite the bot to your server. In the Developer Portal, under
   **OAuth2 → URL Generator**, tick the `bot` and `applications.commands`
   scopes, then the bot permissions **View Channels**, **Send Messages**,
   **Read Message History** and **Change Nickname** (add **Manage Nicknames**
   if you want it to rename members). Open the link it makes and pick your
   server.
5. Tell it where to talk. Turn on **Developer Mode** in Discord
   (**Settings → Advanced**), then right-click your server or a channel and
   choose **Copy ID**.
   - Put the server's ID in `DISCORD_GUILD_ID`, and in `DISCORD_ALLOWED_GUILDS`
     to let the bot talk in every channel there. Slash commands such as
     `/<wake word>-status` only appear in servers listed in
     `DISCORD_ALLOWED_GUILDS`.
   - Or, to keep it to a few channels, leave `DISCORD_ALLOWED_GUILDS` empty and
     list the channel IDs in `DISCORD_ALLOWED_CHANNELS`. Slash commands won't
     appear then.

   With neither set, the bot connects but doesn't respond to anything.
6. Download the models and point the bot at them. With Ollama, the example
   settings need:

   ```bash
   ollama pull qwen3:4b-instruct
   ollama pull nomic-embed-text
   ```

   `LLM_BASE_URL` is the model server's address, and `LLM_CHAT_MODEL`,
   `LLM_JUDGE_MODEL` and `LLM_EMBED_MODEL` name the models to use.
7. Start it:

   ```bash
   npm start
   ```

## Make your own bot

A bot is a folder in `profiles/`. The plain bot that ships with Botsmith is
`profiles/default`.

1. Copy `profiles/default` to a new folder, for example `profiles/my-bot`.
2. Edit `profile.json`: the bot's name, its wake word, the words that count as
   naming it, its moods and how often each one comes up, what its points are
   called, and the lines it says when something goes wrong.
3. Edit `personality.md`. This is the standing instruction the model gets
   before every reply: who the bot is, and how it talks.
4. Set `BOT_PROFILE_DIR=profiles/my-bot` in `.env` and restart.

If a profile has a mistake in it, the bot refuses to start and its message
names the file and the setting.

## What the bot can do

On unless you turn them off:

- **Follows the conversation.** It reads every message in its channels and
  answers when someone @mentions it, replies to it, or says its name. When a
  message is unclear, a short check with the model decides whether it was
  aimed at the bot. Now and then it joins in without being asked.
- **Moods.** Each reply is written in one of the profile's moods, picked at
  random by weight, so its voice varies.
- **Points and levels.** Members earn points for taking part, and points make
  levels. `<wake word> credits` shows a balance and `<wake word> leaderboard`
  shows the top members.
- **Quiet time.** `<wake word> stop` keeps it quiet in that channel for a few
  minutes; `<wake word> you can talk` ends that early.
- **Renaming.** Asked in chat, it changes its own nickname or renames other
  members. By default only members with the Manage Nicknames permission can
  ask (`NICKNAME_REQUIRE_PERMISSION`).
- **Suggestions.** `<wake word> suggest: ...` writes an idea to a file for
  whoever runs the bot.
- **Explanations.** `<wake word> explain` says why it did or didn't answer a
  message, and `/<wake word>-status` shows its version and settings.

Off unless you turn them on:

- **Server logging.** `/log` posts deleted and edited messages, and members
  joining and leaving, to a channel you choose. Set `LOGGING_ENABLED=true`, list
  the server in `DISCORD_ALLOWED_GUILDS`, and turn on the **Server Members**
  intent in the Developer Portal first: without it Discord refuses the bot's
  login.
- **Update posts.** When it starts on a new version, it posts what changed
  (`UPDATE_CHANNEL_ID`).
- **Quoting from your own texts.** Put `.txt` files in `data/raw` and run
  `npm run ingest`, and it can quote from them. It checks each quotation
  against the texts and drops replies that make quotes up.

## Tests

```bash
npm test
```

## Licence

MIT. See [LICENSE](LICENSE).
