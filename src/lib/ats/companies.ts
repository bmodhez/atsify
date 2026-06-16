// ── Company-specific ATS tuning ────────────────────────────────────
// Different companies / ATS platforms weight things differently.
// These profiles nudge sub-score weights + add tailored guidance.

export interface CompanyProfile {
	key: string;
	name: string;
	ats: string;
	/** Multipliers applied to sub-score weights (1 = neutral) */
	weights: Partial<Record<'keywords' | 'skills' | 'experience' | 'readability' | 'formatting' | 'parsability', number>>;
	tips: string[];
}

export const COMPANY_PROFILES: Record<string, CompanyProfile> = {
	tcs: {
		key: 'tcs', name: 'TCS', ats: 'TCS iON / internal',
		weights: { keywords: 1.2, parsability: 1.15, formatting: 1.1 },
		tips: [
			'TCS screening is keyword-strict — mirror the JD’s exact skill terms.',
			'Keep a clean single-column layout; their parser is conservative.',
			'List certifications and degree details explicitly.',
		],
	},
	infosys: {
		key: 'infosys', name: 'Infosys', ats: 'Infosys / SuccessFactors',
		weights: { keywords: 1.15, skills: 1.15, parsability: 1.1 },
		tips: [
			'Emphasize a dedicated, clearly-headed Skills section.',
			'Spell out acronyms once (e.g., "CI/CD (Continuous Integration)").',
		],
	},
	wipro: {
		key: 'wipro', name: 'Wipro', ats: 'Wipro / Synergy',
		weights: { keywords: 1.15, formatting: 1.1 },
		tips: ['Match role titles to the JD wording where honest to do so.'],
	},
	amazon: {
		key: 'amazon', name: 'Amazon', ats: 'Amazon internal',
		weights: { experience: 1.25, readability: 1.15 },
		tips: [
			'Frame bullets around Leadership Principles (Ownership, Bias for Action).',
			'Quantify everything — Amazon strongly favors metric-driven impact.',
		],
	},
	google: {
		key: 'google', name: 'Google', ats: 'Google internal',
		weights: { experience: 1.2, skills: 1.15 },
		tips: [
			'Lead with measurable impact and scope (scale, users, latency).',
			'Highlight algorithms / system design depth for SWE roles.',
		],
	},
	microsoft: {
		key: 'microsoft', name: 'Microsoft', ats: 'Microsoft / Greenhouse',
		weights: { skills: 1.2, experience: 1.1 },
		tips: ['Show collaboration across teams and end-to-end ownership.'],
	},
	default: {
		key: 'default', name: 'General', ats: 'Standard ATS (Workday, Greenhouse, Lever)',
		weights: {},
		tips: [
			'Use standard section headings (Experience, Education, Skills).',
			'Single-column, no tables or text boxes for maximum parsability.',
		],
	},
};

export function getCompanyProfile(key?: string | null): CompanyProfile {
	if (!key) return COMPANY_PROFILES.default;
	return COMPANY_PROFILES[key.toLowerCase()] ?? COMPANY_PROFILES.default;
}
