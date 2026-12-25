import { GameState } from '../../shared/types';
import { cn } from '../lib/utils';
import { colorOf, roleColor } from './names';

export function TownCircle({ game, selected, onSelect }: { game: GameState; selected: string; onSelect: (id: string) => void }) {
  const { players } = game;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-sm">
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={cn('font-serif text-xl font-bold', game.phase === 'Night' ? 'text-indigo-300' : 'text-amber-300')}>
          {game.phase === 'Over' ? `${game.winner} wins` : `${game.phase} ${game.dayNumber}`}
        </span>
        <span className="max-w-28 text-xs text-slate-400">{game.subPhase}</span>
      </div>
      {players.map((p, i) => {
        const angle = (i / players.length) * 2 * Math.PI - Math.PI / 2;
        const marks = [p.poisoned && 'poisoned', p.protected && 'safe', !p.isAlive && (p.hasGhostVote ? 'ghost vote' : 'no vote')];
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={selected === p.id}
            onClick={() => onSelect(p.id)}
            style={{ left: `${50 + 39 * Math.cos(angle)}%`, top: `${50 + 39 * Math.sin(angle)}%` }}
            className={cn(
              'absolute flex size-[21%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 bg-slate-900 p-1 text-center transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-rose-400',
              p.alignment === 'Evil' ? 'border-rose-700' : 'border-sky-800',
              selected === p.id && 'bg-slate-700 hover:bg-slate-700',
              !p.isAlive && 'border-dashed opacity-60',
              p.thinking && 'animate-pulse border-amber-400',
            )}
          >
            <span className={cn('max-w-full truncate text-xs font-bold', !p.isAlive && 'line-through')} style={{ color: colorOf(players, p.id) }}>{p.name}</span>
            <span className="text-[10px] font-bold leading-tight" style={{ color: roleColor(p.character) }}>{p.character}</span>
            <span className="text-[10px] leading-tight text-violet-300">{marks.filter(Boolean).join(', ')}</span>
          </button>
        );
      })}
    </div>
  );
}
