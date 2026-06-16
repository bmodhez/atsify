import type { APIRoute } from 'astro';
import { analyzeResume } from '../../lib/ats/analyze';
import { extractText } from '../../lib/parse/extract';
import { evaluateResume } from '../../lib/ai/evaluate';
import type { AnalysisResult, Recommendation } from '../../lib/ats/types';

// This is a server endpoint — opt out of static prerendering.
export const prerender = false;

const MAX_BYTES = 10 * 1024 * 1024; // 10MB

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), {
		status,
		headers: { 'Content-Type': 'application/json' },
	});

function verdictFor(score: number): AnalysisResult['verdict'] {
	return score >= 85 ? 'excellent' : score >= 70 ? 'strong' : score >= 50 ? 'fair' : 'weak';
}

// Overlay the AI rubric evaluation (ported from hiring-agent) onto the
// deterministic result: the headline score, verdict, sub-score values and
// action plan become AI-driven, while the structural breakdown (keywords,
// sections, stats, format issues) is kept so the existing UI stays populated.
function applyAiEvaluation(
	result: AnalysisResult,
	evaluation: NonNullable<Awaited<ReturnType<typeof evaluateResume>>>,
): AnalysisResult {
	const score = Math.round(evaluation.total_score);
	const s = evaluation.scores;

	// Map rubric categories (0..max) onto the existing 0..100 sub-score slots,
	// keeping the same keys/labels so the frontend renders identically.
	const pct = (v: number, max: number) => Math.round((v / max) * 100);

	const subScores: AnalysisResult['subScores'] = {
		keywords: { ...result.subScores.keywords, value: pct(s.open_source.score, s.open_source.max), label: 'Open source' },
		skills: { ...result.subScores.skills, value: pct(s.technical_skills.score, s.technical_skills.max), label: 'Technical skills' },
		experience: { ...result.subScores.experience, value: pct(s.production.score, s.production.max), label: 'Production experience' },
		readability: { ...result.subScores.readability, value: pct(s.self_projects.score, s.self_projects.max), label: 'Self projects' },
		formatting: { ...result.subScores.formatting },
		parsability: { ...result.subScores.parsability },
	};

	// Build the action plan from the AI evaluation, then top up with the
	// deterministic recommendations so the list stays useful.
	const aiRecos: Recommendation[] = [];
	for (const area of evaluation.areas_for_improvement) {
		aiRecos.push({
			priority: 'high',
			title: area.length > 60 ? area.slice(0, 57) + '…' : area,
			detail: area,
		});
	}
	if (evaluation.deductions.total > 0 && evaluation.deductions.reasons) {
		aiRecos.push({
			priority: 'medium',
			title: `Address point deductions (-${evaluation.deductions.total})`,
			detail: evaluation.deductions.reasons,
		});
	}
	for (const strength of evaluation.key_strengths.slice(0, 3)) {
		aiRecos.push({
			priority: 'low',
			title: 'Strength to highlight',
			detail: strength,
		});
	}

	const merged = [...aiRecos, ...result.recommendations];
	const seen = new Set<string>();
	const recommendations = merged.filter((r) => (seen.has(r.title) ? false : (seen.add(r.title), true))).slice(0, 8);

	return {
		...result,
		score,
		verdict: verdictFor(score),
		subScores,
		recommendations,
	};
}

export const POST: APIRoute = async ({ request }) => {
	try {
		const contentType = request.headers.get('content-type') ?? '';

		let resumeText = '';
		let jobDescription = '';
		let company: string | null = null;

		if (contentType.includes('multipart/form-data')) {
			const form = await request.formData();
			jobDescription = String(form.get('jobDescription') ?? '');
			company = (form.get('company') as string) || null;

			const file = form.get('resume');
			const pastedText = String(form.get('resumeText') ?? '');

			if (file && file instanceof File && file.size > 0) {
				if (file.size > MAX_BYTES) {
					return json({ error: 'File too large (max 10MB).' }, 413);
				}
				const buffer = await file.arrayBuffer();
				const extracted = await extractText({ buffer, name: file.name, type: file.type });
				resumeText = extracted.text;
			} else if (pastedText.trim()) {
				resumeText = pastedText;
			}
		} else {
			// JSON body: { resumeText, jobDescription, company }
			const body = await request.json().catch(() => ({}));
			resumeText = String(body.resumeText ?? '');
			jobDescription = String(body.jobDescription ?? '');
			company = body.company ?? null;
		}

		if (!resumeText || resumeText.trim().length < 40) {
			return json(
				{ error: 'Could not read enough text from the resume. Try a text-based PDF/DOCX or paste the text directly.' },
				422,
			);
		}

		// Deterministic structural analysis (keywords, sections, stats, format).
		let result = analyzeResume({ resumeText, jobDescription, company });

		// Overlay the AI rubric evaluation (hiring-agent logic). If every model
		// is busy / unconfigured, evaluateResume() returns null and we silently
		// keep the deterministic result.
		try {
			const evaluation = await evaluateResume(resumeText);
			if (evaluation) {
				result = applyAiEvaluation(result, evaluation);
			}
		} catch (e) {
			console.warn('[api/analyze] AI evaluation skipped:', e);
		}

		return json({ ok: true, result, resumeText });
	} catch (err) {
		console.error('[api/analyze] error:', err);
		return json({ error: 'Analysis failed. Please try again.' }, 500);
	}
};

export const GET: APIRoute = () =>
	json({ ok: true, message: 'POST a resume (multipart) or { resumeText, jobDescription } JSON to analyze.' });
