import { GameState, LogEntry, Player } from '../shared/types';
import { welcome } from './engine';

/** Wording from earlier versions that asked players for their reasoning, which Claude's safeguards refuse. */
const REWORDED: [string, string][] = [
  ['if so, the reasoning.', 'if so, your case against them.'],
  ["the accuser's reasoning is read", "the accuser's case is read"],
  ['talk and reason normally', 'talk and take part normally'],
  ['{"thoughts": ""', '{"note": ""'],
  ['private chat contents, or private reasoning in "message"', 'or private chat contents in "message"'],
];
const NOTE_LINE = '- note: A short update for the Storyteller, who is watching the game: who you suspect, what you are claiming to be, and what you plan to do next. One to three sentences. No other player ever sees it. Leave it empty if nothing has changed.';

/**
 * Brings a game saved by the version that asked for "thoughts" up to date. Its players' sessions
 * hold those requests, so each player starts a fresh one with a recap of what they already know.
 */
export function upgradeGame(state: GameState | null): GameState | null {
  if (!state || !/^- thoughts:/m.test(state.instructions)) return state;

  state.instructions = REWORDED
    .reduce((text, [from, to]) => text.replace(from, to), state.instructions)
    .replace(/^- thoughts:.*$/m, () => NOTE_LINE);
  state.error = '';
  state.log.forEach(entry => {
    if ((entry.kind as string) === 'thought') entry.kind = 'note';
  });
  state.players.filter(p => p.sessionId).forEach(p => {
    p.inbox = [welcome(p, state.players), ...state.log.flatMap(entry => recall(entry, p, state.players))];
    p.sessionId = '';
    p.costUsd = 0;
  });
  return state;
}

/** A log entry as this player knew it, or nothing if they didn't. */
function recall(entry: LogEntry, player: Player, players: Player[]): string[] {
  const { kind, from, to, text } = entry;
  const name = (id: string) => players.find(p => p.id === id)?.name;
  const mine = from === player.id;
  switch (kind) {
    case 'system': return [`TOWN: ${text}`];
    case 'public': return [mine ? `You said publicly: "${text}"` : `${name(from)} says publicly: "${text}"`];
    case 'whisper':
      if (mine) return [`You told ${name(to[0])} privately: "${text}"`];
      return to.includes(player.id) ? [`Private message from ${name(from)}: "${text}"`] : [];
    case 'storyteller':
      if (mine) return [`You told the Storyteller privately: "${text}"`];
      return to.includes(player.id) ? [`The Storyteller tells you privately: ${text}`] : [];
    case 'question': return mine ? [`You asked the Storyteller: "${text}"`] : [];
    case 'night': return mine ? [`Your night choice: ${text}`] : [];
    case 'note':
    case 'unheard': return [];
  }
}
