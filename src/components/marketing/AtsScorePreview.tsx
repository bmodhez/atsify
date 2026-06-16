import * as React from 'react';

type Breakdown = { label: string; value: number };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export default function AtsScorePreview() {
	const [score, setScore] = React.useState(0);
	const [barsVisible, setBarsVisible] = React.useState(false);
	const target = 92;

	const breakdown: Breakdown[] = [
		{ label: 'Keyword match', value: 90 },
		{ label: 'Skills alignment', value: 84 },
		{ label: 'Experience match', value: 78 },
		{ label: 'Readability', value: 88 },
		{ label: 'Format & structure', value: 80 },
		{ label: 'ATS parsability', value: 96 },
	];

	React.useEffect(() => {
		let raf = 0;
		const started = performance.now();
		const durationMs = 1100;
		const tick = (now: number) => {
			const t = clamp((now - started) / durationMs, 0, 1);
			const eased = 1 - Math.pow(1 - t, 3);
			setScore(Math.round(target * eased));
			if (t < 1) raf = requestAnimationFrame(tick);
			else setBarsVisible(true);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, []);

	const circumference = 2 * Math.PI * 32;
	const dashOffset = circumference - (score / 100) * circumference;

	return (
		<div className="relative w-full max-w-[420px] mx-auto">
			{/* Soft outer glow */}
			<div className="absolute -inset-6 bg-violet-500/10 blur-3xl rounded-full pointer-events-none" />

			{/* Card */}
			<div className="relative rounded-2xl border border-white/8 bg-gradient-to-b from-white/[0.04] to-white/[0.01] backdrop-blur-xl shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)]">
				{/* Top accent line */}
				<div className="absolute top-0 left-6 right-6 h-px bg-gradient-to-r from-transparent via-violet-500/50 to-transparent" />

				{/* Window chrome */}
				<div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/6">
					<div className="flex items-center gap-2">
						<div className="flex gap-1.5">
							<span className="h-2 w-2 rounded-full bg-white/15" />
							<span className="h-2 w-2 rounded-full bg-white/15" />
							<span className="h-2 w-2 rounded-full bg-white/15" />
						</div>
						<div className="ml-2 sm:ml-3 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/5 ring-1 ring-white/8">
							<svg width="10" height="10" viewBox="0 0 12 12" fill="none">
								<path d="M3 5V3.5a2.5 2.5 0 0 1 5 0V5" stroke="currentColor" strokeWidth="1.2" className="text-zinc-500" />
								<rect x="2" y="5" width="8" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.2" className="text-zinc-500" />
							</svg>
							<span className="text-[10px] text-zinc-500 font-medium">atsify.ai/report</span>
						</div>
					</div>
					<span className="text-[10px] font-semibold tracking-widest text-zinc-600 uppercase">Live</span>
				</div>

				{/* Body */}
				<div className="p-4 sm:p-5">
					<div className="flex items-center justify-between mb-4 gap-3">
						<div className="min-w-0">
							<p className="text-[10px] sm:text-[11px] font-medium text-zinc-500 uppercase tracking-widest">Resume Report</p>
							<p className="mt-0.5 text-sm font-semibold text-zinc-100 truncate">Senior Frontend Engineer</p>
						</div>
						<div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/8 px-2.5 py-1 shrink-0">
							<span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
							<span className="text-[11px] font-semibold text-emerald-300">Match</span>
						</div>
					</div>

					{/* Score + bars */}
					<div className="flex items-center gap-4 sm:gap-5">
						<div className="relative h-[80px] w-[80px] sm:h-[88px] sm:w-[88px] shrink-0">
							<svg className="absolute inset-0 -rotate-90" viewBox="0 0 72 72">
								<circle cx="36" cy="36" r="32" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
								<defs>
									<linearGradient id="scoreRing" x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
										<stop offset="0%" stopColor="#C4B5FD" />
										<stop offset="100%" stopColor="#7C3AED" />
									</linearGradient>
								</defs>
								<circle
									cx="36" cy="36" r="32"
									fill="none"
									stroke="url(#scoreRing)"
									strokeWidth="6"
									strokeLinecap="round"
									strokeDasharray={circumference}
									strokeDashoffset={dashOffset}
									style={{ transition: 'stroke-dashoffset 0.05s linear' }}
								/>
							</svg>
							<div className="absolute inset-0 flex flex-col items-center justify-center">
								<span className="text-2xl font-bold tracking-tight text-zinc-50 tabular-nums">{score}</span>
								<span className="text-[9px] text-zinc-500 font-medium tracking-widest">/ 100</span>
							</div>
						</div>

						<div className="min-w-0 flex-1 grid gap-2">
							{breakdown.map((b, i) => (
								<div key={b.label} className="flex items-center gap-2 sm:gap-2.5">
									<p className="text-[10px] sm:text-[11px] text-zinc-400 truncate w-[80px] sm:w-[110px] shrink-0">{b.label}</p>
									<div className="flex-1 min-w-0 h-1 overflow-hidden rounded-full bg-white/5">
										<div
											className="h-full rounded-full bg-gradient-to-r from-violet-400 to-violet-600"
											style={{
												width: barsVisible ? `${b.value}%` : '0%',
												transition: `width 700ms cubic-bezier(0.21, 0.74, 0.27, 1) ${i * 70}ms`,
											}}
										/>
									</div>
									<p className="text-[10px] sm:text-[11px] font-semibold text-zinc-200 tabular-nums w-[24px] sm:w-[28px] text-right shrink-0">{b.value}</p>
								</div>
							))}
						</div>
					</div>

					{/* Footer insight pills */}
					<div className="mt-5 grid grid-cols-3 gap-1.5">
						<div className="rounded-lg border border-white/6 bg-white/[0.02] px-2 sm:px-2.5 py-2">
							<p className="text-[10px] text-zinc-500 font-medium tracking-wide">Missing</p>
							<p className="mt-0.5 text-[11px] sm:text-xs font-semibold text-zinc-200">3 keywords</p>
						</div>
						<div className="rounded-lg border border-white/6 bg-white/[0.02] px-2 sm:px-2.5 py-2">
							<p className="text-[10px] text-zinc-500 font-medium tracking-wide">Issues</p>
							<p className="mt-0.5 text-[11px] sm:text-xs font-semibold text-zinc-200">2 format</p>
						</div>
						<div className="rounded-lg border border-emerald-500/15 bg-emerald-500/5 px-2 sm:px-2.5 py-2">
							<p className="text-[10px] text-emerald-400/80 font-medium tracking-wide">Rewrites</p>
							<p className="mt-0.5 text-[11px] sm:text-xs font-semibold text-emerald-300">Ready</p>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
