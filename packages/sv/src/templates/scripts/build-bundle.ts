import fs from 'node:fs';
import path from 'node:path';
import { mkdirp } from '../../core/fs.ts';

/**
 * Build-time helpers for assembling a content bundle:
 * the file listing half (`files.types=*.json`, `addons/<folder>.json`)
 * and the binary `assets/` half.
 */

/**
 * A content module is the `<name>.ts` implementation plus its `<name>/`
 * content directory, whose files are either text (bundled into the
 * `<name>.json` listing) or binary (bundled into `assets/`).
 */

/** Sorted `/`-separated paths relative to the content directory (posix even on Windows: names are matched by prefix and shipped in dist). */
export function list_content(cwd: string): string[] {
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
