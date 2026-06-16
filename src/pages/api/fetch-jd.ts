import type { APIRoute } from 'astro';

export const prerender = false;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

// Block obvious SSRF targets (localhost / private ranges).
function isUnsafeHost(host: string): boolean {
	const h = host.toLowerCase();
	if (h === 'localhost' || h.endsWith('.local')) return true;
	if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
	if (/^169\.254\./.test(h)) return true;
	if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
	if (h === '0.0.0.0' || h === '::1') return true;
	return false;
}

/** Strip HTML to readable plain text (no deps). */
function htmlToText(html: string): string {
	let s = html;
	// Remove non-content blocks
	s = s.replace(/<script[\s\S]*?<\/script>/gi, ' ');
	s = s.replace(/<style[\s\S]*?<\/style>/gi, ' ');
	s = s.replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
	s = s.replace(/<!--[\s\S]*?-->/g, ' ');
	s = s.replace(/<(nav|header|footer|svg|form)[\s\S]*?<\/\1>/gi, ' ');
	// Line breaks for block elements
	s = s.replace(/<\/(p|div|li|h[1-6]|br|tr|section)>/gi, '\n');
	s = s.replace(/<li[^>]*>/gi, '• ');
	// Drop all remaining tags
	s = s.replace(/<[^>]+>/g, ' ');
	// Decode common entities
	s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&rsquo;/g, "'");
	// Collapse whitespace
	s = s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/gm, '');
	return s.trim();
}

export const POST: APIRoute = async ({ request }) => {
	try {
		const body = await request.json().catch(() => ({}));
		const raw = String(body.url ?? '').trim();
		if (!raw) return json({ error: 'Provide a job URL.' }, 422);

		let url: URL;
		try { url = new URL(raw); } catch { return json({ error: 'That doesn’t look like a valid URL.' }, 422); }
		if (url.protocol !== 'https:' && url.protocol !== 'http:') {
			return json({ error: 'Only http/https URLs are supported.' }, 422);
		}
		if (isUnsafeHost(url.hostname)) return json({ error: 'That URL is not allowed.' }, 400);

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 9000);

		let res: Response;
		try {
			res = await fetch(url.toString(), {
				redirect: 'follow',
				signal: controller.signal,
				headers: {
					'User-Agent': 'Mozilla/5.0 (compatible; FindMyAtsBot/1.0; +https://atsify.ai)',
					'Accept': 'text/html,application/xhtml+xml',
					'Accept-Language': 'en-US,en;q=0.9',
				},
			});
		} finally {
			clearTimeout(timeout);
		}

		if (!res.ok) {
			return json({ error: `Could not open the page (HTTP ${res.status}). Paste the description manually instead.` }, 422);
		}
		const ctype = res.headers.get('content-type') ?? '';
		if (!ctype.includes('html') && !ctype.includes('text')) {
			return json({ error: 'That link isn’t a readable web page. Paste the description manually.' }, 422);
		}

		const html = (await res.text()).slice(0, 600_000); // cap size
		const text = htmlToText(html);

		if (text.replace(/\s/g, '').length < 120) {
			return json({
				error: 'This site blocks automated reading (common for LinkedIn/Naukri). Please copy–paste the job description manually.',
			}, 422);
		}

		// Trim to a sane length for the analyzer
		const trimmed = text.length > 8000 ? text.slice(0, 8000) : text;
		return json({ ok: true, text: trimmed, truncated: text.length > 8000 });
	} catch (err: any) {
		const msg = err?.name === 'AbortError' ? 'The page took too long to respond.' : 'Could not fetch that URL.';
		return json({ error: `${msg} Paste the description manually instead.` }, 502);
	}
};
