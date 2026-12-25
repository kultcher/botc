import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Backend } from './backend';

const TURN_TIMEOUT_MS = 5 * 60_000;

/**
 * Finds the Claude Code program. On Windows, npm installs a `claude.cmd` wrapper that Node
 * can't start directly, so look for the real .exe.
 */
export function findClaude(env = process.env, platform = process.platform, exists = fs.existsSync): string {
  if (env.CLAUDE_PATH) return env.CLAUDE_PATH;
  if (platform !== 'win32') return 'claude';

  const folders = (env.PATH || env.Path || '').split(';').filter(Boolean);
  const candidates = [
    ...folders.map(folder => path.win32.join(folder, 'claude.exe')),
    path.win32.join(env.USERPROFILE || os.homedir(), '.local', 'bin', 'claude.exe'),
    ...folders.map(folder => path.win32.join(folder, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')),
  ];
  return candidates.find(candidate => exists(candidate)) || 'claude.exe';
}

/**
 * An API key in the environment would take priority over the subscription and bill the key.
 * The CLAUDE* variables of a Claude Code session that started this server don't apply to players.
 */
export function playerEnv(env = process.env): NodeJS.ProcessEnv {
  const keep = new Set(['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN']);
  return {
    ...Object.fromEntries(Object.entries(env).filter(([name]) => keep.has(name) || !/^(ANTHROPIC_|CLAUDE)/i.test(name))),
    // Leaves out the note about this computer and its folders. Not in the docs. Works in 2.1.358, does nothing in 2.1.337.
    CLAUDE_CODE_DISABLE_ENVIRONMENT_INFO: '1',
  };
}

export function claudeBackend(dataDir: string, command = findClaude(), env = playerEnv()): Backend {
  // Every player runs in the same empty folder: there is nothing to read, and matching
  // sessions can share the cached copy of the rules.
  const cwd = path.join(dataDir, 'town');
  fs.mkdirSync(cwd, { recursive: true });
  const instructionsFile = path.join(dataDir, 'instructions.txt');

  return ({ sessionId, instructions, prompt, model, effort }) => {
    if (!fs.existsSync(instructionsFile) || fs.readFileSync(instructionsFile, 'utf8') !== instructions) {
      fs.writeFileSync(instructionsFile, instructions);
    }
    const args = [
      '-p',
      '--output-format', 'json',
      '--model', model,
      '--effort', effort,
      '--system-prompt-file', instructionsFile,
      // No tools, plugins, connectors or CLAUDE.md files: a player knows only what the game tells it.
      '--tools', '',
      '--safe-mode',
      '--strict-mcp-config',
      // Ignores personal settings such as the output style, which would otherwise be added to every prompt.
      '--setting-sources', '',
      ...(sessionId ? ['--resume', sessionId] : ['--session-id', randomUUID()]),
    ];

    return new Promise((resolve, reject) => {
      const child = spawn(command, args, { cwd, env, windowsHide: true });
      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error('Claude took more than 5 minutes to answer.'));
      }, TURN_TIMEOUT_MS);

      child.stdout.setEncoding('utf8').on('data', chunk => (stdout += chunk));
      child.stderr.setEncoding('utf8').on('data', chunk => (stderr += chunk));
      child.stdin.on('error', () => {}); // The close handler reports why the program stopped early.
      child.on('error', (error: NodeJS.ErrnoException) => {
        clearTimeout(timer);
        reject(error.code === 'ENOENT'
          ? new Error('Claude Code was not found. Install it, or set CLAUDE_PATH to its location.')
          : error);
      });
      child.on('close', code => {
        clearTimeout(timer);
        let result: any;
        try {
          result = JSON.parse(stdout);
        } catch {
          return reject(new Error(stderr.trim() || stdout.trim() || `Claude Code stopped with code ${code}.`));
        }
        if (result.is_error || typeof result.result !== 'string') {
          return reject(new Error(result.result || `Claude Code reported ${result.subtype}.`));
        }
        const usage = result.usage || {};
        resolve({
          text: result.result,
          sessionId: result.session_id,
          inputTokens: (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0),
          cachedTokens: usage.cache_read_input_tokens || 0,
          outputTokens: usage.output_tokens || 0,
          sessionCostUsd: result.total_cost_usd || 0,
        });
      });
      child.stdin.end(prompt);
    });
  };
}
