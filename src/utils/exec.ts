/**
 * Safe execution utilities using execFileSync to prevent shell injection
 */

import { execFileSync, type ExecFileSyncOptions } from 'node:child_process';
import { logger } from './logger.js';

export interface ExecResult {
  stdout: string;
  success: boolean;
}

/**
 * Safely execute a command without shell interpolation
 */
export function execSafe(
  command: string,
  args: string[],
  options?: ExecFileSyncOptions
): ExecResult {
  try {
    const stdout = execFileSync(command, args, {
      ...options,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }) as string;
    return { stdout: stdout.trim(), success: true };
  } catch (err) {
    logger.debug({ command, args, err }, 'Command execution failed');
    return { stdout: '', success: false };
  }
}

/**
 * Execute git command safely, preventing command injection via dangerous options
 */
export function gitExec(args: string[], repoPath: string): ExecResult {
  // Block dangerous git flags that can lead to command execution
  // See: https://github.com/justinsteven/advisories/blob/master/2017_git_and_mercurial_code_execution_via_custom_diff_and_merge_tools.md
  const dangerousFlags = [
    '-c',
    '--config',
    '--config-env',
    '--ext-cmd',
    '--exec-path',
    '--upload-pack',
    '--receive-pack',
    '--ssh-command',
    '--template',
  ];

  let commandSeen = false;
  for (const arg of args) {
    const normalizedArg = arg.trim();

    const matchedFlag = dangerousFlags.find((flag) => {
      if (flag.startsWith('--')) {
        return normalizedArg === flag || normalizedArg.startsWith(`${flag}=`);
      }
      return normalizedArg === flag || normalizedArg.startsWith(flag);
    });

    if (matchedFlag) {
      // Special case: allow -c for subcommands that use it legitimately (branch, commit, switch, checkout)
      // but only if it's clearly a subcommand flag (appearing after the command)
      const isSubcommandC =
        matchedFlag === '-c' &&
        commandSeen &&
        args.some((a) => ['branch', 'commit', 'switch', 'checkout'].includes(a));

      if (!isSubcommandC) {
        logger.error({ arg, args }, 'Security violation: Dangerous git argument detected');
        return { stdout: '', success: false };
      }
    }

    if (!commandSeen && !normalizedArg.startsWith('-')) {
      commandSeen = true;
    }
  }

  return execSafe('git', args, { cwd: repoPath });
}
