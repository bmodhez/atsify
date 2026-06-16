import { createServerClient, type CookieOptionsWithName } from '@supabase/ssr';
import type { AstroCookies } from 'astro';

// Server-side Supabase client for Astro endpoints & pages.
// Reads/writes the auth session via cookies so SSR knows who's logged in.

const url = import.meta.env.PUBLIC_SUPABASE_URL;
const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = import.meta.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabaseConfigured = Boolean(url && anonKey);

const cookieOpts: CookieOptionsWithName = { path: '/', sameSite: 'lax', secure: import.meta.env.PROD };

/**
 * Parse a raw Cookie header into the {name, value}[] shape Supabase expects.
 * Astro's `AstroCookies` has no `getAll()`, so we read incoming cookies from
 * the request header instead.
 */
function parseCookieHeader(header: string | null | undefined): { name: string; value: string }[] {
	if (!header) return [];
	return header
		.split(';')
		.map((pair) => {
			const idx = pair.indexOf('=');
			if (idx === -1) return null;
			const name = pair.slice(0, idx).trim();
			if (!name) return null;
			let value = pair.slice(idx + 1).trim();
			try {
				value = decodeURIComponent(value);
			} catch {
				/* keep raw value */
			}
			return { name, value };
		})
		.filter((c): c is { name: string; value: string } => c !== null);
}

/** Session-aware client bound to the current request's cookies. */
export function createSupabaseServerClient(cookies: AstroCookies, headers?: Headers) {
	if (!url || !anonKey) throw new Error('Supabase env vars missing.');
	return createServerClient(url, anonKey, {
		cookieOptions: cookieOpts,
		cookies: {
			getAll() {
				return parseCookieHeader(headers?.get('cookie'));
			},
			setAll(toSet) {
				for (const { name, value, options } of toSet) {
					cookies.set(name, value, options);
				}
			},
		},
	});
}

/**
 * Admin client using the service-role key (bypasses RLS).
 * SERVER ONLY — never expose. Use for trusted operations like
 * upgrading a user to Pro after a verified payment.
 */
export function createSupabaseAdminClient() {
	if (!url || !serviceKey) throw new Error('Supabase service role key missing.');
	return createServerClient(url, serviceKey, {
		cookieOptions: cookieOpts,
		cookies: { getAll() { return []; }, setAll() {} },
	});
}
