import { createSupabaseBrowserClient, supabaseConfigured } from './supabase/client';

// ============================================================
// Free-tier usage metering (client-side)
// ------------------------------------------------------------
// Free users get a limited number of AI generations per feature.
// Pro users are unlimited. Counts are stored in localStorage,
// keyed per user id + feature, and bypassed entirely for Pro.
// ============================================================

export type Feature = 'optimize' | 'cover-letter';

/** Free generations allowed per feature before the paywall. */
export const FREE_LIMIT = 2;

export const FEATURE_LABELS: Record<Feature, string> = {
	optimize: 'Resume optimizations',
	'cover-letter': 'Cover letters',
};

export interface Account {
	userId: string | null;
	isPro: boolean;
}

let cache: Account | null = null;

/** Resolve the current user id + Pro status (cached for the session). */
export async function getAccount(force = false): Promise<Account> {
	if (cache && !force) return cache;
	if (!supabaseConfigured) return (cache = { userId: null, isPro: false });
	try {
		const supabase = createSupabaseBrowserClient();
		const { data: { user } } = await supabase.auth.getUser();
		if (!user) return (cache = { userId: null, isPro: false });

		const { data: profile } = await supabase
			.from('profiles')
			.select('plan, pro_until')
			.eq('id', user.id)
			.single();

		const proUntil = profile?.pro_until ? new Date(profile.pro_until) : null;
		const isPro = profile?.plan === 'pro' && (!proUntil || proUntil.getTime() > Date.now());
		return (cache = { userId: user.id, isPro });
	} catch {
		return (cache = { userId: null, isPro: false });
	}
}

function keyFor(userId: string | null, feature: Feature) {
	return `atsify:usage:${userId ?? 'anon'}:${feature}`;
}

/** How many times this feature has been used by the current user. */
export function readCount(userId: string | null, feature: Feature): number {
	try {
		return parseInt(localStorage.getItem(keyFor(userId, feature)) || '0', 10) || 0;
	} catch {
		return 0;
	}
}

/** Increment + persist the usage count, then notify listeners (e.g. the nav). */
export function bumpCount(userId: string | null, feature: Feature): number {
	const next = readCount(userId, feature) + 1;
	try {
		localStorage.setItem(keyFor(userId, feature), String(next));
		window.dispatchEvent(new CustomEvent('atsify:usage-changed'));
	} catch {}
	return next;
}

export interface Gate {
	allowed: boolean;
	isPro: boolean;
	used: number;
	remaining: number;
}

/** Check whether the user may run this feature once more. */
export async function checkAllowed(feature: Feature): Promise<Gate> {
	const { userId, isPro } = await getAccount();
	if (isPro) return { allowed: true, isPro, used: 0, remaining: Infinity };
	const used = readCount(userId, feature);
	return { allowed: used < FREE_LIMIT, isPro, used, remaining: Math.max(0, FREE_LIMIT - used) };
}

/** Record a successful generation (no-op for Pro users). */
export async function recordUse(feature: Feature): Promise<void> {
	const { userId, isPro } = await getAccount();
	if (isPro) return;
	bumpCount(userId, feature);
}
