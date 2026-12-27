import { vi } from 'vitest';

type Prompts = typeof import('@clack/prompts');

/**
 * Factory for `vi.mock('@clack/prompts', ...)`. Stubs the prompt functions and silences log output
 */
export async function mockClackPrompts(
	importOriginal: () => Promise<Prompts>,
	/** override or add exports, e.g. spies wrapping actual behavior */
	extras?: (actual: Prompts) => Record<string, unknown>
): Promise<Prompts> {
	const actual = await importOriginal();
	const log = Object.fromEntries(
		Object.keys(actual.log).map((key) => [key, vi.fn()])
	) as unknown as Prompts['log'];
	return {
		...actual,
		select: vi.fn(),
		multiselect: vi.fn(),
		autocompleteMultiselect: vi.fn(),
		spinner: vi.fn(() => ({
			start: vi.fn(),
			stop: vi.fn(),
			cancel: vi.fn(),
			error: vi.fn(),
			message: vi.fn(),
			clear: vi.fn(),
			isCancelled: false
		})),
		log,
		...extras?.(actual)
	} as Prompts;
}
