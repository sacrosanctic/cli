import fs from 'node:fs';
import path from 'node:path';
import { mkdirp } from '../../core/manifest.ts';

/**
 * Build-time helpers for assembling a manifest:
 * the JSON listing half (`files.types=*.json`, `addons/<folder>.json`)
 * and the binary `assets/` half.
 */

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

/** `DOT-` prefix so dotfiles survive publishing; renamed back at runtime by `unpack_assets()`. */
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
