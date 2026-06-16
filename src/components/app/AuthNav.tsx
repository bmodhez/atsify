import * as React from 'react';
import { FREE_LIMIT, readCount, type Feature } from '../../lib/usage';

type State =
	| { status: 'loading' }
	| { status: 'guest' }
	| { status: 'user'; email: string; name: string; plan: 'free' | 'pro'; userId: string };

const USAGE_FEATURES: { key: Feature; label: string }[] = [
	{ key: 'optimize', label: 'Optimizations' },
	{ key: 'cover-letter', label: 'Cover letters' },
];

export default function AuthNav({ variant = 'desktop' }: { variant?: 'desktop' | 'mobile' }) {
	const [state, setState] = React.useState<State>({ status: 'loading' });
	const [menuOpen, setMenuOpen] = React.useState(false);
	const [usageTick, setUsageTick] = React.useState(0);
	const wrapRef = React.useRef<HTMLDivElement>(null);

	React.useEffect(() => {
		let cancelled = false;

		// Resolve the user from the server (reads auth cookies) — avoids the
		// browser Supabase client's Web Locks hang.
		fetch('/api/auth/me', { headers: { 'Cache-Control': 'no-store' } })
			.then((r) => r.json())
			.then((data) => {
				if (cancelled) return;
				const u = data?.user;
				if (u) {
					setState({ status: 'user', email: u.email ?? '', name: u.name, plan: u.plan ?? 'free', userId: u.id });
				} else {
					setState({ status: 'guest' });
				}
			})
			.catch(() => { if (!cancelled) setState({ status: 'guest' }); });

		const onDocClick = (e: MouseEvent) => {
			if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setMenuOpen(false);
		};
		const onUsage = () => setUsageTick((t) => t + 1);
		document.addEventListener('click', onDocClick);
		window.addEventListener('atsify:usage-changed', onUsage);
		window.addEventListener('storage', onUsage);
		return () => {
			cancelled = true;
			document.removeEventListener('click', onDocClick);
			window.removeEventListener('atsify:usage-changed', onUsage);
			window.removeEventListener('storage', onUsage);
		};
	}, []);

	const logout = () => {
		// Server route clears the auth cookies, then redirects home.
		window.location.href = '/auth/signout';
	};

	// ── MOBILE variant ──────────────────────────────────────
	if (variant === 'mobile') {
		if (state.status === 'user') {
			return (
				<div className="flex items-center gap-2 w-full">
					<a href="/dashboard" className="flex-1 inline-flex h-10 items-center justify-center text-[14px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 transition-all">Dashboard</a>
					<button onClick={logout} className="flex-1 inline-flex h-10 items-center justify-center text-[14px] font-medium text-zinc-300 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] transition-all">Log out</button>
				</div>
			);
		}
		return (
			<div className="flex items-center gap-2 w-full">
				<a href="/login" className="flex-1 inline-flex h-10 items-center justify-center text-[14px] font-medium text-zinc-300 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] transition-all">Log in</a>
				<a href="/signup" className="flex-1 inline-flex h-10 items-center justify-center text-[14px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 transition-all">Sign up</a>
			</div>
		);
	}

	// ── DESKTOP variant ─────────────────────────────────────
	if (state.status === 'loading') {
		return <div className="h-9 w-32 rounded-lg bg-white/[0.04] animate-pulse" />;
	}

	if (state.status === 'guest') {
		return (
			<div className="flex items-center gap-2.5">
				<a href="/login" className="inline-flex h-9 px-4 items-center text-[15px] font-medium text-zinc-400 hover:text-zinc-100 rounded-md transition-colors duration-200">Log in</a>
				<a href="/dashboard" className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-[15px] font-medium rounded-md bg-white text-zinc-900 hover:bg-zinc-100 shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.4)] transition-all duration-200">
					Get started
					<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M3 6h6m0 0L6 3m3 3L6 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
				</a>
			</div>
		);
	}

	// logged in
	const initial = (state.name?.[0] || state.email?.[0] || 'U').toUpperCase();
	return (
		<div ref={wrapRef} className="relative">
			<button
				onClick={() => setMenuOpen((v) => !v)}
				aria-haspopup="menu"
				aria-expanded={menuOpen}
				className={'flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-full border transition-all duration-200 ' + (menuOpen ? 'border-violet-500/30 bg-violet-500/10' : 'border-white/10 bg-white/[0.03] hover:border-white/20')}
			>
				<span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-400 to-violet-700 text-[12px] font-bold text-white">{initial}</span>
				<span className="text-[14px] font-medium text-zinc-200 max-w-[120px] truncate">{state.name}</span>
				<svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={'text-zinc-500 transition-transform ' + (menuOpen ? 'rotate-180' : '')}><path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
			</button>

			<div
				role="menu"
				className={'absolute right-0 top-full mt-2 w-56 origin-top-right rounded-xl border border-white/10 bg-[#0B0B0F]/95 backdrop-blur-xl p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.6)] transition-all duration-200 ' + (menuOpen ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-1 pointer-events-none')}
			>
				<div className="px-2.5 py-2 border-b border-white/8 mb-1">
					<p className="text-[13px] font-semibold text-zinc-100 truncate">{state.name}</p>
					<p className="text-[12px] text-zinc-500 truncate">{state.email}</p>
				</div>

				{/* ── Subscription ──────────────────────────────── */}
				<div className="mx-1 mb-1 rounded-lg border border-white/8 bg-white/[0.02] px-2.5 py-2.5">
					<div className="flex items-center justify-between">
						<span className="text-[12px] font-medium text-zinc-400">Subscription</span>
						{state.plan === 'pro' ? (
							<span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-300 ring-1 ring-violet-500/25">
								<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7.4-6.3-4.6L5.7 21.4 8 14 2 9.4h7.6z" /></svg>
								PRO
							</span>
						) : (
							<span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold text-zinc-400 ring-1 ring-white/10">FREE</span>
						)}
					</div>

					{state.plan === 'pro' ? (
						<p className="mt-1.5 text-[11px] text-zinc-500">Unlimited AI generations</p>
					) : (
						<div className="mt-2 space-y-1.5" data-tick={usageTick}>
							{USAGE_FEATURES.map(({ key, label }) => {
								const used = Math.min(readCount(state.userId, key), FREE_LIMIT);
								const left = Math.max(0, FREE_LIMIT - used);
								return (
									<div key={key}>
										<div className="flex items-center justify-between text-[11px]">
											<span className="text-zinc-400">{label}</span>
											<span className={left === 0 ? 'font-semibold text-rose-300' : 'text-zinc-300'}>{left} of {FREE_LIMIT} left</span>
										</div>
										<div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.06]">
											<div className={'h-full rounded-full transition-all ' + (left === 0 ? 'bg-rose-400/70' : 'bg-violet-400/80')} style={{ width: `${(used / FREE_LIMIT) * 100}%` }} />
										</div>
									</div>
								);
							})}
						</div>
					)}

					{state.plan !== 'pro' && (
						<a href="/#pricing" className="mt-2.5 flex items-center justify-center gap-1.5 rounded-md bg-white text-zinc-900 h-7 text-[11px] font-semibold hover:bg-zinc-100 transition-colors">
							Upgrade to Pro
						</a>
					)}
				</div>

				<a href="/dashboard" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-100 transition-colors">
					<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
					Dashboard
				</a>
				<button onClick={logout} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-rose-300 hover:bg-rose-500/10 transition-colors">
					<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
					Log out
				</button>
			</div>
		</div>
	);
}
