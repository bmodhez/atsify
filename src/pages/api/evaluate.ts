import type { APIRoute } from "astro";
import { evaluateResume, aiAvailable } from "../../lib/ai/evaluate";
import { enrichWithGithub } from "../../lib/ai/github";
import { extractText } from "../../lib/parse/extract";

// Server endpoint — opt out of static prerendering.
export const prerender = false;

const MAX_BYTES = 10 * 1024 * 1024; // 10MB

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" },
	});

export const POST: APIRoute = async ({ request }) => {
	try {
		if (!aiAvailable()) {
			return json(
				{ error: "AI evaluation is not configured. Set OPENROUTER_API_KEY." },
				503,
			);
		}

		const contentType = request.headers.get("content-type") ?? "";

		let resumeText = "";
		let includeGithub = true;

		if (contentType.includes("multipart/form-data")) {
			const form = await request.formData();
			const githubFlag = String(form.get("github") ?? "true");
			includeGithub = githubFlag !== "false";

			const file = form.get("resume");
			const pastedText = String(form.get("resumeText") ?? "");

			if (file && file instanceof File && file.size > 0) {
				if (file.size > MAX_BYTES) {
					return json({ error: "File too large (max 10MB)." }, 413);
				}
				const buffer = await file.arrayBuffer();
				const extracted = await extractText({
					buffer,
					name: file.name,
					type: file.type,
				});
				resumeText = extracted.text;
			} else if (pastedText.trim()) {
				resumeText = pastedText;
			}
		} else {
			const body = await request.json().catch(() => ({}));
			resumeText = String(body.resumeText ?? "");
			if (body.github === false) includeGithub = false;
		}

		if (!resumeText || resumeText.trim().length < 40) {
			return json(
				{
					error:
						"Could not read enough text from the resume. Try a text-based PDF/DOCX or paste the text directly.",
				},
				422,
			);
		}

		// Best-effort GitHub enrichment (never blocks evaluation).
		let githubText: string | undefined;
		let github: unknown = null;
		if (includeGithub) {
			try {
				const enrichment = await enrichWithGithub(resumeText);
				if (enrichment) {
					githubText = enrichment.githubText;
					github = {
						username: enrichment.username,
						profile: enrichment.profile,
						projects: enrichment.projects,
					};
				}
			} catch (e) {
				console.warn("[api/evaluate] github enrichment failed:", e);
			}
		}

		const evaluation = await evaluateResume(resumeText, githubText);
		if (!evaluation) {
			return json(
				{ error: "All AI models were busy. Please try again in a moment." },
				502,
			);
		}

		return json({ ok: true, evaluation, github, resumeText });
	} catch (err) {
		console.error("[api/evaluate] error:", err);
		return json({ error: "Evaluation failed. Please try again." }, 500);
	}
};

export const GET: APIRoute = () =>
	json({
		ok: true,
		message:
			"POST a resume (multipart 'resume' file or { resumeText } JSON) to get an AI rubric-based evaluation.",
	});
