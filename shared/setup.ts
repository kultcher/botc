import { GameSetup, PlayerSetup, Settings } from './types';
import { roleTypeByRole, RoleType } from './roleTips';
import { defaultSystemInstructions } from './instructions';

export const MIN_PLAYERS = 7;
export const MAX_PLAYERS = 10;

export const TEAM_COUNTS: Record<number, Record<RoleType, number>> = {
  7: { townsfolk: 5, outsider: 0, minion: 1, demon: 1 },
  8: { townsfolk: 5, outsider: 1, minion: 1, demon: 1 },
  9: { townsfolk: 5, outsider: 2, minion: 1, demon: 1 },
  10: { townsfolk: 7, outsider: 0, minion: 2, demon: 1 },
};

const DEFAULT_NAMES = ['Alice', 'Bob', 'Charlie', 'Dave', 'Eve', 'Frank', 'Grace', 'Harry', 'Iris', 'Jules'];

const titleCase = (role: string) => role.replace(/\b[a-z]/g, letter => letter.toUpperCase());

export const rolesOfType = (type: RoleType) =>
  Object.keys(roleTypeByRole).filter(role => roleTypeByRole[role] === type).map(titleCase);

export const ALL_ROLES = Object.keys(roleTypeByRole).map(titleCase);

export const typeOf = (role: string): RoleType | undefined => roleTypeByRole[role.toLowerCase()];

export const alignmentOf = (role: string) => {
  const type = typeOf(role);
  return type === 'minion' || type === 'demon' ? 'Evil' : 'Good';
};

export const defaultSettings: Settings = {
  backend: 'claude',
  model: 'sonnet',
  effort: 'medium',
  chatRounds: 2,
  commentRounds: 1,
  maxNominations: 3,
  turnLimit: 100,
};

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Deals a legal Trouble Brewing setup, including the Baron's extra Outsiders and the Drunk's false role. */
export function dealRoles(seats: PlayerSetup[], random: () => number = Math.random) {
  const counts = { ...TEAM_COUNTS[seats.length] };
  const minions = shuffle(rolesOfType('minion'), random).slice(0, counts.minion);
  if (minions.includes('Baron')) {
    counts.outsider += 2;
    counts.townsfolk -= 2;
  }
  const outsiders = shuffle(rolesOfType('outsider'), random).slice(0, counts.outsider);
  const townsfolk = shuffle(rolesOfType('townsfolk'), random);
  const inPlay = townsfolk.splice(0, counts.townsfolk);
  const drunkThinks = outsiders.includes('Drunk') ? townsfolk.shift()! : '';
  const roles = shuffle([...inPlay, ...outsiders, ...minions, ...rolesOfType('demon')], random);
  const spareOutsiders = rolesOfType('outsider').filter(role => role !== 'Drunk' && !outsiders.includes(role));

  return {
    players: seats.map((seat, i) => ({
      ...seat,
      character: roles[i],
      apparentCharacter: roles[i] === 'Drunk' ? drunkThinks : roles[i],
    })),
    bluffs: shuffle([...townsfolk, ...spareOutsiders], random).slice(0, 3),
  };
}

export const blankSeats = (count: number): PlayerSetup[] =>
  DEFAULT_NAMES.slice(0, count).map(name => ({ name, character: '', apparentCharacter: '', customInstructions: '' }));

export function newSetup(count = MIN_PLAYERS): GameSetup {
  return { ...dealRoles(blankSeats(count)), settings: defaultSettings, instructions: defaultSystemInstructions };
}

export function setupProblem(setup: GameSetup): string {
  const { players } = setup;
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) return `Use ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`;
  const names = players.map(p => p.name.trim().toLowerCase());
  if (names.some(name => !name)) return 'Every player needs a name.';
  if (new Set(names).size !== names.length) return 'Player names must be different.';
  if (players.some(p => !typeOf(p.character) || !typeOf(p.apparentCharacter))) return 'Every player needs a character.';
  if (players.some(p => p.apparentCharacter === 'Drunk')) return 'The Drunk must believe they are a Townsfolk character.';
  if (players.filter(p => p.character === 'Imp').length !== 1) return 'The game needs exactly one Imp.';
  return '';
}
