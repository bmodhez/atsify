// ── Shared types for the ATS analysis engine ──────────────────────

export interface KeywordHit {
	/** Canonical display term, e.g. "TypeScript" */
	term: string;
	/** Importance weight derived from the JD (higher = more critical) */
	weight: number;
	/** How many times it appears in the JD */
	jdCount: number;
	/** How many times it appears in the resume */
	resumeCount: number;
	/** Whether the resume covers this keyword */
	matched: boolean;
	/** Optional category: 'skill' | 'tool' | 'soft' | 'term' */
	category: KeywordCategory;
}

export type KeywordCategory = 'skill' | 'tool' | 'soft' | 'term';

export interface SubScore {
	/** 0–100 */
	value: number;
	/** Relative weight in the final score (0–1) */
	weight: number;
	label: string;
}

export interface SectionReport {
	contact: boolean;
	summary: boolean;
	experience: boolean;
	education: boolean;
	skills: boolean;
	/** Detected emails/phones/links for the contact block */
	email: string | null;
	phone: string | null;
	links: string[];
}

export interface FormatIssue {
	id: string;
	severity: 'high' | 'medium' | 'low';
	title: string;
	detail: string;
}

export interface Recommendation {
	priority: 'high' | 'medium' | 'low';
	title: string;
	detail: string;
}

export interface AnalysisResult {
	/** Final ATS score 0–100 */
	score: number;
	/** Letter-style verdict */
	verdict: 'excellent' | 'strong' | 'fair' | 'weak';

	subScores: {
		keywords: SubScore;
		skills: SubScore;
		experience: SubScore;
		readability: SubScore;
		formatting: SubScore;
		parsability: SubScore;
	};

	keywords: {
		matched: KeywordHit[];
		missing: KeywordHit[];
		/** Coverage as a percentage of weighted keywords matched */
		coverage: number;
	};

	sections: SectionReport;
	formatIssues: FormatIssue[];
	recommendations: Recommendation[];

	stats: {
		wordCount: number;
		bulletCount: number;
		quantifiedBullets: number;
		actionVerbCount: number;
		avgBulletWords: number;
		readingMinutes: number;
	};

	meta: {
		hasJobDescription: boolean;
		company: string | null;
		engineMs: number;
	};
}

export interface AnalyzeInput {
	resumeText: string;
	jobDescription?: string;
	/** Optional company key to apply company-specific ATS tuning */
	company?: string | null;
}
