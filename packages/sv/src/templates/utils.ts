import fs from 'node:fs';
import path from 'node:path';
import * as walk from 'empathic/walk';
import { isNodeError } from '../core/common.ts';

/**
 * @returns an absolute path to the `dist` directory
 * containing templates and add-on content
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

/** Sorted `/`-separated paths relative to `cwd` (posix even on Windows: names are matched by prefix and shipped in dist). */
export function listFiles(cwd: string): string[] {
	return fs
		.readdirSync(cwd, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map(({ parentPath, name }) =>
			path.posix.join(path.relative(cwd, parentPath).replaceAll(path.sep, '/'), name)
		)
		.sort();
}

const BINARY_EXTENSION = new Set(['.png']);
const TEXT_EXTENSION = new Set([
	'.css',
	'.html',
	'.js',
	'.json',
	'.md',
	'.svelte',
	'.svg',
	'.ts',
	'.txt',
	'.yml'
]);
const TEXT_EXTENSIONLESS = new Set(['.gitignore']);
export function isBinaryFile(file_path: string): boolean {
	const extension = path.extname(file_path).toLowerCase();
	if (BINARY_EXTENSION.has(extension)) return true;
	if (TEXT_EXTENSION.has(extension)) return false;
	if (TEXT_EXTENSIONLESS.has(path.basename(file_path).toLowerCase())) return false;

	// not in any list — sniff the content to decide
	const buffer = fs.readFileSync(file_path);
	// a NUL byte never appears in utf8 text; utf16 also starts with one
	let text = !buffer.includes(0);
	if (text) {
		// invalid utf8 is not expected for text files, so treat it as binary
		try {
			new TextDecoder('utf-8', { fatal: true }).decode(buffer);
		} catch {
			text = false;
		}
	}

	console.warn(
		`${path.basename(file_path)} was sniffed. If performance is degraded, consider adding it to a list in ${import.meta.dirname}.`
	);

	return !text;
}

/** `DOT-` prefix so dotfiles survive publishing; renamed back at runtime by `fetchAssets()`. */
export function saveAsset({
	from,
	assetsDir,
	name,
	destName
}: {
	from: string;
	assetsDir: string;
	name: string;
	destName?: string;
}): string {
	const dest = path.join(assetsDir, (destName ?? name).replace(/^\./, 'DOT-'));
	mkdirp(path.dirname(dest));
	fs.copyFileSync(from, dest);
	return dest;
}
