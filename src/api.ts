import { useEffect, useState } from 'react';
import { GameState } from '../shared/types';

export async function send(command: string, body: object = {}) {
  const res = await fetch(`/api/${command}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'The app did not accept that.');
}

/** The live game, as the server reports it. */
export function useGame() {
  const [game, setGame] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(true);

  useEffect(() => {
    const events = new EventSource('/api/events');
    events.onmessage = event => {
      setGame(JSON.parse(event.data));
      setConnected(true);
    };
    events.onerror = () => setConnected(false);
    return () => events.close();
  }, []);

  return { game, connected };
}
