import type { APIRoute } from 'astro';
import { getCurrentUser } from '../../../lib/supabase/auth';

export const prerender = false;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// Returns the current user (resolved from auth cookies) for client islands.
// Reading on the server avoids the browser Supabase client's Web Locks hang.
export const GET: APIRoute = async ({ cookies, request }) => {
	const user = await getCurrentUser(cookies, request.headers);
	if (!user) return json({ user: null });
	return json({
		user: {
			id: user.id,
			email: user.email,
			name: user.fullName || user.email?.split('@')[0] || 'Account',
			plan: user.plan,
			isPro: user.isPro,
		},
	});
};
