import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_ROLES, blankSeats, dealRoles, defaultSettings, setupProblem, TEAM_COUNTS, typeOf } from '../shared/setup';
import { getRoleTips } from '../shared/roleTips';
import { parseReply } from '../server/reply';

test('every deal is a legal Trouble Brewing setup', () => {
  for (let i = 0; i < 2000; i++) {
    const count = 7 + (i % 4);
    const { players, bluffs } = dealRoles(blankSeats(count));
    assert.equal(setupProblem({ players, bluffs, settings: defaultSettings, instructions: '' }), '');

    const roles = players.map(p => p.character);
    const baron = roles.includes('Baron') ? 2 : 0;
    const ofType = (type: string) => roles.filter(role => typeOf(role) === type).length;
    assert.equal(new Set(roles).size, count);
    assert.equal(ofType('outsider'), TEAM_COUNTS[count].outsider + baron);
    assert.equal(ofType('townsfolk'), TEAM_COUNTS[count].townsfolk - baron);

    const seen = players.flatMap(p => [p.character, p.apparentCharacter]);
    assert.equal(new Set(bluffs).size, 3);
    assert.ok(bluffs.every(role => !seen.includes(role) && ALL_ROLES.includes(role)));
  }
});

test('replies are read even when wrapped in other text', () => {
  const reply = parseReply('Sure:\n```json\n{"message": " hi ", "target": "Bob", "vote": "yes"}\n```');
  assert.deepEqual([reply?.message, reply?.target, reply?.vote], ['hi', ['Bob'], 'YES']);
  assert.equal(parseReply('I pass.'), null);
  assert.equal(parseReply('{broken}'), null);
});

test('every character gets tips for its team, and none are missing', () => {
  for (const role of ALL_ROLES.filter(role => role !== 'Drunk')) {
    const tips = getRoleTips(role);
    assert.match(tips, new RegExp(`=== ${typeOf(role)!.toUpperCase()} TIPS ===`), role);
    assert.match(tips, new RegExp(`=== ${role.toUpperCase()} TIPS ===`), role);
    assert.doesNotMatch(tips, /undefined/);
  }
});
