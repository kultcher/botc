export type Phase = 'Setup' | 'Night' | 'Day' | 'Over';
export type Alignment = 'Good' | 'Evil';

export interface PlayerSetup {
  name: string;
  /** What the player really is. */
  character: string;
  /** What the player believes they are. Differs from `character` for the Drunk. */
  apparentCharacter: string;
  customInstructions: string;
}

export interface Player extends PlayerSetup {
  id: string;
  alignment: Alignment;
  isAlive: boolean;
  /** Dead players keep one vote until they spend it on a YES. */
  hasGhostVote: boolean;
  poisoned: boolean;
  protected: boolean;
  redHerring: boolean;
  /** The Virgin's ability has been used up. */
  virginSpent: boolean;
  shotUsed: boolean;
  /** Who this player chose tonight, by player id. */
  nightChoice: string[];
  reminders: string;
  /** Messages the player has not been shown yet. */
  inbox: string[];
  /** Claude Code session that holds this player's memory. Empty until their first turn. */
  sessionId: string;
  thinking: boolean;
  /** API-equivalent cost of this player's session so far. */
  costUsd: number;
}

export interface Settings {
  backend: 'claude' | 'practice';
  model: string;
  effort: 'low' | 'medium' | 'high';
  /** Rounds of private chats per day. */
  chatRounds: number;
  commentRounds: number;
  maxNominations: number;
  /** The game pauses when it has made this many player turns. 0 means no limit. */
  turnLimit: number;
}

export type EntryKind = 'public' | 'system' | 'whisper' | 'storyteller' | 'note' | 'question' | 'night' | 'unheard';

export interface LogEntry {
  id: number;
  tag: string;
  kind: EntryKind;
  /** Player id, or '' for the Storyteller or the town. */
  from: string;
  /** Player ids who saw this. Empty means everyone for public and system entries. */
  to: string[];
  text: string;
}

export interface NightDraft {
  playerId: string;
  role: string;
  chose: string[];
  text: string;
  /** Why the truthful answer may not be the right one to give. */
  warning: string;
}

/** A point where the game waits for the Storyteller. */
export type Hold =
  | { kind: 'deaths'; choices: { playerId: string; role: string; chose: string[] }[]; suggested: string[]; note: string }
  | { kind: 'nightInfo'; drafts: NightDraft[] }
  | { kind: 'virgin'; nominator: string; nominee: string; suggested: boolean; note: string }
  | { kind: 'slayer'; shooter: string; target: string; suggested: boolean; note: string }
  | { kind: 'execution'; suggested: string; note: string }
  | { kind: 'win'; winner: Alignment; note: string };

export type HoldAnswer =
  | { kind: 'deaths' | 'execution'; ids: string[] }
  | { kind: 'nightInfo'; texts: Record<string, string> }
  | { kind: 'virgin' | 'slayer'; yes: boolean }
  | { kind: 'win'; winner: Alignment | '' };

/** One unit of the game. The queue of steps is saved, so a restart picks up where it stopped. */
export type Step = { answers?: Record<string, PlayerReply> } & (
  | { t: 'nightStart' }
  | { t: 'nightChoices' }
  | { t: 'deaths' }
  | { t: 'ravenkeeper'; id: string; dead: string[] }
  | { t: 'nightInfo'; dead: string[] }
  | { t: 'dawn'; dead: string[] }
  | { t: 'winCheck'; executed?: string; dusk?: boolean }
  | { t: 'chatAsk'; round: number }
  | { t: 'chats'; pairs: ChatPair[] }
  | { t: 'comments'; order: string[] }
  | { t: 'nominations'; round: number }
  | { t: 'slayer'; shooter: string; target: string }
  | { t: 'nominate'; nominator: string; nominee: string; accusation: string; round: number }
  | { t: 'defense'; nominee: string; round: number }
  | { t: 'vote'; nominee: string; round: number }
  | { t: 'execution' }
);

export interface ChatPair {
  a: string;
  b: string;
  messages: { from: string; text: string }[];
}

export interface PlayerReply {
  /** A short update for the Storyteller. No player sees it. */
  note: string;
  message: string;
  target: string[];
  vote: '' | 'YES' | 'NO';
  conviction: number;
  slay: string;
  question: string;
}

export interface Usage {
  turns: number;
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  /** What the same tokens would cost on the API. Not a charge on a subscription. */
  apiEquivalentUsd: number;
}

export interface GameState {
  phase: Phase;
  dayNumber: number;
  subPhase: string;
  settings: Settings;
  instructions: string;
  players: Player[];
  bluffs: string[];
  queue: Step[];
  hold: Hold | null;
  running: boolean;
  /** Waiting for player turns already under way before stopping. */
  pausing: boolean;
  error: string;
  log: LogEntry[];
  nominatedToday: string[];
  nominatorsToday: string[];
  block: { id: string; votes: number; tied: boolean } | null;
  executedToday: string;
  winner: Alignment | '';
  usage: Usage;
}

export interface GameSetup {
  players: PlayerSetup[];
  bluffs: string[];
  settings: Settings;
  instructions: string;
}
