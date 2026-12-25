import { GameState, NightDraft, Player } from '../shared/types';
import { typeOf } from '../shared/setup';

type Random = () => number;

/** How many players each role points at, and on which nights it acts. */
export const NIGHT_CHOICES: Record<string, { count: number; firstNight: boolean; self: boolean; ask: string }> = {
  Poisoner: { count: 1, firstNight: true, self: true, ask: 'Choose a player to poison tonight and tomorrow day.' },
  Monk: { count: 1, firstNight: false, self: false, ask: 'Choose a player, not yourself, to protect from the Demon tonight.' },
  Imp: { count: 1, firstNight: false, self: true, ask: 'Choose a player to kill tonight. If you choose yourself, a living Minion becomes the Imp.' },
  'Fortune Teller': { count: 2, firstNight: true, self: true, ask: 'Choose 2 players to learn whether either is a Demon.' },
  Butler: { count: 1, firstNight: true, self: false, ask: 'Choose your master, not yourself. Tomorrow you may only vote if they are voting too.' },
};

const pick = <T>(items: T[], random: Random) => items[Math.floor(random() * items.length)];

export const works = (player: Player) => !player.poisoned && player.character === player.apparentCharacter;

/** Who the Imp's attack should kill, before the Storyteller has their say. */
export function suggestDeaths(state: GameState): { suggested: string[]; note: string } {
  const imp = state.players.find(p => p.isAlive && p.character === 'Imp');
  const target = state.players.find(p => p.id === imp?.nightChoice[0]);
  if (!imp || !target) return { suggested: [], note: 'The Imp made no choice.' };
  if (imp.poisoned) return { suggested: [], note: 'The Imp is poisoned, so the attack fails.' };
  if (!target.isAlive) return { suggested: [], note: `${target.name} is already dead.` };
  if (target.protected) return { suggested: [], note: `The Monk is protecting ${target.name}.` };
  if (target.character === 'Soldier' && works(target)) return { suggested: [], note: `${target.name} is the Soldier.` };
  if (target.character === 'Mayor' && works(target)) {
    return { suggested: [target.id], note: `${target.name} is the Mayor. You may have another player die instead.` };
  }
  if (target.id === imp.id) return { suggested: [imp.id], note: 'The Imp chose themselves. A living Minion will become the Imp.' };
  return { suggested: [target.id], note: '' };
}

function pairClue(state: GameState, self: Player, type: 'townsfolk' | 'outsider' | 'minion', random: Random) {
  const real = state.players.filter(p => p.id !== self.id && typeOf(p.character) === type);
  if (!real.length) return type === 'outsider' ? 'There are no Outsiders in play.' : '';
  const subject = pick(real, random);
  const decoy = pick(state.players.filter(p => p.id !== self.id && p.id !== subject.id), random);
  const names = random() < 0.5 ? [subject.name, decoy.name] : [decoy.name, subject.name];
  return `One of ${names[0]} or ${names[1]} is the ${subject.character}.`;
}

function truth(state: GameState, player: Player, dead: string[], random: Random): string {
  const { players } = state;
  const name = (id: string) => players.find(p => p.id === id)?.name || '?';
  const isEvil = (p: Player) => p.alignment === 'Evil';

  switch (player.apparentCharacter) {
    case 'Washerwoman': return pairClue(state, player, 'townsfolk', random);
    case 'Librarian': return pairClue(state, player, 'outsider', random);
    case 'Investigator': return pairClue(state, player, 'minion', random);
    case 'Chef': {
      const pairs = players.filter((p, i) => isEvil(p) && isEvil(players[(i + 1) % players.length])).length;
      return `There ${pairs === 1 ? 'is 1 pair' : `are ${pairs} pairs`} of evil players sitting next to each other.`;
    }
    case 'Empath': {
      const seat = players.indexOf(player);
      const neighbor = (step: number) => {
        for (let i = 1; i < players.length; i++) {
          const p = players[(seat + step * i + players.length * players.length) % players.length];
          if (p.isAlive && !dead.includes(p.id)) return p;
        }
        return player;
      };
      const neighbors = new Set([neighbor(1), neighbor(-1)]);
      return `${[...neighbors].filter(isEvil).length} of your living neighbors are evil.`;
    }
    case 'Fortune Teller': {
      const chosen = players.filter(p => player.nightChoice.includes(p.id));
      if (!chosen.length) return '';
      const yes = chosen.some(p => p.character === 'Imp' || p.redHerring);
      return `${yes ? 'Yes' : 'No'}, ${yes ? 'at least one' : 'neither'} of ${player.nightChoice.map(name).join(' and ')} is a Demon.`;
    }
    case 'Undertaker': {
      const executed = players.find(p => p.id === state.executedToday);
      return executed ? `The player executed today, ${executed.name}, was the ${executed.character}.` : '';
    }
    case 'Spy':
      return `The Grimoire: ${players.map(p => `${p.name} is the ${p.character}${p.character === 'Drunk' ? ` (thinks they are the ${p.apparentCharacter})` : ''}${p.isAlive && !dead.includes(p.id) ? '' : ', dead'}${p.poisoned ? ', poisoned' : ''}`).join('; ')}.`;
    default: return '';
  }
}

const FIRST_NIGHT = ['Washerwoman', 'Librarian', 'Investigator', 'Chef', 'Empath', 'Fortune Teller', 'Spy'];
const OTHER_NIGHTS = ['Undertaker', 'Empath', 'Fortune Teller', 'Spy'];

/** Drafts the truthful message for each player who learns something tonight. The Storyteller edits and sends them. */
export function nightDrafts(state: GameState, dead: string[], random: Random): NightDraft[] {
  const roles = state.dayNumber === 0 ? FIRST_NIGHT : OTHER_NIGHTS;
  const misregisters = state.players.filter(p => ['Recluse', 'Spy'].includes(p.character)).map(p => p.character);

  return state.players
    .filter(p => p.isAlive && !dead.includes(p.id) && roles.includes(p.apparentCharacter))
    .filter(p => p.apparentCharacter !== 'Undertaker' || state.executedToday)
    .sort((a, b) => roles.indexOf(a.apparentCharacter) - roles.indexOf(b.apparentCharacter))
    .map(p => ({
      playerId: p.id,
      role: p.apparentCharacter,
      chose: p.nightChoice,
      text: truth(state, p, dead, random),
      warning: p.character === 'Drunk' ? 'Drunk: you may give false information.'
        : p.poisoned ? 'Poisoned: you may give false information.'
        : misregisters.length && p.character !== 'Spy' ? `The ${misregisters.join(' and the ')} may register differently.`
        : '',
    }));
}
