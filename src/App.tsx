import { useState, useEffect } from 'react';
import { GameState, Player } from './types';
import PlayerList from './components/PlayerList';
import ChatPanel from './components/ChatPanel';
import PublicLogPanel from './components/PublicLogPanel';
import SystemSettingsPanel from './components/SystemSettingsPanel';
import { BookOpen, ChevronLeft, ChevronRight, Minus, Play, Plus } from 'lucide-react';
import { cn } from './lib/utils';
import { mockPlayers } from './data/mockPlayers';
import { defaultSystemInstructions } from './data/defaultInstructions';

const INITIAL_GAME_STATE: GameState = {
  phase: 'Night',
  subPhase: 'Night Actions',
  dayNumber: 0,
  publicLog: '',
  systemInstructions: defaultSystemInstructions,
  activeVote: null,
};

const DAY_SUB_PHASES: GameState['subPhase'][] = ['Private Chat', 'Public Comment', 'Nominations'];
const MIN_PLAYER_COUNT = 7;
const MAX_PLAYER_COUNT = 10;
const TEAM_COUNTS: Record<number, { townsfolk: number; outsiders: number; minions: number; demons: number }> = {
  7: { townsfolk: 5, outsiders: 0, minions: 1, demons: 1 },
  8: { townsfolk: 5, outsiders: 1, minions: 1, demons: 1 },
  9: { townsfolk: 5, outsiders: 2, minions: 1, demons: 1 },
  10: { townsfolk: 7, outsiders: 0, minions: 2, demons: 1 },
};

const normalizeGameState = (state: Partial<GameState> | null): GameState => {
  if (!state) return INITIAL_GAME_STATE;

  const phase = state.phase === 'Day' || state.phase === 'Night' ? state.phase : INITIAL_GAME_STATE.phase;
  const dayNumber = typeof state.dayNumber === 'number' && Number.isFinite(state.dayNumber)
    ? Math.max(0, state.dayNumber)
    : INITIAL_GAME_STATE.dayNumber;
  const validSubPhase = phase === 'Night'
    ? state.subPhase === 'Night Actions'
    : DAY_SUB_PHASES.includes(state.subPhase as GameState['subPhase']);

  return {
    ...INITIAL_GAME_STATE,
    ...state,
    phase,
    dayNumber,
    systemInstructions: typeof state.systemInstructions === 'string' && state.systemInstructions.trim()
      ? state.systemInstructions
      : defaultSystemInstructions,
    subPhase: validSubPhase
      ? state.subPhase as GameState['subPhase']
      : phase === 'Night' ? 'Night Actions' : 'Private Chat',
  };
};

const getPhaseTag = (state: Pick<GameState, 'phase' | 'dayNumber' | 'subPhase'>) =>
  `${state.phase} ${state.dayNumber}: ${state.subPhase}`;

const getNextPhaseState = (state: GameState): Pick<GameState, 'phase' | 'dayNumber' | 'subPhase'> => {
  if (state.phase === 'Night') {
    return { phase: 'Day', dayNumber: state.dayNumber + 1, subPhase: 'Private Chat' };
  }

  if (state.subPhase === 'Private Chat') {
    return { phase: 'Day', dayNumber: state.dayNumber, subPhase: 'Public Comment' };
  }

  if (state.subPhase === 'Public Comment') {
    return { phase: 'Day', dayNumber: state.dayNumber, subPhase: 'Nominations' };
  }

  return { phase: 'Night', dayNumber: state.dayNumber, subPhase: 'Night Actions' };
};

const getPreviousPhaseState = (state: GameState): Pick<GameState, 'phase' | 'dayNumber' | 'subPhase'> | null => {
  if (state.phase === 'Night') {
    if (state.dayNumber === 0) return null;
    return { phase: 'Day', dayNumber: state.dayNumber, subPhase: 'Nominations' };
  }

  if (state.subPhase === 'Private Chat') {
    return { phase: 'Night', dayNumber: state.dayNumber - 1, subPhase: 'Night Actions' };
  }

  if (state.subPhase === 'Public Comment') {
    return { phase: 'Day', dayNumber: state.dayNumber, subPhase: 'Private Chat' };
  }

  return { phase: 'Day', dayNumber: state.dayNumber, subPhase: 'Public Comment' };
};

const getPhaseAnnouncements = (
  fromState: Pick<GameState, 'phase' | 'dayNumber' | 'subPhase'>,
  toState: Pick<GameState, 'phase' | 'dayNumber' | 'subPhase'>
) => {
  if (toState.phase === 'Night') {
    return [
      `**DAY ${fromState.dayNumber} ENDS**`,
      '',
      `**NIGHT ${toState.dayNumber} BEGINS**`,
      `**NIGHT ${toState.dayNumber}: NIGHT ACTIONS**`,
    ];
  }

  if (toState.subPhase === 'Private Chat') {
    return [
      `**NIGHT ${fromState.dayNumber} ENDS**`,
      '',
      `**DAY ${toState.dayNumber} BEGINS**`,
      `**DAY ${toState.dayNumber}: PRIVATE CHAT PHASE**`,
    ];
  }

  if (toState.subPhase === 'Public Comment') {
    return [`\n**DAY ${toState.dayNumber}: PUBLIC COMMENT PHASE**`];
  }

  return [`**DAY ${toState.dayNumber}: NOMINATIONS PHASE**`];
};

const appendLogLines = (log: string, lines: string[]) => {
  const entry = lines.join('\n');
  return log.trim() ? `${log.trimEnd()}\n${entry}` : entry;
};

const removeLastLogBlock = (log: string, lines: string[]) => {
  const block = lines.join('\n');
  const trimmed = log.trimEnd();

  if (trimmed.endsWith(block)) {
    return trimmed.slice(0, trimmed.length - block.length).trimEnd();
  }

  const index = trimmed.lastIndexOf(block);
  if (index === -1) return log;

  return `${trimmed.slice(0, index).trimEnd()}\n${trimmed.slice(index + block.length).trimStart()}`.trim();
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() => {
    const saved = localStorage.getItem('botc_gameState');
    return normalizeGameState(saved ? JSON.parse(saved) : null);
  });

  const [players, setPlayers] = useState<Player[]>(() => {
    const saved = localStorage.getItem('botc_players');
    return saved ? JSON.parse(saved) : mockPlayers.slice(0, MIN_PLAYER_COUNT);
  });

  const [chatDrafts, setChatDrafts] = useState<Record<string, string>>({});
  const [chatRelayTargets, setChatRelayTargets] = useState<Record<string, string>>({});
  const [privateChatProgress, setPrivateChatProgress] = useState<Record<string, number>>({});
  const [autoSendTrigger, setAutoSendTrigger] = useState<string | null>(null);
  const [publicLogScrollPosition, setPublicLogScrollPosition] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem('botc_gameState', JSON.stringify(gameState));
  }, [gameState]);

  useEffect(() => {
    localStorage.setItem('botc_players', JSON.stringify(players));
  }, [players]);

  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'log' | 'chat' | 'settings'>('log');

  const selectedPlayer = players.find(p => p.id === selectedPlayerId) || null;
  const isFreshBoard =
    gameState.phase === 'Night' &&
    gameState.subPhase === 'Night Actions' &&
    gameState.dayNumber === 0 &&
    !gameState.publicLog.trim() &&
    !gameState.activeVote &&
    Object.keys(privateChatProgress).length === 0 &&
    (Object.values(chatDrafts) as string[]).every(draft => !draft.trim()) &&
    players.every(player => player.history.length === 0 && player.isAlive && !player.hasGhostVote);

  const updatePlayer = (updatedPlayer: Player) => {
    setPlayers(prev => prev.map(p => (p.id === updatedPlayer.id ? updatedPlayer : p)));
  };

  const updateGameState = (updater: Partial<GameState>) => {
    setGameState(prev => ({ ...prev, ...updater }));
  };

  const handleNextPhase = () => {
    setGameState(prev => {
      const nextState = getNextPhaseState(prev);
      const announcements = getPhaseAnnouncements(prev, nextState);

      return {
        ...prev,
        ...nextState,
        activeVote: null,
        publicLog: appendLogLines(prev.publicLog, announcements),
      };
    });
  };

  const handlePreviousPhase = () => {
    setGameState(prev => {
      const previousState = getPreviousPhaseState(prev);
      if (!previousState) return prev;

      const announcements = getPhaseAnnouncements(previousState, prev);

      return {
        ...prev,
        ...previousState,
        activeVote: null,
        publicLog: removeLastLogBlock(prev.publicLog, announcements),
      };
    });
  };

  const handleSelectPlayer = (id: string) => {
    setSelectedPlayerId(id);
    setActiveTab('chat');
  };

  const handleChangePlayerCount = (nextCount: number) => {
    if (!isFreshBoard) return;

    const boundedCount = Math.max(MIN_PLAYER_COUNT, Math.min(MAX_PLAYER_COUNT, nextCount));

    setPlayers(prev => {
      if (boundedCount <= prev.length) {
        return prev.slice(0, boundedCount);
      }

      return [
        ...prev,
        ...mockPlayers.slice(prev.length, boundedCount).map(player => ({ ...player, history: [] })),
      ];
    });

    setSelectedPlayerId(prev => {
      if (!prev) return prev;
      const playerIndex = Number(prev.replace('p', '')) - 1;
      return playerIndex >= boundedCount ? null : prev;
    });
  };

  const handleStartGame = () => {
    if (!isFreshBoard) return;

    const teamCounts = TEAM_COUNTS[players.length];
    const introLog = [
      'Welcome to Ravenswood Bluff! There is a demon among you.',
      '',
      'Game Info:',
      'Script: Trouble Brewing',
      `Players: ${players.length}`,
      `Default Team counts: Townsfolk: ${teamCounts.townsfolk} | Outsiders: ${teamCounts.outsiders} | Minions: ${teamCounts.minions} | Demon: ${teamCounts.demons}`,
      '',
      '**NIGHT 0 BEGINS**',
      '**NIGHT ACTIONS PHASE**',
    ].join('\n');

    setGameState(prev => ({
      ...prev,
      phase: 'Night',
      subPhase: 'Night Actions',
      dayNumber: 0,
      activeVote: null,
      publicLog: introLog,
    }));
  };

  const handleUpdateChatDraft = (playerId: string, text: string) => {
    setChatDrafts(prev => ({ ...prev, [playerId]: text }));
  };

  const getPrivateChatKey = (firstPlayerId: string, secondPlayerId: string) =>
    [firstPlayerId, secondPlayerId].sort().join(':');

  const getPrivateChatStatus = (playerId: string, preferredOtherPlayerId?: string) => {
    const preferredKey = preferredOtherPlayerId
      ? getPrivateChatKey(playerId, preferredOtherPlayerId)
      : null;
    const activeEntries = (Object.entries(privateChatProgress) as Array<[string, number]>)
      .filter(([key, count]) => count > 0 && count < 4 && key.split(':').includes(playerId));
    const activeEntry = activeEntries.find(([key]) => key === preferredKey) || activeEntries[0];

    if (!activeEntry) return null;

    const [key, count] = activeEntry;
    const otherPlayerId = key.split(':').find(id => id !== playerId);
    const otherPlayer = players.find(p => p.id === otherPlayerId);

    if (!otherPlayerId || !otherPlayer) return null;

    return {
      otherPlayerId,
      otherPlayerName: otherPlayer.name,
      count,
    };
  };

  const handleUpdatePrivateChatCount = (playerId: string, otherPlayerId: string, count: number) => {
    const normalizedCount = Number.isFinite(count) ? Math.max(0, Math.min(4, Math.floor(count))) : 0;
    const chatKey = getPrivateChatKey(playerId, otherPlayerId);

    setPrivateChatProgress(prev => {
      const next = { ...prev };

      if (normalizedCount <= 0 || normalizedCount >= 4) {
        delete next[chatKey];
      } else {
        next[chatKey] = normalizedCount;
      }

      return next;
    });
  };

  const buildPrivateChatPrompt = (
    fromPlayer: Player,
    toPlayer: Player,
    relayText: string,
    messageNumber: number
  ) => {
    const closingNote = messageNumber === 3
      ? `\n\n${toPlayer.name}'s response will be the 4th message and end this chat.`
      : messageNumber === 4
        ? '\n\nThis is the 4th message and ends this chat.'
        : '';
    const replyPrompt = messageNumber < 4 ? '\n\nWhat is your reply, if any?' : '';

    return `(${messageNumber}/4) Private message from ${fromPlayer.name}:\n\n"${relayText}"${closingNote}${replyPrompt}`;
  };

  const handleSwapAndSend = (fromPlayerId: string, toPlayerId: string, relayText: string) => {
    const fromPlayer = players.find(p => p.id === fromPlayerId);
    const toPlayer = players.find(p => p.id === toPlayerId);
    if (!fromPlayer || !toPlayer) return;

    const chatKey = getPrivateChatKey(fromPlayerId, toPlayerId);
    const currentCount = privateChatProgress[chatKey] || 0;
    const messageNumber = Math.min(currentCount + 1, 4);
    const text = buildPrivateChatPrompt(fromPlayer, toPlayer, relayText, messageNumber);
    
    const logMsg1 = `[${getPhaseTag(gameState)}] ${fromPlayer.name} started a private chat with ${toPlayer.name}.`;
    const logMsg2 = `[${getPhaseTag(gameState)}] ${toPlayer.name} started a private chat with ${fromPlayer.name}.`;

    setGameState(prev => {
      if (!prev.publicLog.includes(logMsg1) && !prev.publicLog.includes(logMsg2)) {
        return {
          ...prev,
          publicLog: prev.publicLog ? `${prev.publicLog}\n${logMsg1}` : logMsg1
        };
      }
      return prev;
    });

    setPrivateChatProgress(prev => {
      const next = { ...prev };

      if (messageNumber >= 4) {
        delete next[chatKey];
      } else {
        next[chatKey] = messageNumber;
      }

      return next;
    });

    setChatRelayTargets(prev => ({ ...prev, [toPlayerId]: fromPlayerId }));
    setSelectedPlayerId(toPlayerId);
    setActiveTab('chat');

    if (messageNumber >= 4) {
      setPlayers(prev => prev.map(p => (
        p.id === toPlayerId
          ? {
              ...p,
              history: [
                ...p.history,
                {
                  id: Math.random().toString(36).substring(2, 9),
                  role: 'user',
                  content: text,
                  timestamp: Date.now(),
                },
              ],
            }
          : p
      )));
      handleUpdateChatDraft(toPlayerId, '');
    } else {
      handleUpdateChatDraft(toPlayerId, text);
      setAutoSendTrigger(toPlayerId);
    }
  };

  const handleNominate = (nominatorId: string, nomineeId: string) => {
    const nominator = players.find(p => p.id === nominatorId);
    const nominee = players.find(p => p.id === nomineeId);
    if (!nominator || !nominee) return;

    const nominationLog = `**${nominee.name} HAS BEEN NOMINATED BY ${nominator.name}**`;

    setGameState(prev => ({
      ...prev,
      publicLog: prev.publicLog ? `${prev.publicLog.trimEnd()}\n${nominationLog}` : nominationLog,
    }));

    handleUpdateChatDraft(
      nominee.id,
      `You've been nominated by ${nominator.name}. Please make your defense as a PUBLIC comment.`
    );
  };

  const handleInitiateVote = (nomineeId: string) => {
    const nominee = players.find(p => p.id === nomineeId);
    if (!nominee) return;

    const nomineeIndex = players.findIndex(p => p.id === nomineeId);
    const firstVoter = players[(nomineeIndex + 1) % players.length];
    const aliveCount = players.filter(p => p.isAlive).length;
    const votesNeeded = Math.ceil(aliveCount / 2);
    const voteLog = [
      `**VOTE STARTED ON ${nominee.name}**`,
      `${aliveCount} players alive. ${votesNeeded} votes needed to execute.`,
      'The player with the most votes at the end of the day is executed. If the highest count is a tie, no one is executed.',
      '',
      `Voting starts with ${firstVoter.name} and proceeds clockwise.`,
    ].join('\n');

    setGameState(prev => ({
      ...prev,
      activeVote: {
        nomineeId: nominee.id,
        nomineeName: nominee.name,
        yesVotes: 0,
        responses: {},
      },
      publicLog: prev.publicLog ? `${prev.publicLog.trimEnd()}\n${voteLog}` : voteLog,
    }));

    setChatDrafts(prev => {
      const next = { ...prev };

      players.forEach(player => {
        const deadVoteNote = player.isAlive ? '' : ' This would use your dead vote.';
        next[player.id] = `A vote has been called to execute ${nominee.name}. How do you wish to vote? Reply with only YES or NO, with no other text.${deadVoteNote}`;
      });

      return next;
    });
  };

  const handleVoteResponse = (playerId: string, vote: 'YES' | 'NO') => {
    const voter = players.find(p => p.id === playerId);
    if (!voter) return;

    setGameState(prev => {
      if (!prev.activeVote || prev.activeVote.responses[playerId]) return prev;

      const yesVotes = vote === 'YES' ? prev.activeVote.yesVotes + 1 : prev.activeVote.yesVotes;
      const voteLog = vote === 'YES'
        ? `${voter.name} votes YES (${yesVotes})`
        : `${voter.name} votes NO`;

      return {
        ...prev,
        activeVote: {
          ...prev.activeVote,
          yesVotes,
          responses: {
            ...prev.activeVote.responses,
            [playerId]: vote,
          },
        },
        publicLog: prev.publicLog ? `${prev.publicLog.trimEnd()}\n${voteLog}` : voteLog,
      };
    });
  };

  const handleResetGame = () => {
    setGameState(prev => ({
      ...prev,
      phase: 'Night',
      subPhase: 'Night Actions',
      dayNumber: 0,
      activeVote: null,
      publicLog: ''
    }));
    setPlayers(prev => prev.map(p => ({
      ...p,
      history: [],
      isAlive: true,
      hasGhostVote: false,
    })));
    setChatDrafts({});
    setPrivateChatProgress({});
  };

  return (
    <div className="flex h-screen w-full bg-slate-950 text-slate-300 font-sans overflow-hidden">
      {/* Left Sidebar: Grimoire / Player List */}
      <div className="w-80 flex-shrink-0 border-r border-slate-800 bg-slate-900 overflow-y-auto flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-900 z-10">
          <div>
            <h1 className="text-xl font-medium tracking-wide text-rose-500 flex items-center gap-2">
              <BookOpen size={20} />
              The Grimoire
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Trouble Brewing &bull; {players.length} Players
            </p>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <PlayerList 
            players={players} 
            selectedId={selectedPlayerId} 
            onSelect={handleSelectPlayer}
            onUpdatePlayer={updatePlayer}
            onInitiateVote={handleInitiateVote}
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header Tabs */}
        <header className="h-14 border-b border-slate-800 flex items-center px-4 shrink-0 bg-slate-900/50 backdrop-blur">
          <div className="flex space-x-1">
            <button
              onClick={() => setActiveTab('log')}
              className={cn(
                "px-4 py-1.5 rounded-md text-sm font-medium transition-colors",
                activeTab === 'log' 
                  ? "bg-slate-800 text-slate-100" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              )}
            >
              Public Log
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={cn(
                "px-4 py-1.5 rounded-md text-sm font-medium transition-colors",
                activeTab === 'settings' 
                  ? "bg-slate-800 text-slate-100" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
              )}
            >
              System Settings
            </button>
            <button
              onClick={() => {
                if (selectedPlayerId) setActiveTab('chat');
              }}
              disabled={!selectedPlayerId}
              className={cn(
                "px-4 py-1.5 rounded-md text-sm font-medium transition-colors",
                activeTab === 'chat'
                  ? "bg-rose-900/30 text-rose-300"
                  : selectedPlayerId 
                    ? "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                    : "text-slate-600 cursor-not-allowed"
              )}
            >
              {selectedPlayer ? `Chat: ${selectedPlayer.name}` : "Player Chat"}
            </button>
          </div>
          
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-md bg-slate-950 border border-slate-700 px-2 py-1">
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Player Count:</span>
              <button
                onClick={() => handleChangePlayerCount(players.length - 1)}
                disabled={!isFreshBoard || players.length <= MIN_PLAYER_COUNT}
                className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Remove optional player"
              >
                <Minus size={13} />
              </button>
              <span className="min-w-5 text-center text-sm font-bold text-slate-100">{players.length}</span>
              <button
                onClick={() => handleChangePlayerCount(players.length + 1)}
                disabled={!isFreshBoard || players.length >= MAX_PLAYER_COUNT}
                className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Add optional player"
              >
                <Plus size={13} />
              </button>
            </div>

            <button
              onClick={handleStartGame}
              disabled={!isFreshBoard}
              className="h-8 px-3 flex items-center gap-1.5 rounded-md bg-rose-600/80 text-white text-xs font-semibold hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              title="Start game"
            >
              <Play size={14} />
              Start Game
            </button>

            <button
              onClick={handlePreviousPhase}
              disabled={!getPreviousPhaseState(gameState)}
              className="h-8 px-2 flex items-center gap-1 rounded-md bg-slate-800/80 border border-slate-700/50 text-xs font-medium text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              title="Previous phase"
            >
              <ChevronLeft size={15} />
              Previous
            </button>

            <div className="min-w-[210px] px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-center">
              <div className={cn(
                "text-xs font-bold uppercase tracking-wide",
                gameState.phase === 'Night' ? "text-indigo-300" : "text-amber-300"
              )}>
                {gameState.phase} {gameState.dayNumber}
              </div>
              <div className="text-[11px] text-slate-400 leading-tight">{gameState.subPhase}</div>
            </div>

            <button
              onClick={handleNextPhase}
              className="h-8 px-2 flex items-center gap-1 rounded-md bg-slate-800/80 border border-slate-700/50 text-xs font-medium text-slate-300 hover:bg-slate-700 transition-colors"
              title="Next phase"
            >
              Next
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="hidden">
            <div className="flex items-center bg-slate-800/80 rounded-md p-1 border border-slate-700/50 shadow-inner">
              <button
                className={cn("px-3 py-1 text-xs font-medium rounded transition-all duration-200", gameState.phase === 'Night' ? "bg-indigo-600 text-white shadow-md" : "text-slate-400 hover:text-slate-200")}
                onClick={() => updateGameState({ phase: 'Night' })}
              >
                Night
              </button>
              <button
                className={cn("px-3 py-1 text-xs font-medium rounded transition-all duration-200", gameState.phase === 'Day' ? "bg-amber-500 text-slate-900 shadow-md" : "text-slate-400 hover:text-slate-200")}
                onClick={() => updateGameState({ phase: 'Day' })}
              >
                Day
              </button>
            </div>
            
            <div className="flex items-center bg-slate-800/80 rounded-md p-1 border border-slate-700/50 shadow-inner">
              <button 
                className="px-2 py-1 flex items-center justify-center text-slate-400 hover:text-slate-200 font-medium hover:bg-slate-700/50 rounded transition-colors"
                onClick={() => updateGameState({ dayNumber: Math.max(0, gameState.dayNumber - 1) })}
              >−</button>
              <span className="text-sm font-bold text-slate-200 px-3 min-w-[32px] text-center">{gameState.dayNumber}</span>
              <button 
                className="px-2 py-1 flex items-center justify-center text-slate-400 hover:text-slate-200 font-medium hover:bg-slate-700/50 rounded transition-colors"
                onClick={() => updateGameState({ dayNumber: gameState.dayNumber + 1 })}
              >+</button>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <div className="flex-1 overflow-hidden relative">
          {activeTab === 'log' && (
            <PublicLogPanel 
              gameState={gameState} 
              onUpdateGameState={updateGameState} 
              scrollPosition={publicLogScrollPosition}
              onUpdateScrollPosition={setPublicLogScrollPosition}
            />
          )}
          {activeTab === 'settings' && (
            <SystemSettingsPanel 
              gameState={gameState} 
              onUpdateGameState={updateGameState} 
              onResetGame={handleResetGame}
            />
          )}
          {activeTab === 'chat' && selectedPlayer && (
            <ChatPanel 
              player={selectedPlayer}
              players={players}
              gameState={gameState}
              onUpdatePlayer={updatePlayer}
              chatDraft={chatDrafts[selectedPlayer.id] || ''}
              onUpdateChatDraft={(text) => handleUpdateChatDraft(selectedPlayer.id, text)}
              relayTarget={chatRelayTargets[selectedPlayer.id] || ''}
              onUpdateRelayTarget={(val) => setChatRelayTargets(prev => ({ ...prev, [selectedPlayer.id]: val }))}
              autoSend={autoSendTrigger === selectedPlayer.id}
              onAutoSendComplete={() => setAutoSendTrigger(null)}
              onSwapAndSend={handleSwapAndSend}
              privateChatStatus={getPrivateChatStatus(selectedPlayer.id, chatRelayTargets[selectedPlayer.id])}
              onUpdatePrivateChatCount={handleUpdatePrivateChatCount}
              onNominate={handleNominate}
              onVoteResponse={handleVoteResponse}
              onUpdateGameState={updateGameState}
            />
          )}
          {activeTab === 'chat' && !selectedPlayer && (
            <div className="flex items-center justify-center h-full text-slate-500">
              Select a player from the Grimoire to chat.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
