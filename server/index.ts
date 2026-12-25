import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { claudeBackend } from './claude';
import { Game } from './engine';
import { practiceBackend } from './practice';
import { Store } from './store';
import { upgradeGame } from './upgrade';

const PORT = Number(process.env.PORT || 3000);
const dataDir = path.resolve(process.env.BOTC_DATA || 'data');

const store = new Store(dataDir);
const listeners = new Set<express.Response>();
let scheduled = false;

/** Saves and sends the latest state, at most once every 100 ms. */
function publish() {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    try {
      store.save(game.state);
    } catch (error) {
      // Sync and antivirus programs can hold the file for a moment. The game carries on in memory.
      console.error(`Could not save the game, trying again: ${(error as Error).message}`);
      setTimeout(publish, 1000);
    }
    const event = `data: ${JSON.stringify(game.state)}\n\n`;
    listeners.forEach(res => res.write(event));
  }, 100);
}

const game = new Game(upgradeGame(store.load()), { claude: claudeBackend(dataDir), practice: practiceBackend() }, publish);

const commands: Record<string, (body: any) => unknown> = {
  start: body => game.start(body.setup),
  newGame: body => {
    const finished = game.state;
    game.newGame(body.setup);
    store.archive(finished);
  },
  pause: () => game.pause(),
  resume: () => game.resume(),
  answer: body => game.answer(body.answer),
  announce: body => game.announceFromStoryteller(body.text),
  message: body => {
    if (!body.wantReply) return game.message(body.playerId, body.text, false);
    // The player's answer arrives through the event stream, so don't hold the request open for it.
    void game.message(body.playerId, body.text, true).catch(error => console.error(error));
  },
  editPlayer: body => game.editPlayer(body.playerId, body.patch),
  editSettings: body => game.editSettings(body.patch),
};

const app = express();

// The page shows every secret in the game, so only answer to this computer's own address.
app.use((req, res, next) => {
  if (['localhost', '127.0.0.1'].includes(req.hostname)) return next();
  res.status(403).end();
});
app.use(express.json({ limit: '1mb' }));

app.get('/api/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  res.write(`data: ${JSON.stringify(game.state)}\n\n`);
  listeners.add(res);
  req.on('close', () => listeners.delete(res));
});

app.post('/api/:command', async (req, res) => {
  const command = Object.hasOwn(commands, req.params.command) ? commands[req.params.command] : null;
  if (!req.is('json')) return void res.status(415).end();
  if (!command) return void res.status(404).json({ error: 'Unknown command.' });
  try {
    await command(req.body || {});
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

const vite = await createViteServer({ server: { middlewareMode: true, hmr: { port: PORT + 1 } }, appType: 'spa' });
app.use(vite.middlewares);

app.listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT}`)).on('error', (error: NodeJS.ErrnoException) => {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${PORT} is in use. The app may already be open at http://localhost:${PORT}. To use another port, set PORT.`
    : error);
  process.exit(1);
});
