import { useState, useRef, useEffect } from 'react';
import { Player, GameState, ChatMessage } from '../types';
import { Send, Bot, User, Edit3, Settings2, Megaphone, MessageSquare, Trash2, Gavel } from 'lucide-react';
import { cn } from '../lib/utils';
import { getRoleTips } from '../data/roleTips';

// Basic random ID generator safely 
const generateId = () => Math.random().toString(36).substring(2, 9);

interface ChatPanelProps {
  player: Player;
  players: Player[];
  gameState: GameState;
  onUpdatePlayer: (player: Player) => void;
  chatDraft: string;
  onUpdateChatDraft: (text: string) => void;
  relayTarget: string;
  onUpdateRelayTarget: (val: string) => void;
  autoSend: boolean;
  onAutoSendComplete: () => void;
  onSwapAndSend: (fromId: string, toId: string, text: string) => void;
  privateChatStatus: { otherPlayerId: string; otherPlayerName: string; count: number } | null;
  onUpdatePrivateChatCount: (playerId: string, otherPlayerId: string, count: number) => void;
  onNominate: (nominatorId: string, nomineeId: string) => void;
  onVoteResponse: (playerId: string, vote: 'YES' | 'NO') => void;
  onUpdateGameState: (state: Partial<GameState>) => void;
}

export default function ChatPanel({ player, players, gameState, onUpdatePlayer, chatDraft, onUpdateChatDraft, relayTarget, onUpdateRelayTarget, autoSend, onAutoSendComplete, onSwapAndSend, privateChatStatus, onUpdatePrivateChatCount, onNominate, onVoteResponse, onUpdateGameState }: ChatPanelProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [relayText, setRelayText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isRequestInFlightRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [player.history]);

  useEffect(() => {
    if (autoSend && chatDraft.trim() && !isLoading) {
      handleSend(chatDraft);
      onAutoSendComplete();
    }
  }, [autoSend, chatDraft, isLoading]);

  const handleDeleteMessage = (msgId: string) => {
    onUpdatePlayer({ ...player, history: player.history.filter(m => m.id !== msgId) });
  };

  const handleSend = async (text: string = chatDraft) => {
    if (!text.trim() || isRequestInFlightRef.current) return;
    isRequestInFlightRef.current = true;
    
    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: text,
      timestamp: Date.now()
    };
    
    const newHistory = [...player.history, userMsg];
    onUpdatePlayer({ ...player, history: newHistory });
    onUpdateChatDraft('');
    setIsLoading(true);

    try {
      const seatingOrder = players.map((p, index) => `${index + 1}. ${p.name} ${p.isAlive ? '(Alive)' : '(Dead)'}`).join('\n');
      const apparentRole = player.apparentCharacter || player.character;
      const roleTips = getRoleTips(apparentRole);

      const systemInstruction = `${gameState.systemInstructions}

=== PLAYER CONTEXT FOR THIS GAME ===
- Your Name: ${player.name}
- Your Apparent Role: ${apparentRole}
- Alive: ${player.isAlive ? 'Yes' : 'No'}

=== TOWN SQUARE: SEATING & STATUS ===
Players are seated in a clockwise circle in the following order. The last player in the list sits next to the first player.
${seatingOrder}

=== CURRENT GAME STATE ===
Phase: ${gameState.phase} ${gameState.dayNumber}
Sub-phase: ${gameState.subPhase}

=== PUBLIC LOG ===
${gameState.publicLog || "No events yet."}

=== YOUR CUSTOM INSTRUCTIONS (Pass Forward learnings from past games) ===
${player.customInstructions || "None"}

${roleTips ? `=== ROLE-SPECIFIC GUIDANCE ===\n${roleTips}` : ''}
`;

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction,
          history: player.history,
          message: text
        }) // pass previous history so model remembers context
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.error || errorData?.details || 'Failed to fetch from backend');
      }
      
      const data = await res.json();
      const textContent = data.response || '';
      
      const botMsg: ChatMessage = {
        id: generateId(),
        role: 'model',
        content: textContent,
        timestamp: Date.now()
      };

      if (gameState.activeVote && !gameState.activeVote.responses[player.id]) {
        const voteMatch = textContent.trim().match(/^(YES|NO)\b[.!?]?$/i);
        if (voteMatch) {
          onVoteResponse(player.id, voteMatch[1].toUpperCase() as 'YES' | 'NO');
        }
      }
      
      // Auto-extract PUBLIC comments
      const publicMatch = textContent.match(/PUBLIC:\s*([\s\S]*?)(?:PRIVATE NOTES:|REQUESTS \/ ACTIONS:|$)/i);
      let publicUpdate = '';
      if (publicMatch && publicMatch[1]) {
        const publicComment = publicMatch[1].trim();
        // check if it's just "Pass" or "I pass"
        if (publicComment && !/^(\*?\s*pass\.?\s*\*?|i pass\.?|no public comment\.?|none\.?|n\/a\.?|nothing(?:\s+to\s+say)?\.?)$/i.test(publicComment)) {
          publicUpdate = `[${gameState.phase} ${gameState.dayNumber}: ${gameState.subPhase}] ${player.name} (Public): "${publicComment}"`;
        }
      }

      onUpdatePlayer({ ...player, history: [...newHistory, botMsg] });

      if (publicUpdate) {
        onUpdateGameState({ 
          publicLog: gameState.publicLog 
            ? `${gameState.publicLog}\n${publicUpdate}` 
            : publicUpdate 
        });
      }
    } catch (e: any) {
      console.error(e);
      // Add error message to the chat history so the user can see it
      const errorMsg: ChatMessage = {
        id: generateId(),
        role: 'model',
        content: `[System Error]: ${e.message || 'Unknown error occurred'}`,
        timestamp: Date.now()
      };
      onUpdatePlayer({ ...player, history: [...newHistory, errorMsg] });
    } finally {
      isRequestInFlightRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-950 relative">
      {/* Header */}
      <div className="shrink-0 p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            {player.name} <span className="text-sm font-normal text-slate-400">({player.character})</span>
          </h2>
        </div>
        <button 
          onClick={() => setShowSettings(!showSettings)}
          className={cn("p-2 rounded hover:bg-slate-800 transition-colors", showSettings && "bg-slate-800 text-rose-400")}
          title="Custom AI Instructions"
        >
          <Settings2 size={18} />
        </button>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="shrink-0 p-4 border-b border-slate-800 bg-slate-900 shadow-inner">
          <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center gap-2">
            <Edit3 size={14} /> Custom Instructions / Pass-Forward Learnings
          </label>
          <textarea
            className="w-full h-24 bg-slate-950 border border-slate-700 rounded p-2 text-sm text-slate-300 focus:outline-none focus:border-rose-500"
            value={player.customInstructions}
            onChange={(e) => onUpdatePlayer({ ...player, customInstructions: e.target.value })}
            placeholder="E.g., 'In your last game, you were too aggressive early on. Try playing more passively Day 1.'"
          />
        </div>
      )}

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {player.history.length === 0 ? (
          <div className="h-full flex items-center justify-center text-slate-600 text-sm italic">
            No messages yet. Send a prompt to begin the game for {player.name}.
          </div>
        ) : (
          player.history.map(msg => (
            <div key={msg.id} className={cn("flex gap-3 group", msg.role === 'user' ? 'justify-end' : 'justify-start items-start')}>
              {msg.role === 'user' && (
                <button onClick={() => handleDeleteMessage(msg.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-600 hover:text-rose-500 p-1 mt-1 flex-shrink-0" title="Delete message">
                  <Trash2 size={14} />
                </button>
              )}
              {msg.role === 'model' && (
                <div className="w-8 h-8 rounded-full bg-indigo-900/50 flex items-center justify-center shrink-0 border border-indigo-500/30">
                  <Bot size={16} className="text-indigo-400" />
                </div>
              )}
              <div className={cn(
                "max-w-[80%] rounded-lg p-3 whitespace-pre-wrap text-sm",
                msg.role === 'user' 
                  ? "bg-slate-800 text-slate-200" 
                  : "bg-slate-900 border border-slate-700 text-slate-300 font-mono text-xs leading-relaxed"
              )}>
                {msg.content}
              </div>
              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center shrink-0 border border-slate-700">
                  <User size={16} className="text-slate-400" />
                </div>
              )}
              {msg.role === 'model' && (
                <button onClick={() => handleDeleteMessage(msg.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-600 hover:text-rose-500 p-1 mt-1 flex-shrink-0" title="Delete message">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex gap-3 justify-start">
             <div className="w-8 h-8 rounded-full bg-indigo-900/50 flex items-center justify-center shrink-0 border border-indigo-500/30">
                <Bot size={16} className="text-indigo-400 animate-pulse" />
              </div>
              <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.4s]"></span>
              </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Action Macros */}
      <div className="shrink-0 px-4 py-2 flex flex-col gap-2 border-t border-slate-800 bg-slate-900/30">
        <div className="flex gap-2 overflow-x-auto">
          <button 
            disabled={isLoading}
            onClick={() => handleSend("It is now the Public Comment phase. Do you want to make a public comment? If so, what is it?")}
            className="whitespace-nowrap px-3 py-1.5 bg-slate-800 text-slate-300 rounded text-xs hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
          >
            <Megaphone size={14} /> Request Public Comment
          </button>
          <button 
            onClick={() => onUpdateChatDraft("It is now the Private Chat phase. If you want to initiate a private chat, list the name of the player and the message you wish to send.")}
            className="whitespace-nowrap px-3 py-1.5 bg-slate-800 text-slate-300 rounded text-xs hover:bg-slate-700 transition flex items-center gap-2"
          >
            <MessageSquare size={14} /> Init Private Chat
          </button>
          <button 
            disabled={isLoading}
            onClick={() => handleSend("It is now the Nominations phase. If you want to nominate, please name the person you'd like to nominate and make your case as a PUBLIC comment.")}
            className="whitespace-nowrap px-3 py-1.5 bg-slate-800 text-slate-300 rounded text-xs hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
          >
            <Gavel size={14} /> Request Nomination
          </button>
        </div>
        
        {/* Private Chat Helper */}
        {privateChatStatus && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="whitespace-nowrap">
              Private chat with {privateChatStatus.otherPlayerName}:
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={privateChatStatus.count}
              onChange={(e) => onUpdatePrivateChatCount(
                player.id,
                privateChatStatus.otherPlayerId,
                Number(e.target.value)
              )}
              className="w-10 bg-slate-950 text-slate-200 border border-slate-700 rounded px-2 py-1 text-center outline-none focus:border-rose-500"
            />
            <span>/4</span>
          </div>
        )}
        <div className="flex gap-2 items-center text-xs overflow-x-auto pb-1 mt-1">
          <span className="text-slate-400 font-medium whitespace-nowrap">Relay to:</span>
          <select 
            value={relayTarget}
            onChange={(e) => onUpdateRelayTarget(e.target.value)}
            className="bg-slate-950 text-slate-300 border border-slate-700 rounded px-2 py-1.5 outline-none focus:border-rose-500 w-32"
          >
            <option value="">Select player...</option>
            {players.filter(p => p.id !== player.id).map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Paste their message here..."
            className="flex-1 bg-slate-950 text-slate-300 border border-slate-700 rounded px-2 py-1.5 outline-none focus:border-rose-500 min-w-[200px]"
            value={relayText}
            onChange={(e) => setRelayText(e.target.value)}
          />
          <button 
            onClick={() => {
              const sel = window.getSelection()?.toString();
              if (sel) setRelayText(sel);
            }}
            className="whitespace-nowrap px-2 py-1.5 bg-slate-800 text-slate-300 rounded hover:bg-slate-700 transition"
            title="Grab currently highlighted text from chat"
          >
            Grab Text
          </button>
          <button 
            disabled={!relayTarget || !relayText}
            onClick={() => {
              onSwapAndSend(player.id, relayTarget, relayText);
              setRelayText('');
            }}
            className="whitespace-nowrap px-3 py-1.5 bg-rose-600/80 text-white font-medium rounded hover:bg-rose-500 disabled:opacity-50 transition shadow-sm"
          >
            Prepare & Swap
          </button>
          <button
            disabled={!relayTarget || isLoading}
            onClick={() => {
              const target = players.find(p => p.id === relayTarget);
              if (!target) return;

              onNominate(player.id, target.id);
              handleSend(`You've nominated ${target.name}. Please make your case as a PUBLIC comment.`);
            }}
            className="whitespace-nowrap px-3 py-1.5 bg-amber-600/80 text-slate-950 font-medium rounded hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm flex items-center gap-2"
          >
            <Gavel size={14} /> Nominate
          </button>
        </div>
      </div>

      {/* Input Area */}
      <div className="shrink-0 p-4 border-t border-slate-800 bg-slate-900">
        <form 
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <textarea
            className="flex-1 bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm text-slate-300 focus:outline-none focus:border-rose-500 resize-none h-20"
            placeholder="Type a message to this player as the Storyteller..."
            value={chatDraft}
            onChange={(e) => onUpdateChatDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button
            type="submit"
            disabled={!chatDraft.trim() || isLoading}
            className="w-16 flex items-center justify-center bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors text-white"
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
