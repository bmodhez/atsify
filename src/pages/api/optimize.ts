import type { APIRoute } from 'astro';
import { analyzeResume } from '../../lib/ats/analyze';
import { aiGenerate, aiAvailable } from '../../lib/ai/llm';

export const prerender = false;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
	try {
		const body = await request.json().catch(() => ({}));
		const resumeText = String(body.resumeText ?? '');
		const jobDescription = String(body.jobDescription ?? '');
		const company = body.company ?? null;

		if (resumeText.trim().length < 40) {
			return json({ error: 'Provide resume text to optimize.' }, 422);
		}

		const analysis = analyzeResume({ resumeText, jobDescription, company });
		const missing = analysis.keywords.missing.slice(0, 8).map((m) => m.term);

		// ── AI path ──────────────────────────────────────────────────
		if (aiAvailable()) {
			const prompt = buildOptimizePrompt(resumeText, jobDescription, missing);
			const ai = await aiGenerate(prompt, { temperature: 0.4 });
			if (ai) {
				return json({ ok: true, source: 'ai', suggestions: ai, missingKeywords: missing, score: analysis.score });
			}
		}

		// ── Deterministic fallback ────────────────────────────────────
		const suggestions = buildLocalSuggestions(analysis, missing);
		return json({ ok: true, source: 'engine', suggestions, missingKeywords: missing, score: analysis.score });
	} catch (err) {
		console.error('[api/optimize] error:', err);
		return json({ error: 'Optimization failed.' }, 500);
	}
};

function buildOptimizePrompt(resume: string, jd: string, missing: string[]): string {
	return [
		'You are an expert resume writer optimizing a resume for ATS and recruiters.',
		'Rewrite for impact: strong action verbs, quantified results, ATS-friendly phrasing.',
		'Write in plain, simple English that anyone can understand. Do NOT use placeholders like <Title>, <X>, or <domain> — write real, ready-to-use sentences.',
		'Naturally incorporate these missing keywords ONLY where truthful:',
		missing.join(', ') || '(none)',
		'',
		jd ? `JOB DESCRIPTION:\n${jd.slice(0, 2500)}` : 'No job description provided.',
		'',
		`RESUME:\n${resume.slice(0, 4000)}`,
		'',
		'Return concise markdown with three sections: ## Summary, ## Experience bullets, ## Skills line. Do not invent employers or dates.',
	].join('\n');
}

function buildLocalSuggestions(
	analysis: ReturnType<typeof analyzeResume>,
	missing: string[],
): string {
	const top3 = missing.slice(0, 3).join(', ') || 'your strongest skills';
	const lines: string[] = [];

	lines.push('## Summary');
	lines.push('Start your resume with a short 2–3 line summary. Open with your job title and how many years of experience you have, then mention a few of your key skills.');
	lines.push(`For example: "Frontend Developer with 3 years of experience building web apps. Skilled in ${top3}."`);
	lines.push('');

	lines.push('## Experience bullets');
	lines.push('Write each bullet point in this order: start with a strong action word, say what you did, then add the result with a number.');
	lines.push('For example: "Improved page load speed by 40% by optimising images and code."');
	for (const r of analysis.recommendations.filter((r) => r.priority !== 'low').slice(0, 4)) {
		lines.push(`• ${r.title}: ${r.detail}`);
	}
	lines.push('');

	lines.push('## Skills to add');
	if (missing.length) {
		lines.push('Add these keywords to your resume (only if you actually have them):');
		lines.push(missing.join(', '));
	} else {
		lines.push('Your skills already cover this job well — nice work.');
	}
	return lines.join('\n');
}
