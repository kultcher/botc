import { Fragment, useEffect, useRef, useState } from 'react';
import { EntryKind, GameState, LogEntry } from '../../shared/types';
import { cn } from '../lib/utils';

const FILTERS: { label: string; kinds: EntryKind[] }[] = [
  { label: 'Everything', kinds: [] },
  { label: 'Public', kinds: ['public', 'system'] },
  { label: 'Private chats', kinds: ['whisper'] },
  { label: 'Notes to you', kinds: ['note'] },
  { label: 'Storyteller', kinds: ['storyteller', 'night', 'question', 'unheard'] },
];

const STYLES: Record<EntryKind, string> = {
  system: 'text-slate-400',
  public: 'text-slate-100',
  whisper: 'border-l-2 border-violet-500 pl-3 text-violet-100',
  storyteller: 'border-l-2 border-amber-500 pl-3 text-amber-100',
  night: 'border-l-2 border-indigo-500 pl-3 text-indigo-200',
  note: 'border-l-2 border-slate-700 pl-3 italic text-slate-400',
  unheard: 'border-l-2 border-slate-700 pl-3 text-slate-400',
  question: 'border-l-2 border-amber-500 pl-3 text-amber-300',
};

export function Entry({ entry, nameOf }: { entry: LogEntry; nameOf: (id: string) => string }) {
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
    <li className={cn('whitespace-pre-wrap text-sm leading-relaxed', STYLES[entry.kind])}>
      {headings[entry.kind] && <span className="block text-xs font-semibold not-italic text-slate-400">{headings[entry.kind]}</span>}
      {entry.text}
    </li>
  );
}

export function Feed({ game }: { game: GameState }) {
  const [filter, setFilter] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const { kinds } = FILTERS[filter];
  const entries = game.log.filter(entry => !kinds.length || kinds.includes(entry.kind));
  const nameOf = (id: string) => game.players.find(p => p.id === id)?.name || '?';

  // Follow the game, unless the reader has scrolled back.
  useEffect(() => {
    if (atEnd.current) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [entries.length, filter, game.hold]);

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
      <div
        ref={list}
        className="min-h-0 flex-1 overflow-y-auto p-4"
        onScroll={e => (atEnd.current = e.currentTarget.scrollHeight - e.currentTarget.scrollTop - e.currentTarget.clientHeight < 40)}
      >
        <ol className="mx-auto max-w-3xl space-y-3">
          {entries.map((entry, i) => (
            <Fragment key={entry.id}>
              {entry.tag !== entries[i - 1]?.tag && <li className="border-b border-slate-800 pb-1 pt-4 font-serif text-lg text-slate-300">{entry.tag}</li>}
              <Entry entry={entry} nameOf={nameOf} />
            </Fragment>
          ))}
          {!entries.length && <li className="text-sm text-slate-400">Nothing here yet.</li>}
        </ol>
      </div>
    </section>
  );
}
