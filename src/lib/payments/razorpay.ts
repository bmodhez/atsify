import crypto from 'node:crypto';

// ============================================================
// Razorpay server helpers (no SDK — plain REST + HMAC)
// ============================================================
// Secrets are server-only. We talk to Razorpay's REST API with
// Basic auth and verify checkout signatures with HMAC-SHA256.
// ============================================================

const env = (k: string) => import.meta.env[k] ?? process.env[k] ?? '';

export const RAZORPAY_KEY_ID = env('PUBLIC_RAZORPAY_KEY_ID');
const RAZORPAY_KEY_SECRET = env('RAZORPAY_KEY_SECRET');

/** Premium plan price in paise (defaults to ₹199.00). */
export const PREMIUM_PLAN_AMOUNT = Number(env('PREMIUM_PLAN_AMOUNT')) || 19900;

/** True when both Razorpay keys are present. */
export const razorpayConfigured = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);

export interface RazorpayOrder {
	id: string;
	amount: number;
	currency: string;
	status: string;
	receipt?: string;
}

/** Create a Razorpay order via the REST API. */
export async function createOrder(opts: {
	amount: number;
	receipt: string;
	notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
	const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
	const res = await fetch('https://api.razorpay.com/v1/orders', {
		method: 'POST',
		headers: {
			Authorization: `Basic ${auth}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			amount: opts.amount,
			currency: 'INR',
			receipt: opts.receipt,
			notes: opts.notes ?? {},
		}),
	});

	if (!res.ok) {
		const detail = await res.text().catch(() => '');
		throw new Error(`Razorpay order failed (${res.status}): ${detail}`);
	}
	return (await res.json()) as RazorpayOrder;
}

/**
 * Verify a checkout signature.
 * Razorpay signs `${order_id}|${payment_id}` with the key secret.
 */
export function verifyPaymentSignature(opts: {
	orderId: string;
	paymentId: string;
	signature: string;
}): boolean {
	if (!RAZORPAY_KEY_SECRET) return false;
	const expected = crypto
		.createHmac('sha256', RAZORPAY_KEY_SECRET)
		.update(`${opts.orderId}|${opts.paymentId}`)
		.digest('hex');
	// constant-time compare
	const a = Buffer.from(expected);
	const b = Buffer.from(opts.signature || '');
	return a.length === b.length && crypto.timingSafeEqual(a, b);
}
