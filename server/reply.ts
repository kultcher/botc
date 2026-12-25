import { PlayerReply } from '../shared/types';

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** Reads a player's JSON reply. Returns null when there is no usable object in it. */
export function parseReply(raw: string): PlayerReply | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  let data: any;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  const vote = text(data.vote).toUpperCase();
  const target = Array.isArray(data.target) ? data.target : [data.target];
  return {
    thoughts: text(data.thoughts),
    message: text(data.message),
    target: target.map(text).filter(Boolean),
    vote: vote === 'YES' || vote === 'NO' ? vote : '',
    conviction: Number(data.conviction) || 0,
    slay: text(data.slay),
    question: text(data.question),
  };
}
