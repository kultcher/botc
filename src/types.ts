export type Phase = 'Day' | 'Night';
export type SubPhase = 'Night Actions' | 'Private Chat' | 'Public Comment' | 'Nominations';
export type Alignment = 'Good' | 'Evil' | 'Unknown';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
}

export interface Player {
  id: string;
  name: string;
  character: string;
  apparentCharacter: string;
  alignment: Alignment;
  isAlive: boolean;
  hasGhostVote: boolean;
  reminders: string;
  customInstructions: string;
  history: ChatMessage[];
}

export interface ActiveVote {
  nomineeId: string;
  nomineeName: string;
  yesVotes: number;
  responses: Record<string, 'YES' | 'NO'>;
}

export interface GameState {
  phase: Phase;
  subPhase: SubPhase;
  dayNumber: number;
  publicLog: string;
  systemInstructions: string;
  activeVote: ActiveVote | null;
}
