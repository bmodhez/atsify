import * as React from 'react';
import { createSupabaseBrowserClient, supabaseConfigured } from '../../lib/supabase/client';

const field = 'h-11 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40';
const primaryBtn = 'inline-flex items-center justify-center h-11 px-5 text-[15px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 disabled:opacity-60 shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all';

export default function ResetPasswordForm() {
	// 'request' = ask for the reset email; 'update' = user arrived from the email link.
	const [mode, setMode] = React.useState<'request' | 'update'>('request');
	const [email, setEmail] = React.useState('');
	const [password, setPassword] = React.useState('');
	const [confirm, setConfirm] = React.useState('');
	const [loading, setLoading] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [notice, setNotice] = React.useState<string | null>(null);

	// Detect the recovery session (Supabase redirects back here after the email link).
	React.useEffect(() => {
		if (!supabaseConfigured) return;
		const supabase = createSupabaseBrowserClient();
		if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
			setMode('update');
		}
		const { data: sub } = supabase.auth.onAuthStateChange((event) => {
			if (event === 'PASSWORD_RECOVERY') setMode('update');
		});
		return () => sub.subscription.unsubscribe();
	}, []);

	const sendLink = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null); setNotice(null);
		if (!supabaseConfigured) { setError('Auth is not configured yet.'); return; }
		if (!email) { setError('Enter your email address.'); return; }

		setLoading(true);
		try {
			const supabase = createSupabaseBrowserClient();
			const { error } = await supabase.auth.resetPasswordForEmail(email, {
				redirectTo: `${window.location.origin}/reset-password`,
			});
			if (error) throw error;
			setNotice('Check your inbox — we sent you a password reset link.');
		} catch (err: any) {
			setError(err?.message ?? 'Could not send the reset link.');
		} finally {
			setLoading(false);
		}
	};

	const updatePassword = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null); setNotice(null);
		if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
		if (password !== confirm) { setError('Passwords do not match.'); return; }

		setLoading(true);
		try {
			const supabase = createSupabaseBrowserClient();
			const { error } = await supabase.auth.updateUser({ password });
			if (error) throw error;
			setNotice('Password updated. Redirecting to your dashboard…');
			setTimeout(() => { window.location.href = '/dashboard'; }, 1200);
		} catch (err: any) {
			setError(err?.message ?? 'Could not update your password. Request a new link and try again.');
		} finally {
			setLoading(false);
		}
	};

	if (mode === 'update') {
		return (
			<form onSubmit={updatePassword} className="mt-6 grid gap-3">
				<input className={field} type="password" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
				<input className={field} type="password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
				{error && <p className="text-[13px] text-rose-300">{error}</p>}
				{notice && <p className="text-[13px] text-emerald-300">{notice}</p>}
				<button type="submit" disabled={loading} className={primaryBtn}>{loading ? 'Saving…' : 'Set new password'}</button>
			</form>
		);
	}

	return (
		<form onSubmit={sendLink} className="mt-6 grid gap-3">
			<input className={field} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
			{error && <p className="text-[13px] text-rose-300">{error}</p>}
			{notice && <p className="text-[13px] text-emerald-300">{notice}</p>}
			<button type="submit" disabled={loading} className={primaryBtn}>{loading ? 'Sending…' : 'Send reset link'}</button>
			<p className="text-[12px] text-zinc-500">Remembered it? <a className="text-zinc-300 hover:text-zinc-100" href="/login">Back to log in</a></p>
		</form>
	);
}
