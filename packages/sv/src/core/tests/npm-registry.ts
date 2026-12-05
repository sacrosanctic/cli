import { describe, expect, it } from 'vitest';
import { parseNpmSpecifier } from '../npm-registry.ts';

describe('parseNpmSpecifier', () => {
	it.each([
		// [specifier, packageName, tag]
		['name', 'name', 'latest'],
		['name@1.2.3', 'name', '1.2.3'],
		['name@beta', 'name', 'beta'],
		['@scope', '@scope/sv', 'latest'],
		['@scope/name', '@scope/name', 'latest'],
		['@scope/name@1.2.3', '@scope/name', '1.2.3']
	])('parses %s', (specifier, packageName, tag) => {
		expect(parseNpmSpecifier(specifier)).toEqual({ packageName, tag });
	});
});

