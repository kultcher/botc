import { ReactNode } from 'react';
import { Player } from '../../shared/types';
import { highlighter } from '../lib/highlight';

/** One color per seat, for up to 10 players. Neighbors get clearly different ones. */
const COLORS = ['#f472b6', '#facc15', '#22d3ee', '#fb923c', '#a78bfa', '#60a5fa', '#4ade80', '#f87171', '#e7c9a0', '#bef264'];

export const colorOf = (players: Player[], id: string): string | undefined => COLORS[players.findIndex(p => p.id === id)];

/** Returns a function that shows text with player names in their own color, and names and roles in bold. */
export function richText(players: Player[]): (text: string) => ReactNode {
  const split = highlighter(players.map(p => p.name));
  return text => split(text).map((part, i) => {
    if (part.seat !== undefined) return <b key={i} className="font-bold" style={{ color: COLORS[part.seat] }}>{part.text}</b>;
    return part.role ? <b key={i} className="font-bold">{part.text}</b> : part.text;
  });
}
