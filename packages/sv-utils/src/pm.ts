/**
 * Thin wrapper around [`package-manager-detector`](https://github.com/antfu/package-manager-detector).
 * Only the symbols re-exported from the package root are public — we keep this module small and
 * avoid exposing the full upstream surface.
 */
import {
	resolveCommand as _resolveCommand,
	type Agent,
	type Command
} from 'package-manager-detector';

export {
	AGENTS,
	type AgentName,
	COMMANDS,
	type Command,
	constructCommand,
	detect,
	resolveCommand
} from 'package-manager-detector';

/** Resolves the package-manager command as an argument array — use when spawning a process. */
export function resolveCommandArray(agent: Agent, command: Command, args: string[] = []): string[] {
	const cmd = _resolveCommand(agent, command, args)!;
	return [cmd.command, ...cmd.args];
}

/**
 * Resolves the package-manager command as an argument array, auto-prepending npm's
 * `--yes` for `execute` so the "Need to install the following packages:" prompt is
 * skipped (npm is the only agent that prompts; only `execute` downloads from the registry).
 */
export function resolveCommandArgs(agent: Agent, command: Command, args: string[] = []): string[] {
	const cmd = _resolveCommand(agent, command, args)!;
	return [cmd.command, ...(command === 'execute' && agent === 'npm' ? ['--yes'] : []), ...cmd.args];
}

/**
 * Resolves the package-manager command as a human-readable string — use for display,
 * READMEs and package.json scripts.
 */
export function pmCommand(agent: Agent, command: Command, args: string[] = []): string {
	return resolveCommandArray(agent, command, args).join(' ');
}
