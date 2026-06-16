import * as React from 'react';
import { createSupabaseBrowserClient, supabaseConfigured } from '../../lib/supabase/client';

const LEN = 8;

export default function VerifyOtp() {
	const [email, setEmail] = React.useState('');
	const [digits, setDigits] = React.useState<string[]>(Array(LEN).fill(''));
	const [loading, setLoading] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [notice, setNotice] = React.useState<string | null>(null);
	const [cooldown, setCooldown] = React.useState(0);
	const inputs = React.useRef<(HTMLInputElement | null)[]>([]);

	React.useEffect(() => {
		const p = new URLSearchParams(window.location.search);
		const e = p.get('email');
		if (e) setEmail(e);
		else {
			try { setEmail(sessionStorage.getItem('atsify:pendingEmail') || ''); } catch {}
		}
		setTimeout(() => inputs.current[0]?.focus(), 50);
	}, []);

	React.useEffect(() => {
		if (cooldown <= 0) return;
		const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
		return () => clearTimeout(t);
	}, [cooldown]);

	const code = digits.join('');

	const setDigit = (i: number, val: string) => {
		const clean = val.replace(/\D/g, '');
		if (!clean) { setDigits((d) => { const n = [...d]; n[i] = ''; return n; }); return; }
		// handle paste of full code
		if (clean.length > 1) {
			const chars = clean.slice(0, LEN).split('');
			const next = Array(LEN).fill('');
			chars.forEach((c, idx) => (next[idx] = c));
			setDigits(next);
			inputs.current[Math.min(chars.length, LEN - 1)]?.focus();
			return;
		}
		setDigits((d) => { const n = [...d]; n[i] = clean; return n; });
		if (i < LEN - 1) inputs.current[i + 1]?.focus();
	};

	const onKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
		if (e.key === 'ArrowLeft' && i > 0) inputs.current[i - 1]?.focus();
		if (e.key === 'ArrowRight' && i < LEN - 1) inputs.current[i + 1]?.focus();
	};

	const verify = async (e?: React.FormEvent) => {
		e?.preventDefault();
		setError(null); setNotice(null);
		if (!supabaseConfigured) { setError('Auth is not configured.'); return; }
		if (!email) { setError('Missing email. Please sign up again.'); return; }
		if (code.length !== LEN) { setError('Enter the 6-digit code.'); return; }

		setLoading(true);
		try {
			const supabase = createSupabaseBrowserClient();
			const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'signup' });
			if (error) throw error;
			window.location.href = '/dashboard';
		} catch (err: any) {
			setError(err?.message ?? 'Invalid or expired code.');
		} finally {
			setLoading(false);
		}
	};

	const resend = async () => {
		setError(null); setNotice(null);
		if (!email) { setError('Missing email.'); return; }
		try {
			const supabase = createSupabaseBrowserClient();
			const { error } = await supabase.auth.resend({ type: 'signup', email });
			if (error) throw error;
			setNotice('A new code has been sent to your email.');
			setCooldown(30);
		} catch (err: any) {
			setError(err?.message ?? 'Could not resend code.');
		}
	};

	return (
		<form onSubmit={verify} className="mt-6 grid gap-4">
			<p className="text-[13px] text-zinc-400">
				We sent an 8-digit code to {email ? <span className="text-zinc-200 font-medium">{email}</span> : 'your email'}. Enter it below to verify.
			</p>

			<div className="flex items-center justify-between gap-1.5" onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/\d/.test(t)) { e.preventDefault(); setDigit(0, t); } }}>
				{digits.map((d, i) => (
					<input
						key={i}
						ref={(el) => (inputs.current[i] = el)}
						inputMode="numeric"
						maxLength={1}
						value={d}
						onChange={(e) => setDigit(i, e.target.value)}
						onKeyDown={(e) => onKey(i, e)}
						className="h-11 sm:h-12 w-full max-w-[40px] rounded-lg border border-white/10 bg-[#0B0B0F] text-center text-lg font-semibold text-zinc-100 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500/40 transition-all"
					/>
				))}
			</div>

			{error && <p className="text-[13px] text-rose-300">{error}</p>}
			{notice && <p className="text-[13px] text-emerald-300">{notice}</p>}

			<button
				type="submit"
				disabled={loading || code.length !== LEN}
				className="inline-flex items-center justify-center h-11 px-5 text-[15px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all"
			>
				{loading ? 'Verifying…' : 'Verify & continue'}
			</button>

			<div className="flex items-center justify-between text-[13px]">
				<button type="button" onClick={resend} disabled={cooldown > 0} className="text-zinc-400 hover:text-zinc-200 disabled:opacity-50">
					{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
				</button>
				<a href="/signup" className="text-zinc-400 hover:text-zinc-200">Change email</a>
			</div>
		</form>
	);
}
