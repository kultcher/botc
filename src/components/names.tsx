import { ReactNode } from 'react';
import { alignmentOf } from '../../shared/setup';
import { Player } from '../../shared/types';
import { highlighter } from '../lib/highlight';

/** One color per seat, for up to 10 players. None is close to the blue and red of the roles. */
const COLORS = ['#f9a8d4', '#facc15', '#22d3ee', '#fb923c', '#a78bfa', '#d6b48a', '#4ade80', '#e055f5', '#d9f99d', '#14b8a6'];

export const colorOf = (players: Player[], id: string): string | undefined => COLORS[players.findIndex(p => p.id === id)];

/** Good roles are blue and evil roles are red. */
export const roleColor = (role: string) => (alignmentOf(role) === 'Evil' ? '#ef4444' : '#3b82f6');

/** Returns a function that shows text with names and roles in bold and in their colors. */
export function richText(players: Player[]): (text: string) => ReactNode {
  const split = highlighter(players.map(p => p.name));
  return text => split(text).map((part, i) => {
    if (part.seat !== undefined) return <b key={i} className="font-bold" style={{ color: COLORS[part.seat] }}>{part.text}</b>;
    return part.role ? <b key={i} className="font-bold" style={{ color: roleColor(part.text) }}>{part.text}</b> : part.text;
  });
}
