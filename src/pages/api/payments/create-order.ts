import type { APIRoute } from 'astro';
import { getCurrentUser } from '../../../lib/supabase/auth';
import { createSupabaseAdminClient } from '../../../lib/supabase/server';
import { createOrder, razorpayConfigured, PREMIUM_PLAN_AMOUNT, RAZORPAY_KEY_ID } from '../../../lib/payments/razorpay';

export const prerender = false;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ cookies, request }) => {
	try {
		const user = await getCurrentUser(cookies, request.headers);
		if (!user) return json({ error: 'auth_required' }, 401);
		if (user.isPro) return json({ error: 'already_pro' }, 409);

		if (!razorpayConfigured) return json({ error: 'payments_unconfigured' }, 503);

		const receipt = `pro_${user.id.slice(0, 8)}_${Date.now()}`;
		const order = await createOrder({
			amount: PREMIUM_PLAN_AMOUNT,
			receipt,
			notes: { userId: user.id, email: user.email ?? '', plan: 'pro' },
		});

		// Record the created order (best-effort — don't block checkout on it).
		try {
			const admin = createSupabaseAdminClient();
			await admin.from('payments').insert({
				user_id: user.id,
				razorpay_order_id: order.id,
				amount: order.amount,
				currency: order.currency,
				status: 'created',
			});
		} catch (e) {
			console.error('[create-order] payment insert failed:', e);
		}

		return json({
			ok: true,
			keyId: RAZORPAY_KEY_ID,
			orderId: order.id,
			amount: order.amount,
			currency: order.currency,
			prefill: { name: user.fullName ?? '', email: user.email ?? '' },
		});
	} catch (err) {
		console.error('[api/payments/create-order] error:', err);
		return json({ error: 'order_failed' }, 500);
	}
};
