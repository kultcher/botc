import { ReactNode, useState } from 'react';
import { GameState, Hold, HoldAnswer } from '../../shared/types';
import { cn } from '../lib/utils';
import { colorOf, richText } from './names';
import { Button, inputClass } from './ui';

interface Props<K extends Hold['kind']> {
  hold: Extract<Hold, { kind: K }>;
  game: GameState;
  answer: (answer: HoldAnswer) => void;
}

const nameIn = (game: GameState) => (id: string) => game.players.find(p => p.id === id)?.name || '?';

const Title = ({ children }: { children: ReactNode }) => <h2 className="font-serif text-lg font-bold text-slate-100">{children}</h2>;

function Deaths({ hold, game, answer }: Props<'deaths'>) {
  const [ids, setIds] = useState(hold.suggested);
  const name = nameIn(game);
  const rich = richText(game.players);
  return (
    <>
      <Title>Who dies tonight?</Title>
      <ul className="text-sm text-slate-300">
        {hold.choices.map(c => <li key={c.playerId}>{rich(`${name(c.playerId)} (${c.role}) chose ${c.chose.map(name).join(' and ')}.`)}</li>)}
      </ul>
      {hold.note && <p className="text-sm text-amber-300">{rich(hold.note)}</p>}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {game.players.filter(p => p.isAlive).map(p => (
          <label key={p.id} className="flex items-center gap-1.5 text-sm text-slate-200">
            <input
              type="checkbox" className="accent-rose-600" checked={ids.includes(p.id)}
              onChange={e => setIds(e.target.checked ? [...ids, p.id] : ids.filter(id => id !== p.id))}
            />
            <b style={{ color: colorOf(game.players, p.id) }}>{p.name}</b>
          </label>
        ))}
      </div>
      <Button primary onClick={() => answer({ kind: 'deaths', ids })}>{ids.length ? `Kill ${ids.map(name).join(' and ')}` : 'Nobody dies'}</Button>
    </>
  );
}

function NightInfo({ hold, game, answer }: Props<'nightInfo'>) {
  const [texts, setTexts] = useState(() => Object.fromEntries(hold.drafts.map(d => [d.playerId, d.text])));
  const name = nameIn(game);
  const rich = richText(game.players);
  return (
    <>
      <Title>What do they learn tonight?</Title>
      <p className="text-sm text-slate-400">Each draft is the true answer. Change any of them. An empty message is not sent.</p>
      {hold.drafts.map(d => (
        <label key={d.playerId} className="block text-sm text-slate-200">
          {rich(`${name(d.playerId)}, ${d.role}${d.chose.length ? ` (chose ${d.chose.map(name).join(' and ')})` : ''}`)}
          {d.warning && <span className="block text-xs text-amber-300">{d.warning}</span>}
          <textarea
            rows={2} className={`${inputClass} mt-1`} value={texts[d.playerId]}
            onChange={e => setTexts({ ...texts, [d.playerId]: e.target.value })}
          />
        </label>
      ))}
      <Button primary onClick={() => answer({ kind: 'nightInfo', texts })}>Send and start the day</Button>
    </>
  );
}

function Ruling({ hold, game, answer }: Props<'virgin' | 'slayer'>) {
  const name = nameIn(game);
  const rich = richText(game.players);
  const [title, yes, no] = hold.kind === 'virgin'
    ? [`${name(hold.nominator)} nominated the Virgin, ${name(hold.nominee)}`, `Execute ${name(hold.nominator)}`, 'No effect, go to the vote']
    : [`${name(hold.shooter)} claims Slayer and shoots ${name(hold.target)}`, `${name(hold.target)} dies`, 'Nothing happens'];
  return (
    <>
      <Title>{rich(title)}</Title>
      <p className="text-sm text-amber-300">{rich(hold.note)}</p>
      <div className="flex flex-wrap gap-2">
        <Button primary={hold.suggested} onClick={() => answer({ kind: hold.kind, yes: true })}>{yes}</Button>
        <Button primary={!hold.suggested} onClick={() => answer({ kind: hold.kind, yes: false })}>{no}</Button>
      </div>
    </>
  );
}

function Execution({ hold, game, answer }: Props<'execution'>) {
  const [id, setId] = useState(hold.suggested);
  return (
    <>
      <Title>The day is ending</Title>
      <p className="text-sm text-slate-300">{richText(game.players)(hold.note)}</p>
      <div className="flex flex-wrap gap-2">
        <select className={cn(inputClass, 'w-auto')} aria-label="Who is executed" value={id} onChange={e => setId(e.target.value)}>
          <option value="">Nobody</option>
          {game.players.map(p => <option key={p.id} value={p.id}>{p.name} ({p.character})</option>)}
        </select>
        <Button primary onClick={() => answer({ kind: 'execution', ids: id ? [id] : [] })}>
          {id ? `Execute ${nameIn(game)(id)}` : 'No execution'}, then nightfall
        </Button>
      </div>
    </>
  );
}

function Win({ hold, answer }: Props<'win'>) {
  return (
    <>
      <Title>{hold.winner} should win</Title>
      <p className="text-sm text-slate-300">{hold.note}</p>
      <div className="flex flex-wrap gap-2">
        <Button primary onClick={() => answer({ kind: 'win', winner: hold.winner })}>End the game, {hold.winner} wins</Button>
        <Button onClick={() => answer({ kind: 'win', winner: '' })}>Keep playing</Button>
      </div>
    </>
  );
}

/** The decision the game is waiting for. */
export function HoldPanel({ hold, ...rest }: { hold: Hold; game: GameState; answer: (answer: HoldAnswer) => void }) {
  return (
    <section aria-label="Your decision" className="max-h-[55vh] space-y-3 overflow-y-auto border-t-2 border-rose-600 bg-slate-900 p-4">
      {hold.kind === 'deaths' && <Deaths hold={hold} {...rest} />}
      {hold.kind === 'nightInfo' && <NightInfo hold={hold} {...rest} />}
      {(hold.kind === 'virgin' || hold.kind === 'slayer') && <Ruling hold={hold} {...rest} />}
      {hold.kind === 'execution' && <Execution hold={hold} {...rest} />}
      {hold.kind === 'win' && <Win hold={hold} {...rest} />}
    </section>
  );
}
