import * as React from 'react';
import { createSupabaseBrowserClient, supabaseConfigured } from '../../lib/supabase/client';

declare global {
	interface Window { Razorpay?: any }
}

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadCheckout(): Promise<boolean> {
	return new Promise((resolve) => {
		if (window.Razorpay) return resolve(true);
		const existing = document.querySelector(`script[src="${CHECKOUT_SRC}"]`);
		if (existing) {
			existing.addEventListener('load', () => resolve(true), { once: true });
			existing.addEventListener('error', () => resolve(false), { once: true });
			return;
		}
		const s = document.createElement('script');
		s.src = CHECKOUT_SRC;
		s.onload = () => resolve(true);
		s.onerror = () => resolve(false);
		document.body.appendChild(s);
	});
}

export default function GoProButton({
	className = '',
	label = 'Go Pro',
}: {
	className?: string;
	label?: string;
}) {
	const [loading, setLoading] = React.useState(false);
	const [msg, setMsg] = React.useState<{ type: 'error' | 'success'; text: string } | null>(null);

	const start = async () => {
		setMsg(null);

		// 1) Must be logged in — otherwise send to login and come back here.
		if (!supabaseConfigured) { setMsg({ type: 'error', text: 'Payments are not configured.' }); return; }
		const supabase = createSupabaseBrowserClient();
		const { data: { user } } = await supabase.auth.getUser();
		if (!user) {
			const next = encodeURIComponent('/#pricing');
			window.location.href = `/login?next=${next}`;
			return;
		}

		setLoading(true);
		try {
			// 2) Create the order on the server.
			const res = await fetch('/api/payments/create-order', { method: 'POST' });
			const data = await res.json();
			if (res.status === 409 && data.error === 'already_pro') {
				setMsg({ type: 'success', text: "You're already on Pro 🎉" });
				return;
			}
			if (!res.ok || !data.ok) {
				const map: Record<string, string> = {
					auth_required: 'Please log in to upgrade.',
					payments_unconfigured: 'Payments are not set up yet. Add your Razorpay keys.',
					order_failed: 'Could not start checkout. Try again.',
				};
				throw new Error(map[data.error] ?? 'Could not start checkout.');
			}

			// 3) Load Razorpay checkout.
			const ready = await loadCheckout();
			if (!ready || !window.Razorpay) throw new Error('Could not load the payment window.');

			// 4) Open the checkout modal.
			const rzp = new window.Razorpay({
				key: data.keyId,
				order_id: data.orderId,
				amount: data.amount,
				currency: data.currency,
				name: 'FindMyAts Pro',
				description: 'Unlimited AI optimizations + cover letters',
				theme: { color: '#8B5CF6' },
				prefill: data.prefill,
				handler: async (resp: any) => {
					setLoading(true);
					try {
						const v = await fetch('/api/payments/verify', {
							method: 'POST',
							headers: { 'Content-Type': 'application/json' },
							body: JSON.stringify(resp),
						});
						const vd = await v.json();
						if (v.ok && vd.ok) {
							setMsg({ type: 'success', text: "You're Pro now 🎉 Redirecting…" });
							setTimeout(() => { window.location.href = '/dashboard'; }, 1200);
						} else {
							setMsg({ type: 'error', text: 'Payment captured but verification failed. Contact support.' });
						}
					} catch {
						setMsg({ type: 'error', text: 'Verification failed. If charged, contact support.' });
					} finally {
						setLoading(false);
					}
				},
				modal: { ondismiss: () => setLoading(false) },
			});
			rzp.on('payment.failed', () => {
				setMsg({ type: 'error', text: 'Payment failed. Please try again.' });
				setLoading(false);
			});
			rzp.open();
		} catch (e: any) {
			setMsg({ type: 'error', text: e?.message ?? 'Something went wrong.' });
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="w-full">
			<button onClick={start} disabled={loading} className={className + ' disabled:opacity-60'}>
				{loading ? 'Processing…' : label}
			</button>
			{msg && (
				<p className={'mt-2 text-center text-[12px] ' + (msg.type === 'error' ? 'text-rose-300' : 'text-emerald-300')}>
					{msg.text}
				</p>
			)}
		</div>
	);
}
