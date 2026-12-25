import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSystemInstructions } from '../shared/instructions';
import { newSetup } from '../shared/setup';
import { LogEntry } from '../shared/types';
import { emptyGame } from '../server/engine';
import { upgradeGame } from '../server/upgrade';

const OLD_LINE = '- thoughts: Your private reasoning, suspicions, bluff plan and trust list, in a few sentences. No other player ever sees this.';

test('a game saved with the old "thoughts" request carries on in fresh sessions', () => {
  const game = emptyGame(newSetup());
  game.instructions = `My own house rule.\n{"thoughts": "", "message": ""}\n${OLD_LINE}`;
  const entry = (kind: string, from: string, to: string[], text: string) =>
    game.log.push({ id: game.log.length + 1, tag: 'Day 1', kind, from, to, text } as LogEntry);
  entry('system', '', [], 'Day 1 begins.');
  entry('thought', 'p1', [], 'old thought');
  entry('night', 'p1', [], 'Monk chose Bob.');
  entry('storyteller', '', ['p2'], 'for Bob only');
  entry('whisper', 'p1', ['p2'], 'psst');
  entry('public', 'p2', [], 'hello town');
  const [alice, bob, charlie] = game.players;
  Object.assign(alice, { sessionId: 'a', costUsd: 1, inbox: ['TOWN: Day 1 begins.'] });
  bob.sessionId = 'b';
  charlie.inbox = ['not asked yet'];

  upgradeGame(game);

  assert.match(game.instructions, /^My own house rule\.\n\{"note": "", "message": ""\}\n- note: /);
  assert.deepEqual([alice.sessionId, bob.sessionId, alice.costUsd], ['', '', 0]);
  assert.match(alice.inbox[0], /Your name is Alice/);
  assert.deepEqual(alice.inbox.slice(1), [
    'TOWN: Day 1 begins.', 'Your night choice: Monk chose Bob.', 'You told Bob privately: "psst"', 'Bob says publicly: "hello town"',
  ]);
  assert.deepEqual(bob.inbox.slice(1), [
    'TOWN: Day 1 begins.', 'The Storyteller tells you privately: for Bob only', 'Private message from Alice: "psst"', 'You said publicly: "hello town"',
  ]);
  assert.deepEqual(charlie.inbox, ['not asked yet']);
  assert.equal(game.log[1].kind, 'note');
});

test('upgrading the original instructions gives the current ones', () => {
  const game = emptyGame(newSetup());
  game.instructions = oldInstructions();
  assert.equal(upgradeGame(game)!.instructions, defaultSystemInstructions);
});

test('an up-to-date game keeps its sessions', () => {
  const game = emptyGame(newSetup());
  game.players[0].sessionId = 'a';
  assert.equal(upgradeGame(game)!.players[0].sessionId, 'a');
  assert.equal(upgradeGame(null), null);
});

function oldInstructions() {
  return defaultSystemInstructions
    .replace('if so, your case against them.', 'if so, the reasoning.')
    .replace("the accuser's case is read", "the accuser's reasoning is read")
    .replace('talk and take part normally', 'talk and reason normally')
    .replace('{"note": ""', '{"thoughts": ""')
    .replace(/^- note:.*$/m, OLD_LINE)
    .replace('or private chat contents in "message"', 'private chat contents, or private reasoning in "message"');
}
