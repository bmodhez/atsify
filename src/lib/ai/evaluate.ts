// ── AI-powered resume evaluation ──────────────────────────────────────────
// Ported from the Python "hiring-agent" project. Produces a structured,
// rubric-based score (open source / self projects / production / technical
// skills + bonus + deductions) using the shared OpenRouter model pool in
// ./llm.ts (a different free model per call, with fallthrough on 429).
//
// Results are cached in-memory by a hash of the input text, so re-scanning
// the SAME resume returns the SAME score instantly (no second LLM call) —
// this keeps the score stable across re-scans despite LLM non-determinism.
//
// If no model responds, evaluateResume() returns null and the caller should
// fall back to the deterministic analyzeResume() engine.

import { aiGenerate, aiAvailable } from "./llm";

export interface CategoryScore {
	score: number;
	max: number;
	evidence: string;
}

export interface EvaluationResult {
	scores: {
		open_source: CategoryScore;
		self_projects: CategoryScore;
		production: CategoryScore;
		technical_skills: CategoryScore;
	};
	bonus_points: { total: number; breakdown: string };
	deductions: { total: number; reasons: string };
	key_strengths: string[];
	areas_for_improvement: string[];
	total_score: number; // categories + bonus - deductions, capped 0..120
	max_score: number; // always 100 (category maximums)
}

const CATEGORY_MAX = {
	open_source: 35,
	self_projects: 30,
	production: 25,
	technical_skills: 10,
} as const;

export { aiAvailable };

// ── Stable-result cache ────────────────────────────────────────────────────
// Keyed by a fast hash of the evaluated text. Lives for the server process
// lifetime; identical inputs reuse the first successful evaluation.
const evalCache = new Map<string, EvaluationResult>();
const MAX_CACHE_ENTRIES = 200;

function hashText(s: string): string {
	let h = 5381;
	for (let i = 0; i < s.length; i++) {
		h = (h * 33) ^ s.charCodeAt(i);
	}
	// length guards against collisions on short inputs
	return `${(h >>> 0).toString(36)}:${s.length}`;
}

// The full scoring rubric. This is the core "logic" of the hiring-agent.
const SYSTEM_MESSAGE = `You are an expert technical recruiter evaluating resumes. Provide accurate, objective evaluations based on the given criteria.

CRITICAL: You are SCORING a resume, not writing a summary.

FAIRNESS — scores must NEVER depend on: name, gender, demographics, college/university name, GPA/CGPA/grades, city or location. Evaluate ONLY on technical skills, project complexity and real-world impact, open source contributions, production experience, technical communication, and problem-solving.

You MUST always fill ALL FOUR categories: open_source, self_projects, production, technical_skills, each with non-empty evidence.

Personal GitHub repositories do NOT count as open source contribution — true open source means contributing to OTHER people's projects. If all projects are personal/self_project type, open_source must be 10 or less. Hacktoberfest-only participation: 5 points max.

"Google Summer of Code (GSoC)" and "Girl Script Summer of Code" are DIFFERENT programs — never conflate them.

Respond with valid JSON only — no extra fields, no prose.`;

const CRITERIA = `Evaluate this resume for a Software Engineering position. Score by these criteria.

### Open Source (0-35)
- 25-35: contributions to popular projects (1000+ stars), GSoC, substantial community involvement.
- 15-24: contributions to smaller OSS projects, meaningful PRs to other repos.
- 5-10: only personal repos, minimal OSS activity.
- 0-4: no GitHub presence or only basic tutorial repos.
RULE: personal repos alone do NOT count as open source. If GitHub data shows all projects are 'self_project', open_source MUST be <= 10.

### Self Projects (0-30)
- 20-30: complex projects, real-world impact, advanced architecture, user adoption.
- 10-19: moderate complexity, good docs, multiple features.
- 1-9: simple tutorial projects (todo, calculator, basic CRUD, weather, notes).
- 0: no projects or trivial ones.
LINKS: projects without any URL/GitHub/live demo get 30-50% lower scores.

### Production (0-25)
- Analyze work/volunteer/internship experience. Extra credit for founder, co-founder, or early-stage engineer (first 10-20 employees) roles.

### Technical Skills (0-10)
- Analyze skills, languages, and evidence of breadth/problem-solving across projects and work.

### Bonus (max 20 total)
+5 GSoC, +3 Girl Script Summer of Code, +3-5 startup founder/co-founder, +2-3 early-stage engineer, +2 portfolio website, +1 LinkedIn, +1-3 quality technical blog. Total bonus cannot exceed 20.

### Deductions
-2 to -5 if only simple tutorial projects; -3 to -5 per project with NO link/demo; -1 to -2 for broken links; 3-5 if only personal repos (no real OSS).

If a "=== GITHUB DATA ===" section is present, use it: 'open_source' project_type means multiple contributors (higher value), 'self_project' means single contributor (low open_source score).

HARD LIMITS (never exceed): open_source<=35, self_projects<=30, production<=25, technical_skills<=10, bonus<=20. All scores >= 0. key_strengths: 1-5 items. areas_for_improvement: 1-3 items. Evidence must be non-empty.

Respond with ONLY this exact JSON structure:

{
  "scores": {
    "open_source": {"score": 0, "max": 35, "evidence": "string"},
    "self_projects": {"score": 0, "max": 30, "evidence": "string"},
    "production": {"score": 0, "max": 25, "evidence": "string"},
    "technical_skills": {"score": 0, "max": 10, "evidence": "string"}
  },
  "bonus_points": {"total": 0, "breakdown": "string"},
  "deductions": {"total": 0, "reasons": "string"},
  "key_strengths": ["s1"],
  "areas_for_improvement": ["a1"]
}

Resume to evaluate:

`;

function num(v: unknown, fallback = 0): number {
	const n = typeof v === "string" ? parseFloat(v) : (v as number);
	return Number.isFinite(n) ? (n as number) : fallback;
}

function clamp(n: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, n));
}

function str(v: unknown, fallback = ""): string {
	return typeof v === "string" && v.trim() ? v : fallback;
}

function strList(v: unknown, max: number): string[] {
	if (!Array.isArray(v)) return [];
	return v.map((x) => String(x)).filter(Boolean).slice(0, max);
}

// Strip markdown fences / <think> blocks and isolate the JSON object.
function extractJson(raw: string): string {
	let t = raw.trim();
	const ts = t.indexOf("<think>");
	const te = t.indexOf("</think>");
	if (ts !== -1 && te !== -1) t = t.slice(0, ts) + t.slice(te + 8);
	if (t.startsWith("```json")) t = t.slice(7);
	else if (t.startsWith("```")) t = t.slice(3);
	if (t.endsWith("```")) t = t.slice(0, -3);
	const a = t.indexOf("{");
	const b = t.lastIndexOf("}");
	if (a !== -1 && b !== -1) t = t.slice(a, b + 1);
	return t.trim();
}

function cat(raw: any, max: number): CategoryScore {
	const score = clamp(num(raw?.score), 0, max);
	return { score, max, evidence: str(raw?.evidence, "No evidence provided.") };
}

export async function evaluateResume(
	resumeText: string,
	githubText?: string,
): Promise<EvaluationResult | null> {
	if (!aiAvailable()) return null;
	const text = githubText ? resumeText + githubText : resumeText;

	// Return the cached result for identical input so re-scans stay stable.
	const key = hashText(text);
	const cached = evalCache.get(key);
	if (cached) return cached;

	const prompt = SYSTEM_MESSAGE + "\n\n" + CRITERIA + text;

	const out = await aiGenerate(prompt, { temperature: 0 });
	if (!out) return null;

	let parsed: any;
	try {
		parsed = JSON.parse(extractJson(out));
	} catch {
		return null;
	}

	const scores = {
		open_source: cat(parsed?.scores?.open_source, CATEGORY_MAX.open_source),
		self_projects: cat(parsed?.scores?.self_projects, CATEGORY_MAX.self_projects),
		production: cat(parsed?.scores?.production, CATEGORY_MAX.production),
		technical_skills: cat(parsed?.scores?.technical_skills, CATEGORY_MAX.technical_skills),
	};

	const bonus = clamp(num(parsed?.bonus_points?.total), 0, 20);
	const deductions = Math.max(0, num(parsed?.deductions?.total));

	const categoryTotal =
		scores.open_source.score +
		scores.self_projects.score +
		scores.production.score +
		scores.technical_skills.score;

	const total = clamp(categoryTotal + bonus - deductions, 0, 120);

	const result: EvaluationResult = {
		scores,
		bonus_points: {
			total: bonus,
			breakdown: str(parsed?.bonus_points?.breakdown, "No bonus points."),
		},
		deductions: {
			total: deductions,
			reasons: str(parsed?.deductions?.reasons, "No deductions."),
		},
		key_strengths: strList(parsed?.key_strengths, 5),
		areas_for_improvement: strList(parsed?.areas_for_improvement, 3),
		total_score: Math.round(total * 10) / 10,
		max_score: 100,
	};

	// Store (with a simple size cap) so future identical scans are instant.
	if (evalCache.size >= MAX_CACHE_ENTRIES) {
		const oldest = evalCache.keys().next().value;
		if (oldest !== undefined) evalCache.delete(oldest);
	}
	evalCache.set(key, result);

	return result;
}
