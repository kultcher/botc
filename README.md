# Clocktower with AI players

You are the Storyteller. Claude plays everyone else in a game of Blood on the Clocktower (Trouble Brewing, 7 to 10 players). Players whisper, argue, nominate and vote on their own, and the game stops when it needs a decision from you.

## Run it

You need [Node.js](https://nodejs.org) 22 or later and [Claude Code](https://code.claude.com/docs/en/setup), signed in with your Claude plan.

1. In a terminal, run `claude` once and sign in. If you already have Claude Code, run `claude update`.
2. In this folder, run `npm install`.
3. Run `npm run dev` and open http://localhost:3000.

To see how a game flows without using any of your plan, set **Who plays** to **Practice players**. They make random moves.

## What you decide

- **Setup:** the seats, characters, Demon bluffs and each player's personality. Or deal at random.
- **Night:** who dies, and what each player learns. The app drafts the true answer and warns you when a player is drunk or poisoned.
- **Day:** Virgin and Slayer rulings, the execution, and whether the game is over.

At any point you can pause, message a player privately, announce something to the town, or change the Grimoire. Each player has a color, and you can filter the log to messages to or from chosen players. The log shows every private chat and the short notes players write to you about who they suspect and what they plan.

## Usage

- Turns count against your Claude plan's normal limits. The app never passes an `ANTHROPIC_API_KEY` to the players, because that would bill the key instead.
- If you have turned on paid extra usage for your Claude account, turns past your plan's limit can be charged to it.
- A day with 7 players takes roughly 75 turns at the default settings. The game pauses after 100 turns until you raise the limit in **Settings**.
- The dollar figure at the top is what the same tokens would cost on the API. It is not a charge.
- If you reach your plan's limit, the game pauses. Press **Resume** when the limit resets.

## How secrets stay secret

Each player is a separate Claude Code session with no tools, files or connectors. It only receives what the game sends it: the rules, its own character, public events, and private messages addressed to it. Claude Code itself adds today's date and the email of the signed-in account, which it has no setting to turn off. Older versions also add the app's folder path and the Windows version (2.1.337 does, 2.1.358 doesn't). The Storyteller page shows everything, so it only answers to this computer.

Games are saved in `data/`, so you can close the app and carry on later.

## Working on the code

- `shared/`: types, setup rules, and the instructions and role tips players get
- `server/engine.ts`: the game itself
- `server/claude.ts`: how a player's turn runs in Claude Code
- `src/`: the Storyteller page

Run `npm test` and `npm run lint`. If `claude` is installed somewhere unusual, set `CLAUDE_PATH` to it.
