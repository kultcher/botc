import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { claudeBackend, findClaude, playerEnv } from '../server/claude';

const request = {
  sessionId: '', instructions: 'Rules.', prompt: 'Hello', model: 'sonnet', effort: 'low' as const,
  hint: { kind: 'chat', options: [], count: 0 },
};

/** A stand-in for the claude program that reports what it was given. */
function fakeClaude(body: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'botc-'));
  const program = path.join(dir, 'claude');
  fs.writeFileSync(program, `#!/usr/bin/env node\nconst args = process.argv.slice(2);\nconst input = require('fs').readFileSync(0, 'utf8');\n${body}`, { mode: 0o755 });
  return claudeBackend(dir, program, process.env);
}

test('players run without tools and continue their own session', { skip: process.platform === 'win32' }, async () => {
  const run = fakeClaude('console.log(JSON.stringify({ result: JSON.stringify({ args, input }), session_id: "s1", total_cost_usd: 0.5, usage: { input_tokens: 1, cache_creation_input_tokens: 2, cache_read_input_tokens: 3, output_tokens: 4 } }))');
  const first = await run(request);
  const { args, input } = JSON.parse(first.text);
  assert.equal(input, 'Hello');
  assert.equal(args[args.indexOf('--tools') + 1], '');
  assert.equal(args[args.indexOf('--setting-sources') + 1], '');
  assert.ok(args.includes('--safe-mode') && args.includes('--strict-mcp-config') && args.includes('--session-id'));
  assert.deepEqual([first.inputTokens, first.cachedTokens, first.outputTokens, first.sessionCostUsd], [3, 3, 4, 0.5]);

  const second = JSON.parse((await run({ ...request, sessionId: 's1' })).text);
  assert.equal(second.args[second.args.indexOf('--resume') + 1], 's1');
});

test("Claude's own error message is passed on", { skip: process.platform === 'win32' }, async () => {
  const limit = fakeClaude('console.log(JSON.stringify({ is_error: true, subtype: "success", result: "You have hit your session limit" })); process.exitCode = 1');
  await assert.rejects(limit(request), /session limit/);
  await assert.rejects(fakeClaude('console.error("unknown option"); process.exitCode = 1')(request), /unknown option/);
  await assert.rejects(claudeBackend(os.tmpdir(), '/no/such/claude')(request), /not found/);
});

test('an API key never reaches a player, so games use the subscription', () => {
  const env = playerEnv({ PATH: '/bin', ANTHROPIC_API_KEY: 'k', ANTHROPIC_BASE_URL: 'u', CLAUDECODE: '1', CLAUDE_CONFIG_DIR: '/c' });
  assert.deepEqual(env, { PATH: '/bin', CLAUDE_CONFIG_DIR: '/c', CLAUDE_CODE_DISABLE_ENVIRONMENT_INFO: '1' });
});

test('on Windows the real program is found behind the npm wrapper', () => {
  const exe = 'C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe';
  assert.equal(findClaude({ Path: 'C:\\x;C:\\npm' }, 'win32', file => file === exe), exe);
  assert.equal(findClaude({ CLAUDE_PATH: 'D:\\claude.exe' }, 'win32'), 'D:\\claude.exe');
  assert.equal(findClaude({}, 'linux'), 'claude');
});
