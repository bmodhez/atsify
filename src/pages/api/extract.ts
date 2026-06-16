import type { APIRoute } from 'astro';
import { extractText } from '../../lib/parse/extract';

export const prerender = false;

const MAX_BYTES = 10 * 1024 * 1024;
const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

// Extracts plain text from an uploaded resume (PDF/DOCX) — used by the
// Optimize / Cover-letter pages so users can upload instead of pasting.
export const POST: APIRoute = async ({ request }) => {
	try {
		const form = await request.formData();
		const file = form.get('resume');
		if (!file || !(file instanceof File) || file.size === 0) {
			return json({ error: 'No file provided.' }, 422);
		}
		if (file.size > MAX_BYTES) return json({ error: 'File too large (max 10MB).' }, 413);

		const buffer = await file.arrayBuffer();
		const { text } = await extractText({ buffer, name: file.name, type: file.type });

		if (!text || text.trim().length < 40) {
			return json({ error: 'Could not read enough text. Try a text-based PDF/DOCX or paste manually.' }, 422);
		}
		return json({ ok: true, text });
	} catch (err) {
		console.error('[api/extract] error:', err);
		return json({ error: 'Could not read that file.' }, 500);
	}
};
