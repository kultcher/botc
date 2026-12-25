import { useState } from 'react';
import { GameState } from '../types';
import { RotateCcw, Save } from 'lucide-react';
import { defaultSystemInstructions } from '../data/defaultInstructions';

interface SystemSettingsPanelProps {
  gameState: GameState;
  onUpdateGameState: (update: Partial<GameState>) => void;
  onResetGame: () => void;
}

export default function SystemSettingsPanel({ gameState, onUpdateGameState, onResetGame }: SystemSettingsPanelProps) {
  const [showConfirm, setShowConfirm] = useState(false);

  return (
    <div className="h-full flex flex-col p-6 bg-slate-950 overflow-hidden">
      <div className="mb-4 flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 font-serif">System Settings</h2>
          <p className="text-slate-400 text-sm">Configure AI instructions and manage game state.</p>
        </div>
        
        <div className="flex items-center gap-2">
          {showConfirm ? (
            <div className="flex items-center gap-2 bg-rose-900/40 p-1 rounded-md border border-rose-500/50 shadow-lg">
              <span className="text-xs text-rose-300 font-medium px-2">Are you sure?</span>
              <button 
                onClick={() => setShowConfirm(false)} 
                className="text-xs px-3 py-1.5 bg-slate-800 text-slate-300 rounded hover:bg-slate-700 transition"
              >
                Cancel
              </button>
              <button 
                onClick={() => { onResetGame(); setShowConfirm(false); }} 
                className="text-xs px-3 py-1.5 bg-rose-600 text-white rounded hover:bg-rose-500 transition shadow-md"
              >
                Confirm Reset
              </button>
            </div>
          ) : (
            <button 
              onClick={() => setShowConfirm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-rose-600/20 text-rose-400 hover:bg-rose-600/30 rounded-md font-medium transition-colors text-sm border border-rose-500/30 shadow-lg"
            >
              <RotateCcw size={16} />
              Reset Game
            </button>
          )}
        </div>
      </div>
      
      <div className="flex-1 bg-slate-900 border border-slate-800 rounded-lg flex flex-col overflow-hidden shadow-xl min-h-0">
        <div className="p-3 bg-slate-800/50 border-b border-slate-800 text-sm font-medium text-slate-300 flex justify-between items-center shrink-0">
          <span>Global AI Prompt Instructions</span>
          <span className="text-slate-500 text-xs flex items-center gap-1">
            <Save size={14} /> Auto-saves on edit
          </span>
        </div>
        
        <textarea
          className="flex-1 w-full bg-slate-950 p-4 text-slate-300 text-sm font-mono leading-relaxed resize-none focus:outline-none focus:ring-1 focus:ring-rose-500/50 overflow-y-auto"
          value={gameState.systemInstructions || defaultSystemInstructions}
          onChange={(e) => onUpdateGameState({ systemInstructions: e.target.value })}
          placeholder="Enter system instructions here..."
        />
      </div>
    </div>
  );
}
