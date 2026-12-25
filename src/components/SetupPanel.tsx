import { useState } from 'react';
import { Dices, Play } from 'lucide-react';
import { GameSetup, GameState, PlayerSetup } from '../../shared/types';
import { ALL_ROLES, blankSeats, dealRoles, MAX_PLAYERS, rolesOfType, setupProblem, TEAM_COUNTS, typeOf } from '../../shared/setup';
import { SettingsFields } from './SettingsFields';
import { Button, Field, inputClass } from './ui';

export function SetupPanel({ game, run }: { game: GameState; run: (command: string, body?: object) => void }) {
  const [setup, setSetup] = useState<GameSetup>(() => ({
    players: game.players.map(({ name, character, apparentCharacter, customInstructions }) => ({ name, character, apparentCharacter, customInstructions })),
    bluffs: game.bluffs,
    settings: game.settings,
    instructions: game.instructions,
  }));
  const [bluffs, setBluffs] = useState(game.bluffs.join(', '));
  const { players } = setup;

  const problem = setupProblem(setup);
  const counts = TEAM_COUNTS[players.length];
  const has = (type: string) => players.filter(p => typeOf(p.character) === type).length;
  const extraOutsiders = players.some(p => p.character === 'Baron') ? 2 : 0;
  const unusual = has('outsider') !== counts.outsider + extraOutsiders || has('minion') !== counts.minion;

  const setPlayer = (index: number, patch: Partial<PlayerSetup>) =>
    setSetup(prev => ({ ...prev, players: prev.players.map((p, i) => (i === index ? { ...p, ...patch } : p)) }));

  const setCharacter = (index: number, character: string) => {
    const unused = rolesOfType('townsfolk').find(role => !players.some(p => p.character === role))!;
    setPlayer(index, { character, apparentCharacter: character === 'Drunk' ? unused : character });
  };

  const deal = (seats: PlayerSetup[]) => {
    const dealt = dealRoles(seats);
    setSetup(prev => ({ ...prev, ...dealt }));
    setBluffs(dealt.bluffs.join(', '));
  };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 overflow-y-auto p-6">
      <section>
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <h2 className="mr-auto font-serif text-2xl font-bold text-slate-100">Set the Grimoire</h2>
          <Field label="Players">
            <select
              className={inputClass} value={players.length}
              onChange={e => deal([...players, ...blankSeats(MAX_PLAYERS).slice(players.length)].slice(0, Number(e.target.value)))}
            >
              {Object.keys(TEAM_COUNTS).map(count => <option key={count}>{count}</option>)}
            </select>
          </Field>
          <Button onClick={() => deal(players)}><Dices size={16} /> Deal again</Button>
        </div>
        <p className="mb-3 text-sm text-slate-400">
          Seats run clockwise. The usual mix for {players.length} is {counts.townsfolk} Townsfolk, {counts.outsider} Outsiders, {counts.minion} {counts.minion === 1 ? 'Minion' : 'Minions'} and 1 Demon.
        </p>
        <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-900">
          {players.map((p, i) => (
            <div key={i} className="grid gap-3 p-3 md:grid-cols-[8rem_11rem_11rem_1fr]">
              <Field label="Name">
                <input className={inputClass} value={p.name} onChange={e => setPlayer(i, { name: e.target.value })} />
              </Field>
              <Field label="Character">
                <select className={inputClass} value={p.character} onChange={e => setCharacter(i, e.target.value)}>
                  {ALL_ROLES.map(role => <option key={role}>{role}</option>)}
                </select>
              </Field>
              {p.character === 'Drunk' ? (
                <Field label="Believes they are">
                  <select className={inputClass} value={p.apparentCharacter} onChange={e => setPlayer(i, { apparentCharacter: e.target.value })}>
                    {rolesOfType('townsfolk').map(role => <option key={role}>{role}</option>)}
                  </select>
                </Field>
              ) : <div className="hidden md:block" />}
              <Field label="Personality or lessons from past games">
                <input className={inputClass} value={p.customInstructions} placeholder="Optional" onChange={e => setPlayer(i, { customInstructions: e.target.value })} />
              </Field>
            </div>
          ))}
        </div>
        <div className="mt-3 max-w-md">
          <Field label="Demon bluffs, separated by commas">
            <input className={inputClass} value={bluffs} onChange={e => setBluffs(e.target.value)} />
          </Field>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-serif text-2xl font-bold text-slate-100">Players and pace</h2>
        <SettingsFields settings={setup.settings} onChange={patch => setSetup(prev => ({ ...prev, settings: { ...prev.settings, ...patch } }))} />
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-slate-400 hover:text-slate-200">Edit the instructions every player gets</summary>
          <textarea
            className={`${inputClass} mt-2 h-96 font-mono text-xs leading-relaxed`} aria-label="Player instructions"
            value={setup.instructions} onChange={e => setSetup(prev => ({ ...prev, instructions: e.target.value }))}
          />
        </details>
      </section>

      <div className="flex items-center gap-4 pb-6">
        <Button
          primary disabled={!!problem}
          onClick={() => run('start', { setup: { ...setup, bluffs: bluffs.split(',').map(b => b.trim()).filter(Boolean) } })}
        >
          <Play size={16} /> Start the game
        </Button>
        <p className="text-sm text-amber-300">{problem || (unusual && 'This mix is unusual for this many players, but you can still start.')}</p>
      </div>
    </main>
  );
}
