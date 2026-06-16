import type { AstroCookies } from 'astro';
import { createSupabaseServerClient, supabaseConfigured } from './server';

export interface CurrentUser {
	id: string;
	email: string | null;
	fullName: string | null;
	plan: 'free' | 'pro';
	isPro: boolean;
}

/**
 * Resolve the logged-in user (and their plan) from request cookies.
 * Returns null if not authenticated or Supabase isn't configured.
 */
export async function getCurrentUser(cookies: AstroCookies, headers?: Headers): Promise<CurrentUser | null> {
	if (!supabaseConfigured) return null;
	try {
		const supabase = createSupabaseServerClient(cookies, headers);
		const { data: { user } } = await supabase.auth.getUser();
		if (!user) return null;

		const { data: profile } = await supabase
			.from('profiles')
			.select('full_name, plan, pro_until')
			.eq('id', user.id)
			.single();

		const proUntil = profile?.pro_until ? new Date(profile.pro_until) : null;
		const isPro = profile?.plan === 'pro' && (!proUntil || proUntil.getTime() > Date.now());

		return {
			id: user.id,
			email: user.email ?? null,
			fullName: profile?.full_name ?? (user.user_metadata?.full_name as string) ?? null,
			plan: isPro ? 'pro' : 'free',
			isPro,
		};
	} catch {
		return null;
	}
}
