import { Fragment, ReactNode, useEffect, useRef, useState } from 'react';
import { EntryKind, GameState, LogEntry, Player } from '../../shared/types';
import { cn } from '../lib/utils';
import { colorOf, richText } from './names';

const FILTERS: { label: string; kinds: EntryKind[] }[] = [
  { label: 'Everything', kinds: [] },
  { label: 'Public', kinds: ['public', 'system'] },
  { label: 'Private chats', kinds: ['whisper'] },
  { label: 'Notes to you', kinds: ['note'] },
  { label: 'Storyteller', kinds: ['storyteller', 'night', 'question', 'unheard'] },
];

/** The text itself is in the speaker's color. */
const STYLES: Record<EntryKind, string> = {
  system: 'text-slate-400',
  public: '',
  whisper: 'border-l-2 border-violet-500 pl-3',
  storyteller: 'border-l-2 border-amber-500 pl-3 text-amber-100',
  night: 'border-l-2 border-indigo-500 pl-3',
  note: 'border-l-2 border-slate-700 pl-3 italic',
  unheard: 'border-l-2 border-dashed border-slate-600 pl-3',
  question: 'border-l-2 border-amber-500 pl-3',
};

interface EntryProps {
  entry: LogEntry;
  players: Player[];
  rich: (text: string) => ReactNode;
}

export function Entry({ entry, players, rich }: EntryProps) {
  const nameOf = (id: string) => players.find(p => p.id === id)?.name || '?';
  const speaker = entry.from && nameOf(entry.from);
  const listeners = entry.to.map(nameOf).join(', ');
  const headings: Record<EntryKind, string> = {
    system: '',
    public: speaker,
    whisper: `${speaker} to ${listeners}, privately`,
    storyteller: speaker ? `${speaker} to you` : `You to ${listeners}`,
    night: `${speaker}, at night`,
    note: `${speaker}'s note to you`,
    unheard: `${speaker}, not heard by anyone`,
    question: `${speaker} asks you`,
  };
  return (
    <li className={cn('whitespace-pre-wrap text-sm leading-relaxed', STYLES[entry.kind])} style={{ color: colorOf(players, entry.from) }}>
      {headings[entry.kind] && <span className="block text-xs font-semibold not-italic text-slate-400">{rich(headings[entry.kind])}</span>}
      {rich(entry.text)}
    </li>
  );
}

export function Feed({ game }: { game: GameState }) {
  const [filter, setFilter] = useState(0);
  const [people, setPeople] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const { kinds } = FILTERS[filter];
  const entries = game.log.filter(entry =>
    (!kinds.length || kinds.includes(entry.kind))
    && (!people.length || people.some(id => entry.from === id || entry.to.includes(id))));
  const rich = richText(game.players);

  // Follow the game, unless the reader has scrolled back.
  useEffect(() => {
    if (atEnd.current) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [entries.length, filter, people, game.hold]);

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Game log">
      <div className="flex flex-wrap gap-1 border-b border-slate-800 p-2">
        {FILTERS.map(({ label }, i) => (
          <button
            key={label} type="button" aria-pressed={i === filter} onClick={() => setFilter(i)}
            className={cn('rounded-md px-3 py-1 text-sm', i === filter ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200')}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Only show messages to or from" className="flex flex-wrap items-center gap-1 border-b border-slate-800 px-2 py-1.5">
        <span className="px-1 text-xs text-slate-400">To or from</span>
        {game.players.map(p => {
          const on = people.includes(p.id);
          return (
            <button
              key={p.id} type="button" aria-pressed={on} style={{ color: colorOf(game.players, p.id) }}
              onClick={() => setPeople(on ? people.filter(id => id !== p.id) : [...people, p.id])}
              className={cn('rounded-full border px-2.5 py-0.5 text-xs font-bold', on ? 'border-current bg-slate-800' : 'border-slate-800 hover:border-slate-600')}
            >
              {p.name}
            </button>
          );
        })}
        {people.length > 0 && <button type="button" onClick={() => setPeople([])} className="px-2 py-0.5 text-xs text-slate-300 underline hover:text-white">Show everyone</button>}
      </div>
      <div
        ref={list}
        className="min-h-0 flex-1 overflow-y-auto p-4"
        onScroll={e => (atEnd.current = e.currentTarget.scrollHeight - e.currentTarget.scrollTop - e.currentTarget.clientHeight < 40)}
      >
        <ol className="mx-auto max-w-3xl space-y-3">
          {entries.map((entry, i) => (
            <Fragment key={entry.id}>
              {entry.tag !== entries[i - 1]?.tag && <li className="border-b border-slate-800 pb-1 pt-4 font-serif text-lg text-slate-300">{entry.tag}</li>}
              <Entry entry={entry} players={game.players} rich={rich} />
            </Fragment>
          ))}
          {!entries.length && <li className="text-sm text-slate-400">{people.length ? 'Nothing to or from the chosen players here.' : 'Nothing here yet.'}</li>}
        </ol>
      </div>
    </section>
  );
}
