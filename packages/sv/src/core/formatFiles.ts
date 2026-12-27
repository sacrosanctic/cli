import fs from 'node:fs';
import path from 'node:path';
import * as p from '@clack/prompts';
import { color, loadPackageJson, resolveCommand } from '@sveltejs/sv-utils';
import * as walk from 'empathic/walk';
import { exec, NonZeroExitError } from 'tinyexec';
import { isNodeError } from './common.js';
import { detectPackageManager } from './package-manager.ts';
import { findWorkspaceRoot } from './workspace.ts';

/** run the nearest `format`/`fmt` script up to the workspace root */
export async function formatFiles(options: { cwd: string }): Promise<void> {
	p.log.info('Looking for a script to format changes with');
	const script = findFormatScript(options.cwd);
	if (!script) {
		p.log.info(
			`No ${color.command('format')}/${color.command('fmt')} script found, skipping formatting`
		);
		return;
	}

	const packageManager = await detectPackageManager(script.dir);
	const cmd = resolveCommand(packageManager, 'run', [script.name])!;

	const { start, stop } = p.spinner();
	start(`Running ${packageManager} run ${script.name}`);
	const { error } = await run(cmd.command, cmd.args, script.dir);
	if (error !== undefined) {
		if (!fs.existsSync(path.join(script.dir, 'node_modules')) || isCommandNotFound(error)) {
			// the formatter binary is unavailable because dependencies aren't
			// installed yet - an expected situation, not a failure
			stop('Formatting skipped');
			p.log.warn(
				`Dependencies aren't installed yet, so formatting was skipped.\nTo format later, run ${color.command([cmd.command, ...cmd.args].join(' '))}`
			);
		} else {
			stop('Failed to format files');
			p.log.error(error);
		}
		return;
	}
	stop('Successfully formatted files');
}

/** e.g. `'prettier' is not recognized` (Windows), `command not found` (Unix), `Cannot find module` (Node) */
function isCommandNotFound(message: string): boolean {
	return /not recognized|command not found|cannot find module/i.test(message);
}

/** Nearest dir from `cwd` up to the workspace root with a `format` or `fmt` package.json script. */
export function findFormatScript(cwd: string): { dir: string; name: 'format' | 'fmt' } | undefined {
	const workspaceRoot = findWorkspaceRoot(cwd);
	for (const directory of walk.up(path.resolve(cwd), { last: workspaceRoot })) {
		if (!fs.existsSync(path.join(directory, 'package.json'))) return;

		const { data } = loadPackageJson(directory);
		if (data.scripts?.format) return { dir: directory, name: 'format' };
		if (data.scripts?.fmt) return { dir: directory, name: 'fmt' };
	}
	return;
}

async function run(
	command: string,
	args: string[],
	cwd: string
): Promise<{ error?: string; notFound?: boolean }> {
	try {
		await exec(command, args, { nodeOptions: { cwd, stdio: 'pipe' }, throwOnError: true });
		return {};
	} catch (e) {
		if (e instanceof NonZeroExitError) {
			// failures can land on either stream, so report both
			const { stdout, stderr } = e.output ?? {};
			const message = [stderr, stdout].filter(Boolean).join('\n').trim();
			return { error: message };
		}
		if (!isNodeError(e)) return { error: 'unknown error' };
		if (e.code === 'ENOENT') return { notFound: true, error: `${command} not found` };
		return { error: e.message };
	}
}
