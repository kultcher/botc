import fs from 'node:fs';
import path from 'node:path';
import { GameState } from '../shared/types';

/** Keeps the current game on disk, so closing the app doesn't lose it. */
export class Store {
  private file: string;

  constructor(private dir: string) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'game.json');
  }

  load(): GameState | null {
    return fs.existsSync(this.file) ? JSON.parse(fs.readFileSync(this.file, 'utf8')) : null;
  }

  save(state: GameState) {
    // Write beside the file and swap, so a crash can't leave half a game behind.
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(state));
    fs.renameSync(`${this.file}.tmp`, this.file);
  }

  archive(state: GameState) {
    if (state.phase === 'Setup') return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.writeFileSync(path.join(this.dir, `game-${stamp}.json`), JSON.stringify(state, null, 2));
  }
}
