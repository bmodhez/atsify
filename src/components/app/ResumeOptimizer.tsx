import * as React from 'react';
import ResumeTextInput from './ResumeTextInput';
import PricingModal from './PricingModal';
import { checkAllowed, recordUse } from '../../lib/usage';

export default function ResumeOptimizer() {
	const [resumeText, setResumeText] = React.useState('');
	const [jd, setJd] = React.useState('');
	const [loading, setLoading] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [out, setOut] = React.useState<{ suggestions: string; missingKeywords: string[]; score: number; source: string } | null>(null);
	const [showPricing, setShowPricing] = React.useState(false);

	React.useEffect(() => {
		try {
			const lastJd = sessionStorage.getItem('atsify:lastJd');
			if (lastJd) setJd(lastJd);
		} catch {}
	}, []);

	const run = async () => {
		if (resumeText.trim().length < 40) { setError('Add your resume first (upload or paste).'); return; }

		// Free-tier paywall: block after the free limit is reached.
		const gate = await checkAllowed('optimize');
		if (!gate.allowed) { setShowPricing(true); return; }

		setLoading(true); setError(null); setOut(null);
		try {
			const res = await fetch('/api/optimize', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ resumeText, jobDescription: jd }),
			});
			const data = await res.json();
			if (!res.ok || data.error) throw new Error(data.error || 'Optimization failed.');
			setOut({ suggestions: data.suggestions, missingKeywords: data.missingKeywords ?? [], score: data.score, source: data.source });
			await recordUse('optimize');
		} catch (e: any) {
			setError(e.message ?? 'Something went wrong.');
		} finally {
			setLoading(false);
		}
	};

	const field = 'w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 py-2.5 text-[13px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40';

	return (
		<>
		<div className="grid gap-5 lg:grid-cols-2 items-start">
			<div className="grid gap-3 content-start">
				<ResumeTextInput value={resumeText} onChange={setResumeText} minH="min-h-[180px]" />
				<textarea className={field + ' min-h-[120px] resize-y'} placeholder="Paste the target job description…" value={jd} onChange={(e) => setJd(e.target.value)} />
				<button onClick={run} disabled={loading} className="inline-flex items-center justify-center gap-2 h-11 px-5 text-[15px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 disabled:opacity-60 shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all">
					{loading ? 'Optimizing…' : 'Optimize resume'}
				</button>
				{error && <p className="text-[13px] text-rose-300">{error}</p>}
			</div>

			<div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] p-5 min-h-[460px]">
				{loading ? (
					<div className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6">
						{/* animated aurora backdrop */}
						<div className="pointer-events-none absolute inset-0 opacity-60">
							<div className="absolute -top-1/3 left-1/4 h-72 w-72 rounded-full bg-violet-600/30 blur-3xl animate-cl-float" />
							<div className="absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-fuchsia-600/20 blur-3xl animate-cl-float-slow" />
						</div>

						{/* orbiting core */}
						<div className="relative h-24 w-24">
							<div className="absolute inset-0 rounded-full border border-violet-500/30" />
							<div className="absolute inset-0 rounded-full border-2 border-transparent border-t-violet-400 border-r-fuchsia-400 animate-spin [animation-duration:1.1s]" />
							<div className="absolute inset-2 rounded-full border border-transparent border-b-violet-300/70 animate-spin [animation-duration:1.6s] [animation-direction:reverse]" />
							<div className="absolute inset-0 flex items-center justify-center">
								<span className="h-3 w-3 rounded-full bg-violet-300 shadow-[0_0_18px_6px_rgba(167,139,250,0.7)] animate-pulse" />
							</div>
						</div>

						<div className="relative text-center">
							<p className="text-[14px] font-semibold text-zinc-100">Optimizing your resume</p>
							<p className="mt-1 text-[12px] text-zinc-400">Matching keywords, scoring and building your rewrite plan…</p>
						</div>

						{/* shimmer skeleton lines */}
						<div className="relative w-full max-w-sm space-y-2.5">
							{[90, 78, 95, 66, 84].map((w, i) => (
								<div key={i} className="h-2.5 overflow-hidden rounded-full bg-white/[0.04]" style={{ width: `${w}%` }}>
									<div className="h-full w-full animate-cl-shimmer bg-gradient-to-r from-transparent via-violet-400/40 to-transparent" />
								</div>
							))}
						</div>
					</div>
				) : out ? (
					<>
						<div className="flex items-center justify-between">
							<p className="text-[14px] font-semibold text-zinc-100">Optimization plan</p>
							<span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">{out.source === 'ai' ? 'AI' : 'Engine'} · score {out.score}</span>
						</div>
						{out.missingKeywords.length > 0 && (
							<div className="mt-3 flex flex-wrap gap-1.5">
								{out.missingKeywords.map((k) => <span key={k} className="rounded-md bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200 ring-1 ring-rose-500/20">{k}</span>)}
							</div>
						)}
						<pre className="mt-4 whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-zinc-300">{out.suggestions}</pre>
					</>
				) : (
					<p className="text-[13px] text-zinc-500">Paste your resume + JD and run — you'll get a prioritized rewrite plan with the exact keywords to add.</p>
				)}
			</div>
		</div>
		<PricingModal open={showPricing} onClose={() => setShowPricing(false)} feature="optimize" />
		</>
	);
}
