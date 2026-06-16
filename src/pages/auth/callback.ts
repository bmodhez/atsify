import type { APIRoute } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase/server';

export const prerender = false;

// Handles the OAuth redirect from Supabase (e.g. Google).
// Exchanges the ?code for a session and stores it in cookies.
export const GET: APIRoute = async ({ url, cookies, redirect, request }) => {
	const code = url.searchParams.get('code');
	const next = url.searchParams.get('next') ?? '/dashboard';

	if (!code) return redirect('/login?error=missing_code');

	try {
		const supabase = createSupabaseServerClient(cookies, request.headers);
		const { error } = await supabase.auth.exchangeCodeForSession(code);
		if (error) return redirect('/login?error=auth_failed');
		return redirect(next);
	} catch {
		return redirect('/login?error=auth_failed');
	}
};
