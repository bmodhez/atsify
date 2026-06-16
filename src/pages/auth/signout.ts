import type { APIRoute } from 'astro';
import { createSupabaseServerClient } from '../../lib/supabase/server';

export const prerender = false;

const signOut = async (cookies: any, redirect: any, headers?: Headers) => {
	try {
		const supabase = createSupabaseServerClient(cookies, headers);
		await supabase.auth.signOut();
	} catch {}
	return redirect('/');
};

export const GET: APIRoute = ({ cookies, redirect, request }) => signOut(cookies, redirect, request.headers);
export const POST: APIRoute = ({ cookies, redirect, request }) => signOut(cookies, redirect, request.headers);
