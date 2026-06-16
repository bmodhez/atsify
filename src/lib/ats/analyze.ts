import type {
	AnalyzeInput,
	AnalysisResult,
	Recommendation,
	SubScore,
	KeywordHit,
} from './types';
import { extractJdKeywords, matchKeywords, keywordCoverage } from './keywords';
import { detectSections } from './sections';
import { computeReadability, detectFormatIssues, parsabilityScore } from './format';
import { getCompanyProfile } from './companies';
import { normalize, countPhrase } from './text';

/**
 * Core ATS analysis. Pure, deterministic, fast (sub-10ms typical).
 * No external API calls — this is the competitive speed advantage.
 */
export function analyzeResume(input: AnalyzeInput): AnalysisResult {
	const t0 = performance.now();

	const resumeText = normalize(input.resumeText ?? '');
	const jd = (input.jobDescription ?? '').trim();
	const hasJd = jd.length > 30;
	const profile = getCompanyProfile(input.company);

	// ── Sections & readability ──────────────────────────────────────
	const sections = detectSections(resumeText);
	const stats = computeReadability(resumeText);
	const formatIssues = detectFormatIssues(resumeText, stats);

	// ── Keywords (only meaningful with a JD) ────────────────────────
	let matched: KeywordHit[] = [];
	let missing: KeywordHit[] = [];
	let coverage = 0;

	if (hasJd) {
		const jdTerms = extractJdKeywords(jd);
		const hits = matchKeywords(jdTerms, resumeText);
		matched = hits.filter((h) => h.matched).sort((a, b) => b.weight - a.weight);
		missing = hits.filter((h) => !h.matched).sort((a, b) => b.weight - a.weight);
		coverage = keywordCoverage(hits);
	}

	// ── Sub-scores ──────────────────────────────────────────────────
	const skillHits = [...matched, ...missing].filter((h) => h.category === 'skill' || h.category === 'tool');
	const skillsScore = hasJd ? coverageOf(skillHits) : sectionSkillFallback(sections.skills, stats);

	const experienceScore = scoreExperience(resumeText, stats, hasJd, matched);
	const readabilityScore = scoreReadability(stats);
	const formattingScore = scoreFormatting(sections, formatIssues);
	const parsScore = parsabilityScore(formatIssues);
	const keywordsScore = hasJd ? coverage : neutralNoJd(sections, stats);

	// Base weights (sum ≈ 1). Re-weighted by company profile + JD presence.
	const baseWeights = {
		keywords: hasJd ? 0.30 : 0.10,
		skills: hasJd ? 0.20 : 0.18,
		experience: 0.18,
		readability: 0.12,
		formatting: 0.10,
		parsability: hasJd ? 0.10 : 0.20,
	};

	// Apply company multipliers then renormalize
	const tuned = applyCompanyWeights(baseWeights, profile.weights);

	const subScores = {
		keywords: sub(keywordsScore, tuned.keywords, 'Keyword match'),
		skills: sub(skillsScore, tuned.skills, 'Skills match'),
		experience: sub(experienceScore, tuned.experience, 'Experience match'),
		readability: sub(readabilityScore, tuned.readability, 'Readability'),
		formatting: sub(formattingScore, tuned.formatting, 'Format & structure'),
		parsability: sub(parsScore, tuned.parsability, 'ATS parsability'),
	};

	const score = Math.round(
		Object.values(subScores).reduce((s, ss) => s + ss.value * ss.weight, 0)
	);

	const verdict: AnalysisResult['verdict'] =
		score >= 85 ? 'excellent' : score >= 70 ? 'strong' : score >= 50 ? 'fair' : 'weak';

	const recommendations = buildRecommendations({
		hasJd, sections, stats, formatIssues, missing, coverage, profile,
	});

	const t1 = performance.now();

	return {
		score,
		verdict,
		subScores,
		keywords: { matched, missing, coverage },
		sections,
		formatIssues,
		recommendations,
		stats,
		meta: {
			hasJobDescription: hasJd,
			company: profile.key === 'default' ? null : profile.name,
			engineMs: Math.round((t1 - t0) * 100) / 100,
		},
	};
}

// ── Helpers ─────────────────────────────────────────────────────────

function sub(value: number, weight: number, label: string): SubScore {
	return { value: clamp(Math.round(value)), weight, label };
}

function clamp(n: number): number {
	return Math.max(0, Math.min(100, n));
}

function coverageOf(hits: KeywordHit[]): number {
	if (hits.length === 0) return 60;
	const total = hits.reduce((s, h) => s + h.weight, 0);
	const got = hits.reduce((s, h) => s + (h.matched ? h.weight : 0), 0);
	return total ? Math.round((got / total) * 100) : 60;
}

function sectionSkillFallback(hasSkills: boolean, stats: { wordCount: number }): number {
	// Without a JD we can't measure match; reward having a skills section + substance
	let s = hasSkills ? 70 : 45;
	if (stats.wordCount > 350) s += 10;
	return clamp(s);
}

function neutralNoJd(sections: { skills: boolean; experience: boolean }, stats: { wordCount: number }): number {
	let s = 55;
	if (sections.skills) s += 12;
	if (sections.experience) s += 12;
	if (stats.wordCount > 350) s += 8;
	return clamp(s);
}

function scoreReadability(stats: {
	bulletCount: number;
	quantifiedBullets: number;
	actionVerbCount: number;
	avgBulletWords: number;
}): number {
	let s = 50;
	if (stats.bulletCount >= 6) s += 15;
	else if (stats.bulletCount >= 3) s += 8;

	const q = stats.bulletCount ? stats.quantifiedBullets / stats.bulletCount : 0;
	s += Math.round(q * 20); // up to +20 for fully quantified

	const v = stats.bulletCount ? stats.actionVerbCount / stats.bulletCount : 0;
	s += Math.round(v * 15); // up to +15 for strong verbs

	if (stats.avgBulletWords > 0 && stats.avgBulletWords <= 26) s += 5;
	return clamp(s);
}

function scoreFormatting(
	sections: { contact: boolean; summary: boolean; experience: boolean; education: boolean; skills: boolean },
	issues: { severity: string }[],
): number {
	let s = 100;
	// Missing core sections cost points
	if (!sections.contact) s -= 18;
	if (!sections.experience) s -= 16;
	if (!sections.education) s -= 8;
	if (!sections.skills) s -= 10;
	if (!sections.summary) s -= 4;
	// High-severity layout issues
	for (const i of issues) {
		if (i.severity === 'high') s -= 10;
	}
	return clamp(s);
}

function scoreExperience(
	resumeText: string,
	stats: { wordCount: number; bulletCount: number; quantifiedBullets: number },
	hasJd: boolean,
	matched: KeywordHit[],
): number {
	const lower = resumeText.toLowerCase();
	let s = 45;

	// Years of experience signal
	const yearMatch = lower.match(/(\d{1,2})\+?\s*years?/);
	if (yearMatch) {
		const yrs = parseInt(yearMatch[1], 10);
		s += Math.min(18, yrs * 3);
	}

	// Seniority / leadership signals
	if (/(senior|lead|principal|staff|manager|head of|architect)/.test(lower)) s += 8;
	if (countPhrase(lower, 'led') + countPhrase(lower, 'managed') + countPhrase(lower, 'mentored') > 0) s += 6;

	// Depth: quantified achievements
	s += Math.min(12, stats.quantifiedBullets * 2);

	// Alignment to JD (matched skills/tools)
	if (hasJd) {
		const strong = matched.filter((m) => m.category === 'skill' || m.category === 'tool').length;
		s += Math.min(15, strong * 2);
	} else if (stats.wordCount > 400) {
		s += 8;
	}

	return clamp(s);
}

function applyCompanyWeights(
	base: Record<string, number>,
	mult: Partial<Record<string, number>>,
): Record<'keywords' | 'skills' | 'experience' | 'readability' | 'formatting' | 'parsability', number> {
	const out: Record<string, number> = {};
	let total = 0;
	for (const k of Object.keys(base)) {
		out[k] = base[k] * (mult[k] ?? 1);
		total += out[k];
	}
	for (const k of Object.keys(out)) out[k] = out[k] / total;
	return out as any;
}

interface RecoCtx {
	hasJd: boolean;
	sections: ReturnType<typeof detectSections>;
	stats: ReturnType<typeof computeReadability>;
	formatIssues: ReturnType<typeof detectFormatIssues>;
	missing: KeywordHit[];
	coverage: number;
	profile: ReturnType<typeof getCompanyProfile>;
}

function buildRecommendations(ctx: RecoCtx): Recommendation[] {
	const recos: Recommendation[] = [];

	// Missing high-value keywords
	const topMissing = ctx.missing
		.filter((m) => m.category === 'skill' || m.category === 'tool')
		.slice(0, 6)
		.map((m) => m.term);
	if (ctx.hasJd && topMissing.length) {
		recos.push({
			priority: 'high',
			title: 'Add missing high-impact keywords',
			detail: `The JD emphasizes: ${topMissing.join(', ')}. Weave the ones you genuinely have into your summary and recent experience bullets.`,
		});
	}

	// Section gaps
	if (!ctx.sections.skills) {
		recos.push({ priority: 'high', title: 'Add a dedicated Skills section', detail: 'A clearly-headed Skills list is one of the strongest ATS signals. Group by category (Languages, Frameworks, Tools).' });
	}
	if (!ctx.sections.summary) {
		recos.push({ priority: 'medium', title: 'Add a 2–3 line professional summary', detail: 'Front-load it with your title, years of experience, and 3–4 keywords from the target role.' });
	}
	if (!ctx.sections.contact) {
		recos.push({ priority: 'high', title: 'Make contact details machine-readable', detail: 'Include plain-text email and phone in the body (not only in the header/footer), so ATS can extract them.' });
	}

	// Quantification
	if (ctx.stats.bulletCount > 0 && ctx.stats.quantifiedBullets / ctx.stats.bulletCount < 0.3) {
		recos.push({ priority: 'medium', title: 'Quantify your impact', detail: 'Add numbers to at least half your bullets — %, time saved, revenue, scale, users. Metrics dramatically increase recruiter response.' });
	}

	// High-severity format issues become recos
	for (const i of ctx.formatIssues.filter((f) => f.severity === 'high')) {
		recos.push({ priority: 'high', title: i.title, detail: i.detail });
	}

	// Company-specific tips
	for (const tip of ctx.profile.tips.slice(0, 2)) {
		recos.push({ priority: 'low', title: `${ctx.profile.name} tip`, detail: tip });
	}

	// De-dupe by title, cap to a focused list
	const seen = new Set<string>();
	const deduped = recos.filter((r) => (seen.has(r.title) ? false : (seen.add(r.title), true)));
	const order = { high: 0, medium: 1, low: 2 } as const;
	return deduped.sort((a, b) => order[a.priority] - order[b.priority]).slice(0, 8);
}
