import { Player } from '../types';
import { cn } from '../lib/utils';
import { Skull, User, Ghost, Vote } from 'lucide-react';

interface PlayerListProps {
  players: Player[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onUpdatePlayer: (player: Player) => void;
  onInitiateVote: (playerId: string) => void;
}

export default function PlayerList({ players, selectedId, onSelect, onUpdatePlayer, onInitiateVote }: PlayerListProps) {
  return (
    <div className="space-y-3">
      {players.map((player) => (
        <div 
          key={player.id}
          className={cn(
            "p-3 rounded-lg border transition-all cursor-pointer relative",
            selectedId === player.id 
              ? "bg-slate-800 border-rose-500/50" 
              : "bg-slate-900 border-slate-800 hover:border-slate-700",
            !player.isAlive && "opacity-60 grayscale"
          )}
          onClick={() => onSelect(player.id)}
        >
          <div className="flex justify-between items-start mb-1">
            <div className="flex items-center gap-2 flex-1 mr-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdatePlayer({ ...player, alignment: player.alignment === 'Good' ? 'Evil' : 'Good' });
                }}
                className="p-1 -ml-1 rounded hover:bg-slate-700/50 transition-colors cursor-pointer text-slate-500 hover:text-slate-300"
                title={`Alignment: ${player.alignment} (Click to toggle)`}
              >
                <User size={14} className={player.alignment === 'Evil' ? 'text-rose-500 shrink-0' : 'text-blue-400 shrink-0'} />
              </button>
              <input
                type="text"
                className="bg-transparent font-semibold text-slate-200 border-none outline-none w-full focus:ring-1 ring-slate-700 rounded px-1 -ml-1 transition-colors hover:bg-slate-800/50 focus:bg-slate-800"
                value={player.name}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onUpdatePlayer({ ...player, name: e.target.value })}
              />
            </div>
            
            <div className="flex gap-2 shrink-0">
              <button
                className="text-slate-500 hover:text-amber-300 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onInitiateVote(player.id);
                }}
                title={`Initiate vote on ${player.name}`}
              >
                <Vote size={16} />
              </button>

              <button 
                className="text-slate-500 hover:text-slate-300 transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdatePlayer({ ...player, isAlive: !player.isAlive });
                }}
                title={player.isAlive ? "Kill Player" : "Revive Player"}
              >
                <Skull size={16} className={!player.isAlive ? "text-rose-400" : ""} />
              </button>
              
              {!player.isAlive && (
                <button
                  className="text-slate-500 hover:text-slate-300 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdatePlayer({ ...player, hasGhostVote: !player.hasGhostVote });
                  }}
                  title="Toggle Ghost Vote"
                >
                  <Ghost size={16} className={player.hasGhostVote ? "text-cyan-400" : "text-slate-600"} />
                </button>
              )}
            </div>
          </div>
          
          <div className="mb-2 flex flex-col gap-1">
            <input
              type="text"
              className="bg-transparent text-sm text-amber-500/80 font-medium border-none outline-none w-full focus:ring-1 ring-slate-700 rounded px-1 -ml-1 transition-colors hover:bg-slate-800/50 focus:bg-slate-800"
              value={player.character}
              placeholder="True Role (Grimoire)"
              title="True Role (Grimoire)"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onUpdatePlayer({ ...player, character: e.target.value })}
            />
            <input
              type="text"
              className="bg-transparent text-xs text-slate-400 font-medium border-none outline-none w-full focus:ring-1 ring-slate-700 rounded px-1 -ml-1 transition-colors hover:bg-slate-800/50 focus:bg-slate-800"
              value={player.apparentCharacter || ''}
              placeholder="AI Role (What AI thinks it is)"
              title="AI Apparent Role (The role told to the AI in instructions)"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onUpdatePlayer({ ...player, apparentCharacter: e.target.value })}
            />
          </div>
          
          <textarea
            className="w-full bg-slate-950/50 border border-slate-800 rounded px-2 py-1 text-xs text-slate-400 focus:outline-none focus:border-slate-600 resize-none transition-colors hover:border-slate-700"
            placeholder="Storyteller reminders..."
            value={player.reminders}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onUpdatePlayer({ ...player, reminders: e.target.value })}
            rows={2}
          />
        </div>
      ))}
    </div>
  );
}
