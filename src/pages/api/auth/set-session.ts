import type { APIRoute } from 'astro';
import { createSupabaseServerClient, supabaseConfigured } from '../../../lib/supabase/server';

export const prerender = false;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

// Persists a Supabase session into HTTP-only auth cookies on the server.
// The browser obtains tokens via the REST auth endpoint, then posts them
// here. Running setSession server-side avoids the browser Web Locks hang
// and writes the cookies that SSR pages + the nav read.
export const POST: APIRoute = async ({ request, cookies }) => {
	try {
		if (!supabaseConfigured) return json({ error: 'auth_unconfigured' }, 503);

		const body = await request.json().catch(() => ({}));
		const access_token = String(body.access_token ?? '');
		const refresh_token = String(body.refresh_token ?? '');
		if (!access_token || !refresh_token) return json({ error: 'missing_tokens' }, 422);

		const supabase = createSupabaseServerClient(cookies, request.headers);
		const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
		if (error || !data.session) return json({ error: error?.message ?? 'session_failed' }, 400);

		return json({ ok: true });
	} catch (err) {
		console.error('[api/auth/set-session] error:', err);
		return json({ error: 'session_failed' }, 500);
	}
};
