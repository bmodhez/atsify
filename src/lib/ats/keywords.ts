import type { KeywordHit } from './types';
import { ALL_ALIASES, STOPWORDS, lookupSkill } from './skills';
import { normalize, tokenize, stem, countPhrase } from './text';

interface ExtractedTerm {
	term: string;
	category: KeywordHit['category'];
	jdCount: number;
	weight: number;
}

/**
 * Extract weighted keywords from a job description.
 *
 * Strategy:
 *  1. Phrase-scan for known skills/tools (multi-word aware, alias-resolved).
 *  2. Frequency-extract remaining significant single terms (TF, stopword-filtered).
 *  3. Weight by frequency + emphasis (terms near "required/must" rank higher).
 */
export function extractJdKeywords(jd: string): ExtractedTerm[] {
	const text = normalize(jd);
	const lower = text.toLowerCase();

	// Emphasis regions: lines mentioning required/must-have get a multiplier
	const emphasizedLines = lower
		.split('\n')
		.filter((l) => /(required|must|essential|mandatory|need|proficient|expert)/.test(l))
		.join('\n');

	const found = new Map<string, ExtractedTerm>();

	// ── 1. Known skills (alias / phrase aware) ──────────────────────
	const consumed = new Set<string>(); // canonical terms already captured
	for (const { alias, def } of ALL_ALIASES) {
		if (consumed.has(def.canonical)) continue;
		const count = countPhrase(lower, alias);
		if (count > 0) {
			const emphasized = countPhrase(emphasizedLines, alias) > 0 ? 1.6 : 1;
			// Base weight by category importance
			const catBase =
				def.category === 'skill' ? 1.0 :
				def.category === 'tool' ? 0.95 :
				def.category === 'soft' ? 0.6 : 0.8;
			const weight = (1 + Math.log2(1 + count)) * catBase * emphasized;
			found.set(def.canonical, {
				term: def.canonical,
				category: def.category,
				jdCount: count,
				weight,
			});
			consumed.add(def.canonical);
		}
	}

	// ── 2. Significant non-skill terms (TF) ─────────────────────────
	const tokens = tokenize(text);
	const freq = new Map<string, { surface: string; n: number }>();
	for (const tok of tokens) {
		if (tok.length < 3) continue;
		if (STOPWORDS.has(tok)) continue;
		if (/^\d+$/.test(tok)) continue;
		// Skip tokens already covered by a known skill alias
		if (lookupSkill(tok)) continue;
		const s = stem(tok);
		const cur = freq.get(s);
		if (cur) cur.n += 1;
		else freq.set(s, { surface: tok, n: 1 });
	}

	// Take meaningful repeated terms (appearing >= 2 times) as soft "terms"
	const termCandidates = [...freq.entries()]
		.filter(([, v]) => v.n >= 2)
		.sort((a, b) => b[1].n - a[1].n)
		.slice(0, 14);

	for (const [, v] of termCandidates) {
		const display = v.surface.charAt(0).toUpperCase() + v.surface.slice(1);
		if (found.has(display)) continue;
		const emphasized = countPhrase(emphasizedLines, v.surface) > 0 ? 1.4 : 1;
		const weight = (0.5 + Math.log2(1 + v.n)) * 0.55 * emphasized;
		found.set(display, {
			term: display,
			category: 'term',
			jdCount: v.n,
			weight,
		});
	}

	return [...found.values()].sort((a, b) => b.weight - a.weight);
}

/**
 * Match extracted JD keywords against the resume text.
 * Returns hits with matched flag + resume counts.
 */
export function matchKeywords(jdTerms: ExtractedTerm[], resumeText: string): KeywordHit[] {
	const resumeLower = normalize(resumeText).toLowerCase();

	return jdTerms.map((t) => {
		// For known skills, check all aliases; for plain terms, check the surface + stem
		let resumeCount = 0;
		const def = lookupSkill(t.term);
		if (def) {
			for (const alias of [def.canonical.toLowerCase(), ...def.aliases]) {
				resumeCount += countPhrase(resumeLower, alias);
			}
		} else {
			resumeCount = countPhrase(resumeLower, t.term.toLowerCase());
			if (resumeCount === 0) {
				// fall back to stem-based contains
				const s = stem(t.term);
				if (s.length >= 4 && resumeLower.includes(s)) resumeCount = 1;
			}
		}

		return {
			term: t.term,
			weight: t.weight,
			jdCount: t.jdCount,
			resumeCount,
			matched: resumeCount > 0,
			category: t.category,
		};
	});
}

/** Weighted keyword coverage 0–100. */
export function keywordCoverage(hits: KeywordHit[]): number {
	if (hits.length === 0) return 0;
	const totalW = hits.reduce((s, h) => s + h.weight, 0);
	const matchedW = hits.reduce((s, h) => s + (h.matched ? h.weight : 0), 0);
	if (totalW === 0) return 0;
	return Math.round((matchedW / totalW) * 100);
}
