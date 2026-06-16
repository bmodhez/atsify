import type { APIRoute } from 'astro';
import { getCurrentUser } from '../../../lib/supabase/auth';
import { createSupabaseAdminClient } from '../../../lib/supabase/server';
import { verifyPaymentSignature } from '../../../lib/payments/razorpay';

export const prerender = false;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ cookies, request }) => {
	try {
		const user = await getCurrentUser(cookies, request.headers);
		if (!user) return json({ error: 'auth_required' }, 401);

		const body = await request.json().catch(() => ({}));
		const orderId = String(body.razorpay_order_id ?? '');
		const paymentId = String(body.razorpay_payment_id ?? '');
		const signature = String(body.razorpay_signature ?? '');

		if (!orderId || !paymentId || !signature) {
			return json({ error: 'missing_fields' }, 422);
		}

		const valid = verifyPaymentSignature({ orderId, paymentId, signature });
		if (!valid) {
			// Mark the order as failed for audit purposes.
			try {
				const admin = createSupabaseAdminClient();
				await admin.from('payments')
					.update({ status: 'failed', razorpay_payment_id: paymentId })
					.eq('razorpay_order_id', orderId)
					.eq('user_id', user.id);
			} catch {}
			return json({ error: 'invalid_signature' }, 400);
		}

		// Signature OK → upgrade to Pro for 30 days and mark payment paid.
		const admin = createSupabaseAdminClient();
		const proUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

		const { error: profileErr } = await admin
			.from('profiles')
			.update({ plan: 'pro', pro_until: proUntil })
			.eq('id', user.id);
		if (profileErr) {
			console.error('[verify] profile upgrade failed:', profileErr);
			return json({ error: 'upgrade_failed' }, 500);
		}

		try {
			await admin.from('payments')
				.update({ status: 'paid', razorpay_payment_id: paymentId, razorpay_signature: signature })
				.eq('razorpay_order_id', orderId)
				.eq('user_id', user.id);
		} catch (e) {
			console.error('[verify] payment update failed:', e);
		}

		return json({ ok: true, plan: 'pro', proUntil });
	} catch (err) {
		console.error('[api/payments/verify] error:', err);
		return json({ error: 'verify_failed' }, 500);
	}
};
