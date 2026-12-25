import { useState } from 'react';
import { BookOpen, Pause, Play, Settings2 } from 'lucide-react';
import { GameState } from '../shared/types';
import { dealRoles } from '../shared/setup';
import { send, useGame } from './api';
import { Feed } from './components/Feed';
import { HoldPanel } from './components/HoldPanel';
import { richText } from './components/names';
import { PlayerPanel } from './components/PlayerPanel';
import { SettingsFields } from './components/SettingsFields';
import { SetupPanel } from './components/SetupPanel';
import { TownCircle } from './components/TownCircle';
import { Button, inputClass } from './components/ui';

function statusOf(game: GameState) {
  if (game.hold) return 'Waiting for you';
  if (game.pausing) return 'Pausing after the current turns';
  const thinking = game.players.filter(p => p.thinking).map(p => p.name);
  if (thinking.length) return `${thinking.join(', ')} thinking`;
  return game.phase === 'Over' ? 'Game over' : 'Paused';
}

function UsageMeter({ game }: { game: GameState }) {
  const { turns, inputTokens, cachedTokens, outputTokens, apiEquivalentUsd } = game.usage;
  const thousands = (n: number) => `${(n / 1000).toFixed(1)}k`;
  return (
    <span
      className="text-xs text-slate-400"
      title={`New input ${thousands(inputTokens)}, cached input ${thousands(cachedTokens)}, output ${thousands(outputTokens)} tokens. The dollar figure is what these tokens would cost on the API. Games on your plan are not charged it.`}
    >
      {turns}{game.settings.turnLimit ? `/${game.settings.turnLimit}` : ''} turns, {thousands(outputTokens)} tokens written, ${apiEquivalentUsd.toFixed(2)} at API prices
    </span>
  );
}

function newSetupFrom(game: GameState) {
  const seats = game.players.map(({ name, customInstructions }) => ({ name, customInstructions, character: '', apparentCharacter: '' }));
  return { ...dealRoles(seats), settings: game.settings, instructions: game.instructions };
}

export default function App() {
  const { game, connected } = useGame();
  const [selected, setSelected] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [error, setError] = useState('');

  const run = (command: string, body?: object) => {
    setError('');
    send(command, body).catch(e => setError(e.message));
  };

  if (!game) return <p className="p-6 text-slate-400">{connected ? 'Opening the Grimoire…' : "Can't reach the app. Is it still running in your terminal?"}</p>;

  const player = game.players.find(p => p.id === selected);
  const inSetup = game.phase === 'Setup';
  const canResume = !inSetup && !game.running && !game.hold && game.queue.length > 0;
  const problem = !connected ? 'Lost contact with the app. Is it still running in your terminal?' : error || game.error;

  return (
    <div className="flex h-screen flex-col bg-slate-950 font-sans text-slate-300">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2">
        <h1 className="flex items-center gap-2 text-lg font-medium text-rose-500"><BookOpen size={20} /> The Grimoire</h1>
        {!inSetup && (
          <>
            <span role="status" className={game.hold ? 'text-sm font-semibold text-rose-300' : 'text-sm text-slate-300'}>{richText(game.players)(statusOf(game))}</span>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              <UsageMeter game={game} />
              {game.running && <Button disabled={game.pausing} onClick={() => run('pause')}><Pause size={14} /> Pause</Button>}
              {canResume && <Button primary onClick={() => run('resume')}><Play size={14} /> Resume</Button>}
              <Button aria-expanded={showSettings} onClick={() => setShowSettings(!showSettings)}><Settings2 size={14} /> Settings</Button>
              <Button
                disabled={game.running}
                onBlur={() => setConfirmNew(false)}
                onClick={() => {
                  if (confirmNew) {
                    run('newGame', { setup: newSetupFrom(game) });
                    setSelected('');
                  }
                  setConfirmNew(!confirmNew);
                }}
              >
                {confirmNew ? 'End this game?' : 'New game'}
              </Button>
            </div>
          </>
        )}
      </header>

      {problem && <p role="alert" className="border-b border-rose-800 bg-rose-950 px-4 py-2 text-sm text-rose-200">{problem}</p>}
      {showSettings && !inSetup && (
        <div className="border-b border-slate-800 bg-slate-900 p-4">
          <SettingsFields settings={game.settings} onChange={patch => run('editSettings', { patch })} />
        </div>
      )}

      {inSetup ? <SetupPanel game={game} run={run} /> : (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside className="max-h-[45vh] shrink-0 space-y-4 overflow-y-auto border-b border-slate-800 bg-slate-900/50 p-4 lg:max-h-none lg:w-96 lg:border-b-0 lg:border-r">
            <TownCircle game={game} selected={selected} onSelect={id => setSelected(id === selected ? '' : id)} />
            {player ? <PlayerPanel key={player.id} game={game} player={player} run={run} />
              : <p className="text-center text-sm text-slate-400">Choose a player to message them, edit them or read their notes.</p>}
          </aside>
          <main className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Feed game={game} />
            {game.hold ? (
              <HoldPanel key={`${game.hold.kind}-${game.dayNumber}-${game.nominatedToday.length}`} hold={game.hold} game={game} answer={answer => run('answer', { answer })} />
            ) : (
              <form
                className="flex gap-2 border-t border-slate-800 bg-slate-900 p-3"
                onSubmit={e => {
                  e.preventDefault();
                  run('announce', { text: announcement });
                  setAnnouncement('');
                }}
              >
                <input className={inputClass} aria-label="Announcement to the town" placeholder="Announce something to the whole town" value={announcement} onChange={e => setAnnouncement(e.target.value)} />
                <Button type="submit" disabled={!announcement.trim()}>Announce</Button>
              </form>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
