import { randomUUID } from 'node:crypto';
import { Backend } from './backend';

const LINES = [
  'I have some information, but I would like to hear from others first.',
  'I am a good player with a first-night role. Who else has something to share?',
  'Two of these claims cannot both be true.',
  'I would rather execute someone today than learn nothing.',
];

/** Players that make random legal moves, for trying the app without using any Claude usage. */
export function practiceBackend(delayMs = 400, random: () => number = Math.random): Backend {
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];

  return async ({ sessionId, hint }) => {
    await new Promise(resolve => setTimeout(resolve, delayMs));
    const options = [...hint.options];
    const target: string[] = [];
    const optional = hint.kind === 'chat' || hint.kind === 'nominate';
    if (!optional || random() < 0.5) {
      while (target.length < hint.count && options.length) {
        target.push(options.splice(Math.floor(random() * options.length), 1)[0]);
      }
    }
    return {
      text: JSON.stringify({
        thoughts: `(practice) My choice is ${target.join(', ') || 'nobody'}.`,
        message: pick(LINES),
        target,
        vote: hint.kind === 'vote' ? (random() < 0.55 ? 'YES' : 'NO') : '',
        conviction: 1 + Math.floor(random() * 10),
      }),
      sessionId: sessionId || randomUUID(),
      inputTokens: 0,
      cachedTokens: 0,
      outputTokens: 0,
      sessionCostUsd: 0,
    };
  };
}
