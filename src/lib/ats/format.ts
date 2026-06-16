import type { FormatIssue } from './types';
import { ACTION_VERBS } from './skills';
import { normalize, toLines, tokenize, stem } from './text';

export interface ReadabilityStats {
	wordCount: number;
	bulletCount: number;
	quantifiedBullets: number;
	actionVerbCount: number;
	avgBulletWords: number;
	readingMinutes: number;
}

const BULLET_RE = /^[\s]*([•●◦▪‣·*\-–—]|\d+[.)])\s+/;
const NUMBER_RE = /(\$|₹|€|£)?\s?\d[\d,.]*\s?(%|k|m|bn|x|hrs?|hours?|days?|weeks?|months?|years?|users?|customers?|requests?|million|billion|\+)?/i;

export function computeReadability(resumeText: string): ReadabilityStats {
	const text = normalize(resumeText);
	const lines = toLines(text);
	const tokens = tokenize(text);
	const wordCount = tokens.length;

	let bulletCount = 0;
	let quantifiedBullets = 0;
	let actionVerbCount = 0;
	let bulletWordTotal = 0;

	for (const line of lines) {
		const isBullet = BULLET_RE.test(line);
		const content = line.replace(BULLET_RE, '').trim();
		if (!isBullet) continue;
		bulletCount += 1;
		const words = content.split(/\s+/).filter(Boolean);
		bulletWordTotal += words.length;

		// Quantified if it contains a meaningful number/metric
		if (/\d/.test(content) && NUMBER_RE.test(content)) quantifiedBullets += 1;

		// Action verb if the first word (stemmed) is a known strong verb
		const first = (words[0] ?? '').toLowerCase().replace(/[^a-z]/g, '');
		if (ACTION_VERBS.has(first) || ACTION_VERBS.has(stem(first))) actionVerbCount += 1;
	}

	const avgBulletWords = bulletCount ? Math.round(bulletWordTotal / bulletCount) : 0;
	const readingMinutes = Math.max(1, Math.round(wordCount / 200));

	return { wordCount, bulletCount, quantifiedBullets, actionVerbCount, avgBulletWords, readingMinutes };
}

/**
 * Detect ATS parsing / formatting risks from the extracted text.
 * Note: we only see text, so we infer risks from structural signals.
 */
export function detectFormatIssues(resumeText: string, stats: ReadabilityStats): FormatIssue[] {
	const text = normalize(resumeText);
	const lines = toLines(text);
	const issues: FormatIssue[] = [];

	// 1. Length sanity
	if (stats.wordCount < 200) {
		issues.push({
			id: 'too-short',
			severity: 'high',
			title: 'Resume looks too short',
			detail: `Only ~${stats.wordCount} words detected. ATS parsers and recruiters expect 350–800 words for most roles.`,
		});
	} else if (stats.wordCount > 1200) {
		issues.push({
			id: 'too-long',
			severity: 'medium',
			title: 'Resume may be too long',
			detail: `~${stats.wordCount} words detected. Aim for 1–2 pages so the most relevant content stays above the fold.`,
		});
	}

	// 2. Bullet usage
	if (stats.bulletCount < 4) {
		issues.push({
			id: 'few-bullets',
			severity: 'medium',
			title: 'Few bullet points detected',
			detail: 'ATS and recruiters parse bullet points more reliably than dense paragraphs. Use 3–6 bullets per role.',
		});
	}

	// 3. Quantified impact
	if (stats.bulletCount > 0 && stats.quantifiedBullets / stats.bulletCount < 0.3) {
		issues.push({
			id: 'low-quantification',
			severity: 'medium',
			title: 'Add measurable impact',
			detail: `Only ${stats.quantifiedBullets}/${stats.bulletCount} bullets include metrics. Quantify results (%, time saved, scale) to stand out.`,
		});
	}

	// 4. Action verbs
	if (stats.bulletCount > 0 && stats.actionVerbCount / stats.bulletCount < 0.4) {
		issues.push({
			id: 'weak-verbs',
			severity: 'low',
			title: 'Start bullets with strong action verbs',
			detail: 'Lead with verbs like Led, Built, Optimized, Reduced. This improves scannability and keyword strength.',
		});
	}

	// 5. Tables / columns heuristic (lots of multi-space gaps → column layout)
	const columnish = lines.filter((l) => /\S {3,}\S/.test(l)).length;
	if (columnish > lines.length * 0.25 && lines.length > 10) {
		issues.push({
			id: 'columns',
			severity: 'high',
			title: 'Possible multi-column / table layout',
			detail: 'Detected spacing patterns that suggest tables or columns. Many ATS parsers scramble these. Prefer a single-column layout.',
		});
	}

	// 6. Special characters / glyphs that some parsers choke on
	if (/[^\x00-\x7F]/.test(text)) {
		const weird = (text.match(/[^\x00-\x7F]/g) ?? []).filter((c) => !'•●◦▪‣·–—₹€£'.includes(c));
		if (weird.length > 8) {
			issues.push({
				id: 'special-chars',
				severity: 'low',
				title: 'Non-standard characters found',
				detail: 'Several non-ASCII glyphs detected. Decorative icons/fonts can break ATS text extraction. Keep symbols minimal.',
			});
		}
	}

	// 7. Long bullets
	if (stats.avgBulletWords > 32) {
		issues.push({
			id: 'long-bullets',
			severity: 'low',
			title: 'Bullets are long',
			detail: `Average bullet is ~${stats.avgBulletWords} words. Tighten to 1–2 lines (under ~28 words) for readability.`,
		});
	}

	return issues;
}

/** Parsability score 0–100 derived from issue severity. */
export function parsabilityScore(issues: FormatIssue[]): number {
	let penalty = 0;
	for (const i of issues) {
		penalty += i.severity === 'high' ? 22 : i.severity === 'medium' ? 11 : 5;
	}
	return Math.max(0, 100 - penalty);
}
