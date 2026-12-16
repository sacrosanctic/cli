/**
 * Pairs package-manager command resolution with `tinyexec`, so call sites go straight
 * from "which package manager" to a running process. npm's `--yes` for `execute` is
 * handled by `resolveCommandArgs`.
 */
import { resolveCommandArgs, type AgentName, type Command } from '@sveltejs/sv-utils';
import { exec, execSync } from 'tinyexec';

type ExecOptions = NonNullable<Parameters<typeof exec>[2]>;
type ExecSyncOptions = NonNullable<Parameters<typeof execSync>[2]>;

/**
 * Resolves the package-manager command and spawns it. Returns the ongoing process, so
 * callers can either `await` it or stream its output lines.
 */
export function pmExec(
	agent: AgentName,
	command: Command,
	args: string[] = [],
	options?: ExecOptions
) {
	const [binary, ...resolved] = resolveCommandArgs(agent, command, args);
	return exec(binary, resolved, options);
}

/** Sync counterpart of {@link pmExec}. */
export function pmExecSync(
	agent: AgentName,
	command: Command,
	args: string[] = [],
	options?: ExecSyncOptions
) {
	const [binary, ...resolved] = resolveCommandArgs(agent, command, args);
	return execSync(binary, resolved, options);
}
