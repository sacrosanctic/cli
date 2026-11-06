import fs from 'node:fs';
import path from 'node:path';
import { sanitizeName } from '@sveltejs/sv-utils';
import * as v from 'valibot';
import { filePaths, ManifestEntry, type PackageJSON } from '../core/common.ts';
import { type LanguageType, type TemplateType } from './templates.ts';
import { mkdirp, dist_dir, invalid_json, copy, replace } from './utils.ts';

export { templates, type TemplateMetadata } from './templates.ts';
export type { TemplateType, LanguageType } from './templates.ts';

export type Options = {
	cwd: string;
	name: string;
	template: TemplateType;
	types: LanguageType;
};

export type File = {
	name: string;
	contents: string;
};

export function create({ cwd, ...options }: Options): void {
	mkdirp(cwd);

	write_template_files(options.template, options.types, options.name, cwd);

	finalize_package_json(cwd, options.name);
}

function write_template_files(template: string, types: LanguageType, name: string, cwd: string) {
	const dir = path.join(dist_dir, 'templates', template);
	copy(path.join(dir, 'assets'), cwd, (file: string) => file.replace('DOT-', '.'));

	const typed_file_path = path.join(dir, `files.types=${types}.json`);
	const shared_file_path = path.join(dir, 'files.shared.json');

	const typed_result = v.safeParse(
		v.pipe(v.string(), v.parseJson(), v.array(ManifestEntry)),
		fs.readFileSync(typed_file_path, 'utf-8')
	);
	if (!typed_result.success) throw invalid_json(typed_file_path, typed_result.issues);

	const shared_result = v.safeParse(
		v.pipe(v.string(), v.parseJson(), v.array(ManifestEntry)),
		fs.readFileSync(shared_file_path, 'utf-8')
	);
	if (!shared_result.success) throw invalid_json(shared_file_path, shared_result.issues);

	const files = [...shared_result.output, ...typed_result.output];

	files.forEach((file) => {
		const dest = path.join(cwd, file.name);
		mkdirp(path.dirname(dest));
		fs.writeFileSync(dest, replace(file.contents, kv(name)));
	});
}

function finalize_package_json(cwd: string, name: string) {
	// 'svelte' comes verbatim from create-vite; its package.json is
	// finalized like every other template's, straight from the manifest
	const pkg_file = path.join(cwd, filePaths.packageJson);
	if (!fs.existsSync(pkg_file)) return;

	const pkg: PackageJSON = JSON.parse(fs.readFileSync(pkg_file, 'utf-8'));

	pkg.name = sanitizeName(name, 'package');

	fs.writeFileSync(pkg_file, JSON.stringify(pkg, null, '\t') + '\n');
}

function kv(name: string): Record<string, string> {
	const protocolName = name.startsWith('@') ? name.split('/')[0] : name;
	return {
		'$SV-PROTOCOL-NAME-TODO$': protocolName,
		'$SV-NAME-TODO$': name
	};
}
