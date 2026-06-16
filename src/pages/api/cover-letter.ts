import type { APIRoute } from 'astro';
import { aiGenerate, aiAvailable } from '../../lib/ai/llm';
import { analyzeResume } from '../../lib/ats/analyze';

export const prerender = false;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
	try {
		const body = await request.json().catch(() => ({}));
		const resumeText = String(body.resumeText ?? '');
		const jobDescription = String(body.jobDescription ?? '');
		const company = String(body.company ?? '') || null;
		const role = String(body.role ?? '') || null;

		if (resumeText.trim().length < 40) {
			return json({ error: 'Provide resume text to generate a cover letter.' }, 422);
		}

		if (aiAvailable()) {
			const prompt = [
				'Write a concise, confident cover letter (max 250 words) tailored to the role.',
				'Tone: professional, specific, no clichés. Reference real strengths from the resume.',
				role ? `Role: ${role}` : '',
				company ? `Company: ${company}` : '',
				jobDescription ? `\nJOB DESCRIPTION:\n${jobDescription.slice(0, 2000)}` : '',
				`\nRESUME:\n${resumeText.slice(0, 3500)}`,
				'\nDo not fabricate experience. Output plain text, ready to send.',
			].filter(Boolean).join('\n');

			const ai = await aiGenerate(prompt, { temperature: 0.6 });
			if (ai) return json({ ok: true, source: 'ai', coverLetter: ai });
		}

		// Fallback template grounded in the resume analysis
		const analysis = analyzeResume({ resumeText, jobDescription, company });
		const strengths = analysis.keywords.matched.slice(0, 4).map((m) => m.term);
		const letter = buildTemplate({ company, role, strengths });
		return json({ ok: true, source: 'engine', coverLetter: letter });
	} catch (err) {
		console.error('[api/cover-letter] error:', err);
		return json({ error: 'Cover letter generation failed.' }, 500);
	}
};

function buildTemplate(opts: { company: string | null; role: string | null; strengths: string[] }): string {
	const { company, role, strengths } = opts;
	const skillsLine = strengths.length
		? `My background spans ${strengths.join(', ')}, which maps directly to what this role needs.`
		: 'My background maps directly to the core requirements of this role.';
	return [
		'Dear Hiring Manager,',
		'',
		`I'm excited to apply for the ${role ?? 'open'} position${company ? ` at ${company}` : ''}. ${skillsLine}`,
		'',
		'In my recent work I focused on shipping measurable results — improving performance, reducing manual effort, and collaborating closely across teams. I bring the same ownership and bias for impact that this role demands.',
		'',
		`I'd welcome the chance to discuss how I can contribute${company ? ` to ${company}` : ''}. Thank you for your consideration.`,
		'',
		'Sincerely,',
		'[Your Name]',
	].join('\n');
}
