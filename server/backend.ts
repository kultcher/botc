import { Settings } from '../shared/types';

export interface TurnRequest {
  /** Empty on a player's first turn. */
  sessionId: string;
  instructions: string;
  prompt: string;
  model: string;
  effort: Settings['effort'];
  /** What is being asked, for the practice players, who don't read the prompt. */
  hint: { kind: string; options: string[]; count: number };
}

export interface TurnResult {
  text: string;
  sessionId: string;
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  /** Running total for the whole session, as Claude Code reports it. */
  sessionCostUsd: number;
}

export type Backend = (request: TurnRequest) => Promise<TurnResult>;
