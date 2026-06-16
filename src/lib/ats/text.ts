// ── Text normalization, tokenization & light stemming ─────────────

/** Normalize unicode, collapse whitespace, unify dashes/quotes. */
export function normalize(text: string): string {
	return text
		.normalize('NFKD')
		.replace(/[\u2018\u2019]/g, "'")
		.replace(/[\u201C\u201D]/g, '"')
		.replace(/[\u2013\u2014]/g, '-')
		.replace(/\u00A0/g, ' ')
		.replace(/\t/g, ' ')
		.replace(/\r\n?/g, '\n');
}

/** Lowercased word tokens (keeps +, #, . for terms like c++, c#, node.js). */
export function tokenize(text: string): string[] {
	const lower = normalize(text).toLowerCase();
	const matches = lower.match(/[a-z0-9][a-z0-9+#.\-]*[a-z0-9+#]|[a-z0-9]/g);
	return matches ?? [];
}

/** Split into non-empty trimmed lines. */
export function toLines(text: string): string[] {
	return normalize(text)
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean);
}

/**
 * Very light stemmer — strips common inflectional suffixes so that
 * "managed/managing/manages" all collapse to a comparable root.
 * Intentionally conservative to avoid false collisions.
 */
export function stem(word: string): string {
	let w = word.toLowerCase();
	if (w.length <= 4) return w;
	// order matters: longest suffixes first
	const rules: [RegExp, string][] = [
		[/ization$/, 'ize'],
		[/iveness$/, 'ive'],
		[/fulness$/, 'ful'],
		[/ousness$/, 'ous'],
		[/ ?ements$/, 'ement'],
		[/ments$/, 'ment'],
		[/ing$/, ''],
		[/edly$/, ''],
		[/ed$/, ''],
		[/ies$/, 'y'],
		[/es$/, ''],
		[/s$/, ''],
		[/ly$/, ''],
	];
	for (const [re, rep] of rules) {
		if (re.test(w)) {
			const next = w.replace(re, rep);
			if (next.length >= 3) {
				w = next;
				break;
			}
		}
	}
	return w;
}

/** Build a frequency map of stemmed tokens. */
export function termFrequencies(tokens: string[]): Map<string, number> {
	const freq = new Map<string, number>();
	for (const t of tokens) {
		const s = stem(t);
		freq.set(s, (freq.get(s) ?? 0) + 1);
	}
	return freq;
}

/** Count occurrences of a (possibly multi-word) phrase in normalized lowercased text. */
export function countPhrase(haystackLower: string, phrase: string): number {
	const p = phrase.toLowerCase();
	if (!p) return 0;
	// Word-boundary-ish: ensure phrase isn't inside a larger word
	let count = 0;
	let idx = 0;
	while ((idx = haystackLower.indexOf(p, idx)) !== -1) {
		const before = idx === 0 ? ' ' : haystackLower[idx - 1];
		const after = idx + p.length >= haystackLower.length ? ' ' : haystackLower[idx + p.length];
		const boundaryBefore = !/[a-z0-9]/.test(before);
		const boundaryAfter = !/[a-z0-9+#]/.test(after);
		if (boundaryBefore && boundaryAfter) count += 1;
		idx += p.length;
	}
	return count;
}

export function wordCount(text: string): number {
	return tokenize(text).length;
}
