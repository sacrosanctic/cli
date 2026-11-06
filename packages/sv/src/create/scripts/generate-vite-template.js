import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveAsset, listFiles, mkdirp, isBinaryFile } from '../utils.ts';

/** @import { File, LanguageType } from '../index.ts' */

/**
 * Generates the 'svelte' template (vite-only, no SvelteKit) from create-vite bundled templates.
 * This template is internal-only and not shown in CLI prompts.
 * @param {string} dist
 */
export function generate_vite_template(dist) {
	const dir = path.join(dist, 'templates', 'svelte');
	const assets = path.join(dir, 'assets');
	mkdirp(assets);

	/** @type {Record<LanguageType, File[]>} */
	const types = {
		typescript: [],
		checkjs: [], // not used for vite template
		none: []
	};

	/** @type {File[]} */
	const shared = [];

	// Process both JS and TS variants
	/** @type {{ src: string; lang: LanguageType }[]} */
	const variants = [
		{ src: 'template-svelte', lang: 'none' },
		{ src: 'template-svelte-ts', lang: 'typescript' }
	];

	const createVitePackageJson = fileURLToPath(import.meta.resolve('create-vite/package.json'));
	const createVitePath = path.dirname(createVitePackageJson);
	for (const { src, lang } of variants) {
		const srcDir = path.join(createVitePath, src);

		for (const name of listFiles(srcDir)) {
			const srcPath = path.join(srcDir, name);

			// create-vite replaces '_' with '.' in template file names because npm strips leading dots on publish
			if (name === '_gitignore') {
				if (lang === 'none')
					shared.push({ name: '.gitignore', contents: fs.readFileSync(srcPath, 'utf8') });
				continue;
			}

			if (isBinaryFile(srcPath)) {
				if (lang === 'none') saveAsset({ from: srcPath, assetsDir: assets, name });
				continue;
			}

			const contents = fs.readFileSync(srcPath, 'utf8');

			// Skip jsconfig.json for TS variant, skip tsconfig.json for JS variant
			if (name === 'jsconfig.json' && lang === 'typescript') continue;
			if (name === 'tsconfig.json' && lang === 'none') continue;

			types[lang].push({ name, contents });
		}
	}

	// identical files across every used language variant belong in
	// `files.shared.json` instead of being duplicated per variant
	const variant_langs = /** @type {LanguageType[]} */ (['typescript', 'none']);
	for (const name of new Set([...types.typescript, ...types.none].map((file) => file.name))) {
		const entries = variant_langs.map((lang) => types[lang].find((file) => file.name === name));
		const contents = entries[0]?.contents;
		if (contents === undefined || !entries.every((entry) => entry?.contents === contents)) continue;
		shared.push({ name, contents });
		for (const lang of variant_langs) {
			types[lang] = types[lang].filter((file) => file.name !== name);
		}
	}

	// Write meta.json (internal template, minimal metadata)
	fs.writeFileSync(
		path.join(dir, 'meta.json'),
		JSON.stringify(
			{ title: 'Svelte', description: 'Vite + Svelte template (internal)' },
			null,
			'\t'
		)
	);

	if (shared.length > 0) {
		fs.writeFileSync(path.join(dir, 'files.shared.json'), JSON.stringify(shared, null, '\t'));
	}

	// Write files for each language type
	fs.writeFileSync(
		path.join(dir, 'files.types=typescript.json'),
		JSON.stringify(types.typescript, null, '\t')
	);
	fs.writeFileSync(
		path.join(dir, 'files.types=checkjs.json'),
		JSON.stringify([], null, '\t') // empty, not supported for vite template
	);
	fs.writeFileSync(path.join(dir, 'files.types=none.json'), JSON.stringify(types.none, null, '\t'));
}
