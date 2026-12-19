import fs from 'node:fs';
import path from 'node:path';
import * as walk from 'empathic/walk';
import { isNodeError } from './common.ts';

/**
 * @returns an absolute path to the `dist` directory
 * containing the packaged manifests (templates and add-on content)
 *
 * this function can be called during runtime or devtime
 */
const resolve_dist_dir = (): string => {
	const root = walk
		.up(import.meta.dirname)
		.find((dir) => fs.existsSync(path.join(dir, 'package.json')));
	if (!root) throw new Error('could not locate package.json');
	return path.join(root, 'dist');
};

export const dist_dir = resolve_dist_dir();

export function mkdirp(dir: string): void {
	try {
		fs.mkdirSync(dir, { recursive: true });
	} catch (err) {
		if (isNodeError(err) && err.code === 'EEXIST') return;
		throw err;
	}
}

function identity<T>(x: T): T {
	return x;
}

export function replace(contents: string, kv: Record<string, string>): string {
	for (const [key, value] of Object.entries(kv)) {
		contents = contents.replaceAll(key, value);
	}
	return contents;
}

export function kv(name: string): Record<string, string> {
	const protocolName = name.startsWith('@') ? name.split('/')[0] : name;
	return {
		'$SV-PROTOCOL-NAME-TODO$': protocolName,
		'$SV-NAME-TODO$': name
	};
}

// files that have kv's in the contents that we replace
const withReplaceExtensions = ['.md', '.js', '.ts', '.json'];

export function copy(
	from: string,
	to: string,
	rename: (basename: string) => string = identity,
	kv: Record<string, string> = {}
): void {
	if (!fs.existsSync(from)) return;
	const stats = fs.statSync(from);

	if (stats.isDirectory()) {
		fs.readdirSync(from).forEach((file) => {
			copy(path.join(from, file), path.join(to, rename(file)), rename, kv);
		});
	} else {
		mkdirp(path.dirname(to));
		if (withReplaceExtensions.some((ext) => from.endsWith(ext))) {
			fs.writeFileSync(to, replace(fs.readFileSync(from, 'utf-8'), kv));
		} else {
			fs.copyFileSync(from, to);
		}
	}
}

/** Copy a packaged `assets/` directory into the project, undoing the `DOT-`
 *  prefix and substituting placeholders in text assets. */
export function unpack_assets(from: string, to: string, kv: Record<string, string> = {}): void {
	copy(from, to, (name) => name.replace('DOT-', '.'), kv);
}
