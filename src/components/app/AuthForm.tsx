import * as React from 'react';
import { createSupabaseBrowserClient, supabaseConfigured, SUPABASE_URL, SUPABASE_ANON_KEY } from '../../lib/supabase/client';

type Mode = 'login' | 'signup';

// Reject if a promise takes too long, so the UI never hangs forever.
function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
	return Promise.race([
		p,
		new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${label} timed out. Check your connection and try again.`)), ms)),
	]);
}

// Persist the session via a server endpoint (writes auth cookies). Done on the
// server to avoid the browser Supabase client's Web Locks hang.
async function persistSession(access_token: string, refresh_token: string) {
	const res = await withTimeout(fetch('/api/auth/set-session', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ access_token, refresh_token }),
	}), 10000, 'Session');
	const data = await res.json().catch(() => ({}));
	if (!res.ok || !data.ok) throw new Error(data.error || 'Could not start your session. Please try again.');
}

export default function AuthForm({ mode }: { mode: Mode }) {
	const [email, setEmail] = React.useState('');
	const [password, setPassword] = React.useState('');
	const [fullName, setFullName] = React.useState('');
	const [loading, setLoading] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [notice, setNotice] = React.useState<string | null>(null);

	const field = 'h-11 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40';

	// Where to go after a successful auth (honors ?next=, defaults to dashboard).
	const nextUrl = () => {
		try {
			const n = new URLSearchParams(window.location.search).get('next');
			if (n && n.startsWith('/')) return n;
		} catch {}
		return '/dashboard';
	};

	const submit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null); setNotice(null);

		if (!supabaseConfigured) {
			setError('Auth is not configured yet. Add Supabase keys to .env to enable login.');
			return;
		}
		if (!email || !password) { setError('Email and password are required.'); return; }
		if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }

		setLoading(true);
		try {
			if (mode === 'signup') {
				// Create the account via the REST endpoint (avoids client-side hangs).
				const res = await withTimeout(fetch(`${SUPABASE_URL}/auth/v1/signup`, {
					method: 'POST',
					headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
					body: JSON.stringify({ email, password, data: { full_name: fullName } }),
				}), 15000, 'Sign up');
				const data = await res.json();
				if (!res.ok) throw new Error(data.error_description || data.msg || data.error || 'Could not create account.');

				// If a session came back, persist it server-side and go in. Otherwise verify email.
				if (data.access_token && data.refresh_token) {
					await persistSession(data.access_token, data.refresh_token);
					window.location.href = nextUrl();
					return;
				}
				try { sessionStorage.setItem('atsify:pendingEmail', email); } catch {}
				window.location.href = `/verify?email=${encodeURIComponent(email)}`;
			} else {
				// Sign in via the REST token endpoint, then persist the session server-side.
				const res = await withTimeout(fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
					method: 'POST',
					headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
					body: JSON.stringify({ email, password }),
				}), 15000, 'Login');
				const data = await res.json();
				if (!res.ok) throw new Error(data.error_description || data.msg || data.error || 'Invalid email or password.');

				await persistSession(data.access_token, data.refresh_token);
				window.location.href = nextUrl();
			}
		} catch (err: any) {
			setError(err?.message ?? 'Something went wrong.');
		} finally {
			setLoading(false);
		}
	};

	const googleSignIn = async () => {
		setError(null);
		if (!supabaseConfigured) { setError('Auth is not configured yet.'); return; }
		try {
			const supabase = createSupabaseBrowserClient();
			const { error } = await supabase.auth.signInWithOAuth({
				provider: 'google',
				options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextUrl())}` },
			});
			if (error) throw error;
		} catch (err: any) {
			setError(err?.message ?? 'Google sign-in failed.');
		}
	};

	return (
		<form onSubmit={submit} className="mt-6 grid gap-3">
			{mode === 'signup' && (
				<input className={field} placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
			)}
			<input className={field} placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
			<input className={field} placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />

			{error && <p className="text-[13px] text-rose-300">{error}</p>}
			{notice && <p className="text-[13px] text-emerald-300">{notice}</p>}

			<button
				type="submit"
				disabled={loading}
				className="inline-flex items-center justify-center h-11 px-5 text-[15px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 disabled:opacity-60 shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all"
			>
				{loading ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Continue'}
			</button>

			<button
				type="button"
				onClick={googleSignIn}
				className="inline-flex items-center justify-center gap-2 h-11 px-5 text-[15px] font-medium rounded-lg bg-white/5 text-zinc-200 ring-1 ring-inset ring-white/10 hover:bg-white/8 transition-all"
			>
				<svg width="16" height="16" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
				{mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
			</button>

			{mode === 'login' ? (
				<div className="flex items-center justify-between text-[13px]">
					<a className="text-zinc-400 hover:text-zinc-200" href="/reset-password">Forgot password?</a>
					<a className="text-zinc-400 hover:text-zinc-200" href="/signup">Create account</a>
				</div>
			) : (
				<p className="text-[12px] text-zinc-500">Already have an account? <a className="text-zinc-300 hover:text-zinc-100" href="/login">Log in</a></p>
			)}
		</form>
	);
}
