import { useLayoutEffect, useRef } from 'react';
import { GameState } from '../types';
import { Save } from 'lucide-react';

interface PublicLogPanelProps {
  gameState: GameState;
  onUpdateGameState: (update: Partial<GameState>) => void;
  scrollPosition: number | null;
  onUpdateScrollPosition: (scrollTop: number) => void;
}

export default function PublicLogPanel({ gameState, onUpdateGameState, scrollPosition, onUpdateScrollPosition }: PublicLogPanelProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.scrollTop = scrollPosition ?? textarea.scrollHeight;
  }, []);

  return (
    <div className="h-full flex flex-col p-6 bg-slate-950">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 font-serif">Town Square</h2>
          <p className="text-slate-400 text-sm">The public log is visible to all players.</p>
        </div>
      </div>
      
      <div className="flex-1 bg-slate-900 border border-slate-800 rounded-lg flex flex-col overflow-hidden shadow-xl">
        <div className="p-3 bg-slate-800/50 border-b border-slate-800 text-sm font-medium text-slate-300 flex justify-between items-center">
          <span>Running Log</span>
          <span className="text-slate-500 text-xs flex items-center gap-1">
            <Save size={14} /> Auto-saves on edit
          </span>
        </div>
        
        <textarea
          ref={textareaRef}
          className="flex-1 w-full bg-transparent p-4 text-slate-300 resize-none focus:outline-none focus:ring-1 focus:ring-rose-500/50"
          value={gameState.publicLog}
          onScroll={(e) => onUpdateScrollPosition(e.currentTarget.scrollTop)}
          onChange={(e) => onUpdateGameState({ publicLog: e.target.value })}
          placeholder="Enter the public events here. For example:
- Day 1 begins.
- Alice says: 'I am a good player.'
- Bob nominates Charlie.
- Private chats: Alice & Dave, Bob & Eve."
        />
      </div>
    </div>
  );
}
