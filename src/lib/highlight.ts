import { ALL_ROLES } from '../../shared/setup';

export interface Part {
  text: string;
  /** Seat of the player this part names. */
  seat?: number;
  role?: boolean;
}

/** Returns a function that splits text into player names, role names and everything else. */
export function highlighter(names: string[]): (text: string) => Part[] {
  const terms = [...names, ...ALL_ROLES].filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${terms.join('|')})(?![\\p{L}\\p{N}])`, 'u');

  // Splitting on a captured group puts the matches at the odd positions.
  return text => text.split(pattern).flatMap((part, i): Part[] => {
    if (!part) return [];
    if (i % 2 === 0) return [{ text: part }];
    const seat = names.indexOf(part);
    return [seat >= 0 ? { text: part, seat } : { text: part, role: true }];
  });
}
