import * as React from 'react';

type Pref = 'light' | 'dark' | 'system';

const systemDark = () =>
	typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

function applyTheme(pref: Pref) {
	const resolved = pref === 'system' ? (systemDark() ? 'dark' : 'light') : pref;
	const root = document.documentElement;
	root.classList.add('theme-switching');
	root.dataset.theme = resolved;
	window.setTimeout(() => root.classList.remove('theme-switching'), 240);
}

const ICONS: Record<Pref, React.ReactNode> = {
	light: (
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
			<circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
		</svg>
	),
	system: (
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
			<rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" />
		</svg>
	),
	dark: (
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
			<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
		</svg>
	),
};

const OPTIONS: { value: Pref; label: string }[] = [
	{ value: 'light', label: 'Light' },
	{ value: 'system', label: 'System' },
	{ value: 'dark', label: 'Dark' },
];

export default function ThemeToggle() {
	const [pref, setPref] = React.useState<Pref>('system');
	const [open, setOpen] = React.useState(false);
	const wrapRef = React.useRef<HTMLDivElement>(null);
	const closeTimer = React.useRef<number | undefined>(undefined);

	React.useEffect(() => {
		const stored = (localStorage.getItem('theme') as Pref) || 'system';
		setPref(stored);

		const mq = window.matchMedia('(prefers-color-scheme: dark)');
		const onChange = () => {
			if ((localStorage.getItem('theme') || 'system') === 'system') applyTheme('system');
		};
		mq.addEventListener?.('change', onChange);

		const onDocClick = (e: MouseEvent) => {
			if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
		};
		document.addEventListener('click', onDocClick);
		return () => {
			mq.removeEventListener?.('change', onChange);
			document.removeEventListener('click', onDocClick);
		};
	}, []);

	const choose = (value: Pref) => {
		setPref(value);
		try { localStorage.setItem('theme', value); } catch {}
		applyTheme(value);
		setOpen(false);
	};

	const openNow = () => { window.clearTimeout(closeTimer.current); setOpen(true); };
	const closeSoon = () => { closeTimer.current = window.setTimeout(() => setOpen(false), 160); };

	return (
		<div
			ref={wrapRef}
			className="relative"
			onMouseEnter={openNow}
			onMouseLeave={closeSoon}
		>
			{/* Trigger — shows the current theme icon */}
			<button
				type="button"
				aria-haspopup="menu"
				aria-expanded={open}
				aria-label="Change theme"
				onClick={() => setOpen((v) => !v)}
				className={
					'inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-200 ' +
					(open
						? 'border-violet-500/30 bg-violet-500/15 text-violet-300'
						: 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-100 hover:border-white/20')
				}
			>
				{ICONS[pref]}
			</button>

			{/* Dropdown */}
			<div
				role="menu"
				className={
					'absolute right-0 top-full mt-2 w-40 origin-top-right rounded-xl border border-white/10 bg-[#0B0B0F]/95 backdrop-blur-xl p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.6)] transition-all duration-200 ' +
					(open ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-1 pointer-events-none')
				}
			>
				{OPTIONS.map((opt) => {
					const active = pref === opt.value;
					return (
						<button
							key={opt.value}
							type="button"
							role="menuitemradio"
							aria-checked={active}
							onClick={() => choose(opt.value)}
							className={
								'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 ' +
								(active ? 'bg-violet-500/15 text-violet-300' : 'text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-100')
							}
						>
							<span className="inline-flex h-4 w-4 items-center justify-center">{ICONS[opt.value]}</span>
							{opt.label}
							{active && (
								<svg className="ml-auto" width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
							)}
						</button>
					);
				})}
			</div>
		</div>
	);
}
