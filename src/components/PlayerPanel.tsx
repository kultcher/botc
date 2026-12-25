import { useState } from 'react';
import { Send } from 'lucide-react';
import { GameState, Player } from '../../shared/types';
import { ALL_ROLES } from '../../shared/setup';
import { Entry } from './Feed';
import { colorOf, richText } from './names';
import { Button, Field, inputClass } from './ui';

interface Props {
  game: GameState;
  player: Player;
  run: (command: string, body?: object) => void;
}

export function PlayerPanel({ game, player, run }: Props) {
  const [text, setText] = useState('');
  const [reminders, setReminders] = useState(player.reminders);
  const edit = (patch: Partial<Player>) => run('editPlayer', { playerId: player.id, patch });
  const message = (wantReply: boolean) => {
    run('message', { playerId: player.id, text, wantReply });
    setText('');
  };
  const rich = richText(game.players);
  const entries = game.log.filter(e => e.from === player.id || e.to.includes(player.id)).reverse();

  const flag = (key: 'isAlive' | 'hasGhostVote' | 'poisoned' | 'protected' | 'redHerring', label: string) => (
    <label className="flex items-center gap-1.5 text-sm text-slate-200">
      <input type="checkbox" className="accent-rose-600" checked={player[key]} onChange={e => edit({ [key]: e.target.checked })} /> {label}
    </label>
  );
  const role = (key: 'character' | 'apparentCharacter', label: string) => (
    <Field label={label}>
      <select className={inputClass} value={player[key]} onChange={e => edit({ [key]: e.target.value })}>
        {ALL_ROLES.map(name => <option key={name}>{name}</option>)}
      </select>
    </Field>
  );

  return (
    <div className="space-y-4">
      <h2 className="font-serif text-lg font-bold" style={{ color: colorOf(game.players, player.id) }}>{player.name}</h2>

      <div className="space-y-2">
        <textarea
          rows={2} className={inputClass} value={text} onChange={e => setText(e.target.value)}
          aria-label={`Private message to ${player.name}`} placeholder={`Private message to ${player.name}`}
        />
        <div className="flex flex-wrap gap-2">
          <Button disabled={!text.trim()} onClick={() => message(false)}><Send size={14} /> Send</Button>
          <Button disabled={!text.trim() || game.phase === 'Over'} onClick={() => message(true)}>Send and get a reply</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {flag('isAlive', 'Alive')}
        {!player.isAlive && flag('hasGhostVote', 'Ghost vote')}
        {flag('poisoned', 'Poisoned')}
        {flag('protected', 'Protected')}
        {flag('redHerring', 'Red herring')}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {role('character', 'Character')}
        {role('apparentCharacter', 'Believes they are')}
      </div>
      <p className="text-xs text-slate-400">Players aren't told about changes here. Send them a message if they should know.</p>
      <Field label="Your notes">
        <textarea rows={2} className={inputClass} value={reminders} onChange={e => setReminders(e.target.value)} onBlur={() => edit({ reminders })} />
      </Field>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-300">What {rich(player.name)} said, noted and heard, newest first</h3>
        <ol className="space-y-3">{entries.map(entry => <Entry key={entry.id} entry={entry} players={game.players} rich={rich} />)}</ol>
      </div>
    </div>
  );
}
