import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

// Browser-side Supabase client (for React islands / client scripts).
// Uses the public anon key — safe to expose.

const url = import.meta.env.PUBLIC_SUPABASE_URL;
const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

// Exposed for direct REST auth calls (public values — safe in the browser).
export const SUPABASE_URL: string = url ?? '';
export const SUPABASE_ANON_KEY: string = anonKey ?? '';

// IMPORTANT: keep a single shared instance. Creating multiple GoTrueClient
// instances makes them compete for the same Web Locks auth lock, which can
// deadlock calls like getSession() / signInWithPassword() (they hang forever).
let browserClient: SupabaseClient | null = null;

export function createSupabaseBrowserClient(): SupabaseClient {
	if (!url || !anonKey) {
		throw new Error('Supabase env vars missing. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY in .env');
	}
	if (browserClient) return browserClient;
	browserClient = createBrowserClient(url, anonKey, {
		auth: {
			// Bypass the Web Locks API. In some browsers/sessions navigator.locks
			// never grants, which makes signInWithPassword()/getSession() hang
			// forever. Running the callback directly avoids that deadlock.
			lock: async (_name, _acquireTimeout, fn) => fn(),
		},
	});
	return browserClient;
}

/** True when Supabase is configured (keys present). */
export const supabaseConfigured = Boolean(url && anonKey);
