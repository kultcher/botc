import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameSetup, GameState, Hold, HoldAnswer } from '../shared/types';
import { defaultSettings } from '../shared/setup';
import { Backend, TurnRequest } from '../server/backend';
import { Game } from '../server/engine';
import { practiceBackend } from '../server/practice';

const ROLES = ['Washerwoman', 'Empath', 'Virgin', 'Slayer', 'Fortune Teller', 'Poisoner', 'Imp'];
const NAMES = ['Alice', 'Bob', 'Charlie', 'Dave', 'Eve', 'Frank', 'Grace'];

function setup(settings: Partial<GameSetup['settings']> = {}, roles = ROLES): GameSetup {
  return {
    players: roles.map((role, i) => ({ name: NAMES[i], character: role, apparentCharacter: role, customInstructions: '' })),
    bluffs: ['Monk', 'Chef', 'Soldier'],
    settings: { ...defaultSettings, backend: 'practice', turnLimit: 0, ...settings },
    instructions: 'Rules.',
  };
}

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

type Script = (player: string, request: TurnRequest) => Record<string, unknown>;

/** Players whose answers come from a script. Records every prompt each one received. */
function scripted(script: Script) {
  const prompts: Record<string, string[]> = {};
  const backend: Backend = async request => {
    const player = request.sessionId || /Your name is (\w+)/.exec(request.prompt)![1];
    (prompts[player] ||= []).push(request.prompt);
    return {
      text: JSON.stringify(script(player, request)),
      sessionId: player, inputTokens: 1, cachedTokens: 1, outputTokens: 1, sessionCostUsd: prompts[player].length,
    };
  };
  return { backend, prompts };
}

const acceptSuggestion = (hold: Hold): HoldAnswer => {
  switch (hold.kind) {
    case 'deaths': return { kind: 'deaths', ids: hold.suggested };
    case 'nightInfo': return { kind: 'nightInfo', texts: Object.fromEntries(hold.drafts.map(d => [d.playerId, d.text])) };
    case 'virgin': return { kind: 'virgin', yes: hold.suggested };
    case 'slayer': return { kind: 'slayer', yes: hold.suggested };
    case 'execution': return { kind: 'execution', ids: hold.suggested ? [hold.suggested] : [] };
    case 'win': return { kind: 'win', winner: hold.winner };
  }
};

const settle = async (game: Game) => {
  do await new Promise(resolve => setTimeout(resolve, 1)); while (game.state.running);
};

/** Plays on, taking every suggestion, until `stop` says so. */
async function play(game: Game, stop: (state: GameState) => boolean) {
  await settle(game);
  for (let i = 0; i < 300 && !stop(game.state); i++) {
    assert.equal(game.state.error, '');
    assert.ok(game.state.hold, 'the game stopped without waiting for the Storyteller');
    game.answer(acceptSuggestion(game.state.hold));
    await settle(game);
  }
}

const newGame = (backend: Backend, random = seeded(7)) => new Game(null, { claude: backend, practice: backend }, () => {}, random);
const atHold = (kind: Hold['kind']) => (state: GameState) => state.hold?.kind === kind;
const idOf = (name: string) => `p${NAMES.indexOf(name) + 1}`;

test('whole games of random players finish', async () => {
  for (let seed = 1; seed <= 25; seed++) {
    const game = newGame(practiceBackend(0, seeded(seed)), seeded(seed));
    game.start(setup());
    await play(game, state => state.phase === 'Over');
    assert.equal(game.state.phase, 'Over', `seed ${seed}`);
  }
});

test('whispers, notes and night information reach only the players they are for', async () => {
  let serial = 0;
  const { backend, prompts } = scripted((player, { hint }) => ({
    note: `note-${player}-${++serial}.`,
    message: `message-${player}-${++serial}.`,
    target: hint.options.filter(name => name !== player).slice(0, hint.count),
    vote: hint.kind === 'vote' ? 'NO' : '',
  }));
  const game = newGame(backend);
  game.start(setup());
  await play(game, state => state.dayNumber === 2 && state.hold?.kind === 'execution');

  const seenBy = (text: string) => NAMES.filter(name => prompts[name].some(prompt => prompt.includes(text)));
  const { log, players } = game.state;
  const name = (id: string) => players.find(p => p.id === id)!.name;

  const whispers = log.filter(e => e.kind === 'whisper');
  assert.ok(whispers.length > 4);
  whispers.forEach(e => assert.ok(seenBy(e.text).every(seer => seer === name(e.to[0])), e.text));
  log.filter(e => e.kind === 'note').forEach(e => assert.deepEqual(seenBy(e.text), []));
  log.filter(e => e.kind === 'storyteller' && e.to.length).forEach(e =>
    assert.ok(seenBy(`tells you privately: ${e.text}`).every(seer => e.to.map(name).includes(seer)), e.text));
  assert.deepEqual(seenBy('Your character is the Imp'), ['Grace']);
});

test('a failed turn resumes without repeating the players who already answered', async () => {
  let failures = 1;
  const asked: string[] = [];
  const { backend } = scripted((player, { hint }) => ({ target: hint.options.slice(0, hint.count) }));
  const game = newGame(async request => {
    const result = await backend(request);
    if (result.sessionId === 'Eve' && failures-- > 0) throw new Error('usage limit reached');
    asked.push(result.sessionId);
    return result;
  });
  game.start(setup());
  await settle(game);
  assert.equal(game.state.error, 'usage limit reached');
  assert.deepEqual(asked, ['Frank']);

  const reloaded = new Game(JSON.parse(JSON.stringify(game.state)), { claude: backend, practice: backend });
  reloaded.resume();
  await settle(reloaded);
  assert.equal(reloaded.state.error, '');
  assert.equal(reloaded.state.hold?.kind, 'nightInfo');
  assert.equal(reloaded.state.usage.turns, 2);
});

test('the game pauses at the turn limit and continues when it is raised', async () => {
  const game = newGame(practiceBackend(0, seeded(3)));
  game.start(setup({ turnLimit: 5 }));
  await settle(game);
  game.answer(acceptSuggestion(game.state.hold!));
  await settle(game);
  assert.match(game.state.error, /limit of 5/);
  game.editSettings({ turnLimit: 0 });
  game.resume();
  await play(game, atHold('execution'));
});

test('a player who names someone invalid is asked again', async () => {
  let tries = 0;
  const { backend, prompts } = scripted((player, { hint }) => {
    if (player === 'Eve' && tries++ === 0) return { target: ['Nobody', 'Alice'] };
    return { target: hint.options.slice(0, hint.count) };
  });
  const game = newGame(backend);
  game.start(setup());
  await settle(game);
  assert.match(prompts.Eve[1], /exactly 2 of these names/);
  assert.equal(game.state.players[4].nightChoice.length, 2);
});

/** Players who stay quiet at night, so a day can be scripted from its nominations and votes. */
async function dayWith(script: Script, roles = ROLES) {
  const { backend } = scripted((player, request) => {
    if (request.hint.kind === 'night') return { target: request.hint.options.slice(0, request.hint.count) };
    return script(player, request);
  });
  const game = newGame(backend);
  game.start(setup({}, roles));
  await play(game, atHold('nightInfo'));
  return game;
}

test('the highest vote is up for execution, and a tie saves both', async () => {
  const yesFor: Record<string, string[]> = { Bob: ['Alice', 'Bob', 'Charlie', 'Dave'], Dave: ['Dave', 'Eve', 'Frank', 'Grace'] };
  const nominee = (prompt: string) => /Vote on executing (\w+)/.exec(prompt)?.[1] || '';
  const script = (tie: boolean): Script => (player, { hint, prompt }) => {
    if (hint.kind === 'nominate' && player === 'Alice') return { target: ['Bob'], conviction: 9 };
    if (hint.kind === 'nominate' && player === 'Eve') return { target: ['Dave'], conviction: 5 };
    if (hint.kind === 'vote') {
      const yes = yesFor[nominee(prompt)].slice(tie || nominee(prompt) === 'Bob' ? 0 : 1);
      return { vote: yes.includes(player) ? 'YES' : 'NO' };
    }
    return {};
  };
  const clear = await dayWith(script(false));
  await play(clear, atHold('execution'));
  assert.equal((clear.state.hold as any).suggested, idOf('Bob'));

  const tied = await dayWith(script(true));
  await play(tied, atHold('execution'));
  assert.equal((tied.state.hold as any).suggested, '');
});

test('a Townsfolk who nominates the Virgin is executed and the day ends', async () => {
  const game = await dayWith((player, { hint }) => (hint.kind === 'nominate' && player === 'Alice' ? { target: ['Charlie'], conviction: 9 } : {}));
  await play(game, atHold('virgin'));
  assert.equal((game.state.hold as any).suggested, true);
  game.answer({ kind: 'virgin', yes: true });
  await settle(game);
  assert.equal(game.state.players[0].isAlive, false);
  assert.equal(game.state.phase, 'Night');
});

test('declining the Virgin ruling carries on with the vote', async () => {
  const game = await dayWith((player, { hint }) => (hint.kind === 'nominate' && player === 'Alice' ? { target: ['Charlie'], conviction: 9 } : { vote: 'NO' }));
  await play(game, atHold('virgin'));
  game.answer({ kind: 'virgin', yes: false });
  await play(game, atHold('execution'));
  assert.ok(game.state.log.some(e => /^Charlie received 0 votes/.test(e.text)));
  assert.equal(game.state.log.filter(e => e.text === 'Alice nominates Charlie.').length, 1);
});

test('the Slayer kills the Imp and good wins, unless a Scarlet Woman takes over', async () => {
  const shoot: Script = (player, { hint }) => (hint.kind === 'comment' && player === 'Dave' ? { slay: 'Grace' } : {});
  // The scripted Poisoner always poisons Alice, so the Slayer is sober.
  const game = await dayWith(shoot);
  await play(game, atHold('win'));
  assert.equal((game.state.hold as any).winner, 'Good');

  const roles = ROLES.map(role => (role === 'Poisoner' ? 'Scarlet Woman' : role));
  const second = await dayWith(shoot, roles);
  await play(second, atHold('execution'));
  assert.equal(second.state.players[5].character, 'Imp');
  assert.equal(second.state.players[6].isAlive, false);
});

test('an Imp who kills themselves passes the Demon to a Minion', async () => {
  const { backend } = scripted((player, { hint }) => {
    if (hint.kind === 'night') return { target: player === 'Grace' ? ['Grace'] : hint.options.slice(0, hint.count) };
    return {};
  });
  const game = newGame(backend);
  game.start(setup());
  await play(game, state => state.dayNumber === 2 && state.hold?.kind === 'execution');
  assert.equal(game.state.players[6].isAlive, false);
  assert.equal(game.state.players[5].character, 'Imp');
});

test('players who invite each other always talk, and lost messages are logged', async () => {
  const invites: Record<string, string> = { Alice: 'Bob', Bob: 'Alice', Charlie: 'Alice', Dave: 'Bob' };
  for (let seed = 1; seed <= 10; seed++) {
    const { backend, prompts } = scripted((player, { hint }) => {
      if (hint.kind === 'night') return { target: hint.options.slice(0, hint.count) };
      if (hint.kind === 'chat') return { target: invites[player] ? [invites[player]] : [], message: `from ${player}` };
      if (hint.kind === 'nominate') return { Alice: { target: ['Dave'], conviction: 9 }, Eve: { target: ['Frank'], conviction: 2 } }[player] || {};
      return {};
    });
    const game = newGame(backend, seeded(seed));
    game.start(setup({ chatRounds: 1, maxNominations: 1 }));
    await play(game, atHold('execution'));
    const { log } = game.state;
    assert.equal(log.filter(e => /are talking privately/.test(e.text)).length, 1, `seed ${seed}`);
    assert.ok(log.some(e => /^(Alice and Bob|Bob and Alice) are talking/.test(e.text)));
    assert.deepEqual(log.filter(e => e.kind === 'whisper').map(e => e.text).sort(), ['from Alice', 'from Bob']);
    const unheard = log.filter(e => e.kind === 'unheard');
    assert.deepEqual(unheard.map(e => e.from).sort(), [idOf('Charlie'), idOf('Dave'), idOf('Eve')]);
    const undelivered = (name: string) => prompts[name].some(prompt => prompt.includes('was not delivered'));
    assert.deepEqual(NAMES.filter(name => prompts[name] && undelivered(name)), ['Charlie', 'Dave']);
  }
});

test('a message written while passing or voting is logged, and the player learns nobody heard it', async () => {
  const { backend, prompts } = scripted((player, { hint }) => {
    if (hint.kind === 'night') return { target: hint.options.slice(0, hint.count) };
    if (hint.kind === 'nominate') return player === 'Alice' ? { target: ['Bob'], conviction: 5, message: 'case' } : player === 'Dave' ? { message: 'my pass' } : {};
    if (hint.kind === 'vote') return { vote: 'NO', message: player === 'Eve' ? 'my vote' : '' };
    return {};
  });
  const game = newGame(backend);
  game.start(setup({ maxNominations: 1 }));
  await play(game, atHold('execution'));
  assert.deepEqual(game.state.log.filter(e => e.kind === 'unheard').map(e => [e.from, e.text]), [[idOf('Dave'), '"my pass"'], [idOf('Eve'), '"my vote"']]);
  assert.ok(prompts.Dave.some(prompt => prompt.includes('because you did not nominate anyone')));
  assert.ok(prompts.Alice.some(prompt => prompt.includes('You made this nomination')));
  assert.ok(!prompts.Bob.some(prompt => prompt.includes('You made this nomination') || prompt.includes('my pass')));
});
