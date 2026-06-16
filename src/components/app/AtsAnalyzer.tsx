import * as React from 'react';

// ── Types mirrored from the engine (client-side shape only) ────────
interface KeywordHit { term: string; matched: boolean; category: string; weight: number; }
interface SubScore { value: number; weight: number; label: string; }
interface FormatIssue { id: string; severity: 'high' | 'medium' | 'low'; title: string; detail: string; }
interface Recommendation { priority: 'high' | 'medium' | 'low'; title: string; detail: string; }
interface AnalysisResult {
	score: number;
	verdict: 'excellent' | 'strong' | 'fair' | 'weak';
	subScores: Record<string, SubScore>;
	keywords: { matched: KeywordHit[]; missing: KeywordHit[]; coverage: number };
	sections: { contact: boolean; summary: boolean; experience: boolean; education: boolean; skills: boolean; email: string | null; phone: string | null; links: string[] };
	formatIssues: FormatIssue[];
	recommendations: Recommendation[];
	stats: { wordCount: number; bulletCount: number; quantifiedBullets: number; actionVerbCount: number; avgBulletWords: number; readingMinutes: number };
	meta: { hasJobDescription: boolean; company: string | null; engineMs: number };
}

const COMPANIES = [
	{ value: '', label: 'General ATS' },
	{ value: 'tcs', label: 'TCS' },
	{ value: 'infosys', label: 'Infosys' },
	{ value: 'wipro', label: 'Wipro' },
	{ value: 'amazon', label: 'Amazon' },
	{ value: 'google', label: 'Google' },
	{ value: 'microsoft', label: 'Microsoft' },
];

const scoreColor = (s: number) => (s >= 85 ? '#34d399' : s >= 70 ? '#a78bfa' : s >= 50 ? '#fbbf24' : '#fb7185');

export default function AtsAnalyzer() {
	const [file, setFile] = React.useState<File | null>(null);
	const [jd, setJd] = React.useState('');
	const [company, setCompany] = React.useState('');
	const [dragActive, setDragActive] = React.useState(false);
	const [loading, setLoading] = React.useState(false);
	const [progress, setProgress] = React.useState(0);
	const [stageIdx, setStageIdx] = React.useState(0);
	const [error, setError] = React.useState<string | null>(null);
	const [result, setResult] = React.useState<AnalysisResult | null>(null);
	const [jdMode, setJdMode] = React.useState<'paste' | 'url'>('paste');
	const [jdUrl, setJdUrl] = React.useState('');
	const [fetchingUrl, setFetchingUrl] = React.useState(false);
	const [urlError, setUrlError] = React.useState<string | null>(null);
	const [urlOk, setUrlOk] = React.useState(false);
	const inputId = React.useId();

	const STAGES = [
		'Uploading resume…',
		'Extracting text…',
		'Detecting sections…',
		'Matching keywords…',
		'Scoring & building report…',
	];

	const onPick = (f: File | null) => {
		if (!f) return;
		if (f.size > 10 * 1024 * 1024) { setError('File too large (max 10MB).'); return; }
		setError(null);
		setFile(f);
	};

	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

	const importFromUrl = async () => {
		if (!jdUrl.trim()) { setUrlError('Paste a job URL first.'); return; }
		setFetchingUrl(true); setUrlError(null); setUrlOk(false);
		try {
			const res = await fetch('/api/fetch-jd', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ url: jdUrl.trim() }),
			});
			const data = await res.json();
			if (!res.ok || data.error) throw new Error(data.error || 'Could not import.');
			setJd(data.text);
			setUrlOk(true);
			setJdMode('paste'); // show the extracted text so the user can review/edit
		} catch (e: any) {
			setUrlError(e.message ?? 'Could not import from that URL.');
		} finally {
			setFetchingUrl(false);
		}
	};

	const analyze = async () => {
		if (!file) { setError('Please upload a resume (PDF or DOCX).'); return; }
		setLoading(true);
		setError(null);
		setResult(null);
		setProgress(0);
		setStageIdx(0);

		const started = performance.now();

		// Kick off the real request immediately
		const form = new FormData();
		form.append('resume', file);
		form.append('jobDescription', jd);
		form.append('company', company);
		const request = fetch('/api/analyze', { method: 'POST', body: form })
			.then(async (res) => ({ ok: res.ok, data: await res.json() }))
			.catch((e) => ({ ok: false, data: { error: e?.message } as any }));

		// Animate staged progress (engine is instant, so we pace the UX)
		const targets = [18, 40, 62, 84, 96];
		try {
			for (let i = 0; i < STAGES.length; i++) {
				setStageIdx(i);
				setProgress(targets[i]);
				await sleep(300);
			}

			const { ok, data } = await request;

			// Ensure a smooth minimum duration
			const elapsed = performance.now() - started;
			if (elapsed < 1700) await sleep(1700 - elapsed);

			if (!ok || data.error) throw new Error(data.error || 'Analysis failed.');

			setProgress(100);
			await sleep(280);

			setResult(data.result);
			try {
				if (data.resumeText) sessionStorage.setItem('atsify:lastResume', data.resumeText);
				sessionStorage.setItem('atsify:lastJd', jd);
				sessionStorage.setItem('atsify:lastResult', JSON.stringify(data.result));
			} catch {}
			setTimeout(() => document.getElementById('analysis-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
		} catch (e: any) {
			setError(e.message ?? 'Something went wrong.');
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="grid gap-6">
			{/* ── Input panel ─────────────────────────────────────── */}
			<div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
				{/* Dropzone */}
				<label
					htmlFor={inputId}
					className={
						'group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border p-7 text-center transition ' +
						(dragActive ? 'border-violet-400/50 bg-violet-500/5' : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]')
					}
					onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
					onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
					onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
					onDrop={(e) => { e.preventDefault(); setDragActive(false); onPick(e.dataTransfer.files?.[0] ?? null); }}
				>
					<input id={inputId} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
					<div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/12 ring-1 ring-violet-500/20">
						<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" stroke="#C4B5FD" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
					</div>
					<p className="mt-3 text-[15px] font-semibold text-zinc-100">{file ? 'Replace resume' : 'Drop your resume'}</p>
					<p className="mt-1 text-[13px] text-zinc-400">PDF or DOCX · max 10MB</p>
					{file && (
						<div className="mt-4 w-full flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B0B0F] p-3 text-left">
							<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/12 ring-1 ring-violet-500/20">
								<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C4B5FD" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
							</span>
							<div className="min-w-0 flex-1">
								<p className="text-[13px] font-medium text-zinc-100 truncate">{file.name}</p>
								<p className="mt-0.5 text-[11px] text-zinc-500">{(file.size / 1024).toFixed(0)} KB</p>
							</div>
							<button
								type="button"
								aria-label="Remove file"
								title="Remove"
								onClick={(e) => {
									e.preventDefault();
									e.stopPropagation();
									setFile(null);
									setResult(null);
									setError(null);
								}}
								className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-rose-300 hover:border-rose-500/30 hover:bg-rose-500/10 transition-all"
							>
								<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/></svg>
							</button>
						</div>
					)}
				</label>

				{/* JD + company */}
				<div className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.02] p-5 min-h-[280px]">
					<div className="flex items-center justify-between gap-3">
						<p className="text-[14px] font-semibold text-zinc-100">Job description</p>
						<select
							value={company}
							onChange={(e) => setCompany(e.target.value)}
							className="h-8 rounded-lg border border-white/10 bg-[#0B0B0F] px-2 text-[12px] text-zinc-200 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
						>
							{COMPANIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
						</select>
					</div>

					{/* Mode toggle */}
					<div className="mt-3 self-start inline-flex rounded-lg border border-white/10 bg-[#0B0B0F] p-0.5 text-[12px]">
						<button
							type="button"
							onClick={() => setJdMode('paste')}
							className={'px-3 py-1.5 rounded-md font-medium transition-colors ' + (jdMode === 'paste' ? 'bg-violet-500/20 text-violet-300' : 'text-zinc-400 hover:text-zinc-200')}
						>
							Paste text
						</button>
						<button
							type="button"
							onClick={() => setJdMode('url')}
							className={'px-3 py-1.5 rounded-md font-medium transition-colors ' + (jdMode === 'url' ? 'bg-violet-500/20 text-violet-300' : 'text-zinc-400 hover:text-zinc-200')}
						>
							Import from URL
						</button>
					</div>

					{jdMode === 'url' ? (
						<div className="mt-3 grid gap-2">
							<div className="flex gap-2">
								<input
									type="url"
									value={jdUrl}
									onChange={(e) => { setJdUrl(e.target.value); setUrlError(null); }}
									onKeyDown={(e) => { if (e.key === 'Enter') importFromUrl(); }}
									placeholder="https://company.com/careers/job-123"
									className="h-10 flex-1 rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-[13px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
								/>
								<button
									type="button"
									onClick={importFromUrl}
									disabled={fetchingUrl}
									className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-[13px] font-semibold rounded-xl bg-white/10 text-zinc-100 ring-1 ring-inset ring-white/15 hover:bg-white/15 disabled:opacity-60 transition-all"
								>
									{fetchingUrl ? (
										<svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>
									) : 'Import'}
								</button>
							</div>
							{urlError && <p className="text-[12px] text-rose-300">{urlError}</p>}
							<p className="text-[11px] text-zinc-500">Works best with public career pages. LinkedIn/Naukri often block bots — if it fails, paste the text instead.</p>
						</div>
					) : (
						<div className="mt-3 relative flex-1 flex flex-col">
							<textarea
								value={jd}
								onChange={(e) => { setJd(e.target.value); setUrlOk(false); }}
								placeholder="Paste the job description for a precise keyword match (optional but recommended)…"
								className="flex-1 min-h-[148px] w-full resize-y rounded-xl border border-white/10 bg-[#0B0B0F] px-3 py-2.5 text-[13px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
							/>
							{urlOk && jd && (
								<span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300 ring-1 ring-emerald-500/20">
									<svg width="10" height="10" viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
									Imported
								</span>
							)}
						</div>
					)}
				</div>
			</div>

			{/* ── Action / Progress ────────────────────────────────── */}
			{loading ? (
				<div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.04] p-5">
					<div className="flex items-center justify-between mb-3">
						<div className="flex items-center gap-2.5">
							<span className="relative flex h-7 w-7 items-center justify-center">
								<span className="absolute inset-0 rounded-full bg-violet-500/20 animate-ping" />
								<svg className="relative animate-spin text-violet-300" width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>
							</span>
							<p className="text-[14px] font-medium text-zinc-100">{STAGES[stageIdx]}</p>
						</div>
						<span className="text-[13px] font-semibold text-violet-300 tabular-nums">{progress}%</span>
					</div>
					{/* Progress bar */}
					<div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
						<div
							className="h-full rounded-full bg-gradient-to-r from-violet-500 via-violet-400 to-fuchsia-400"
							style={{ width: `${progress}%`, transition: 'width 360ms cubic-bezier(0.22, 1, 0.36, 1)' }}
						/>
						{/* shimmer sheen */}
						<div className="pointer-events-none absolute inset-y-0 left-0 w-full shimmer-bg rounded-full" />
					</div>
					{/* Stage ticks */}
					<div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
						{STAGES.map((s, i) => (
							<span key={s} className={'text-[11px] transition-colors ' + (i < stageIdx ? 'text-emerald-400' : i === stageIdx ? 'text-zinc-300' : 'text-zinc-600')}>
								{i < stageIdx ? '✓ ' : ''}{s.replace('…', '')}
							</span>
						))}
					</div>
				</div>
			) : (
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
					<button
						onClick={analyze}
						className="inline-flex items-center justify-center gap-2 h-11 px-5 text-[15px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all"
					>
						{result ? (
							<>
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
								Re-scan resume
							</>
						) : (
							<>
								Analyze resume
								<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7h8m0 0L7 3m4 4L7 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
							</>
						)}
					</button>
				</div>
			)}

			{error && (
				<div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3 text-[13px] text-rose-300">{error}</div>
			)}

			{/* ── Result ──────────────────────────────────────────── */}
			{result && <ResultView result={result} />}
		</div>
	);
}

function ResultView({ result }: { result: AnalysisResult }) {
	const c = scoreColor(result.score);
	const circ = 2 * Math.PI * 52;
	const [shown, setShown] = React.useState(0);
	React.useEffect(() => {
		let raf = 0; const start = performance.now();
		const tick = (now: number) => {
			const t = Math.min((now - start) / 900, 1);
			setShown(Math.round(result.score * (1 - Math.pow(1 - t, 3))));
			if (t < 1) raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [result.score]);

	return (
		<div id="analysis-result" className="grid gap-5 mt-2 animate-rf-fade-up">
			{/* Score header */}
			<div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-6">
				<div className="absolute -top-16 -right-16 h-48 w-48 rounded-full blur-3xl pointer-events-none" style={{ background: `${c}22` }} />
				<div className="relative flex flex-col sm:flex-row items-center gap-6">
					<div className="relative h-[128px] w-[128px] shrink-0">
						<svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
							<circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="9" />
							<circle cx="60" cy="60" r="52" fill="none" stroke={c} strokeWidth="9" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ - (shown / 100) * circ} style={{ transition: 'stroke-dashoffset 0.05s linear' }} />
						</svg>
						<div className="absolute inset-0 flex flex-col items-center justify-center">
							<span className="text-[34px] font-bold tracking-tight tabular-nums" style={{ color: c }}>{shown}</span>
							<span className="text-[10px] text-zinc-500 tracking-widest uppercase">ATS score</span>
						</div>
					</div>
					<div className="min-w-0 flex-1 text-center sm:text-left">
						<div className="flex items-center gap-2 justify-center sm:justify-start">
							<span className="text-lg font-semibold text-zinc-100 capitalize">{result.verdict} match</span>
							{result.meta.company && <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-300 ring-1 ring-violet-500/25">{result.meta.company} mode</span>}
						</div>
						<p className="mt-1 text-[13px] text-zinc-400">
							{result.meta.hasJobDescription ? `${result.keywords.coverage}% keyword coverage vs the job description.` : 'Add a job description for precise keyword matching.'}
						</p>
						<div className="mt-3 flex flex-wrap gap-3 justify-center sm:justify-start text-[12px] text-zinc-500">
							<span>{result.stats.wordCount} words</span><span>·</span>
							<span>{result.stats.bulletCount} bullets</span><span>·</span>
							<span>{result.stats.quantifiedBullets} quantified</span><span>·</span>
							<span className="text-zinc-600">Analyzed in {result.meta.engineMs}ms</span>
						</div>
					</div>
				</div>

				{/* Sub-scores */}
				<div className="relative mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
					{Object.entries(result.subScores).map(([k, s]) => (
						<div key={k} className="rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2.5">
							<div className="flex items-center justify-between">
								<p className="text-[11px] text-zinc-400">{s.label}</p>
								<p className="text-[12px] font-semibold text-zinc-200 tabular-nums">{s.value}</p>
							</div>
							<div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/6">
								<div className="h-full rounded-full" style={{ width: `${s.value}%`, background: scoreColor(s.value) }} />
							</div>
						</div>
					))}
				</div>
			</div>

			<div className="grid gap-5 lg:grid-cols-2">
				{/* Keywords */}
				<div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
					<p className="text-[14px] font-semibold text-zinc-100">Keywords</p>
					{result.meta.hasJobDescription ? (
						<div className="mt-4 grid gap-4">
							<div>
								<p className="text-[11px] font-medium text-emerald-400/80 uppercase tracking-wide">Matched ({result.keywords.matched.length})</p>
								<div className="mt-2 flex flex-wrap gap-1.5">
									{result.keywords.matched.slice(0, 18).map((k) => (
										<span key={k.term} className="rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200 ring-1 ring-emerald-500/20">{k.term}</span>
									))}
									{result.keywords.matched.length === 0 && <span className="text-[12px] text-zinc-500">No keyword overlap detected.</span>}
								</div>
							</div>
							<div>
								<p className="text-[11px] font-medium text-rose-400/80 uppercase tracking-wide">Missing ({result.keywords.missing.length})</p>
								<div className="mt-2 flex flex-wrap gap-1.5">
									{result.keywords.missing.slice(0, 18).map((k) => (
										<span key={k.term} className="rounded-md bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200 ring-1 ring-rose-500/20">{k.term}</span>
									))}
									{result.keywords.missing.length === 0 && <span className="text-[12px] text-emerald-300">Great — you cover all detected keywords.</span>}
								</div>
							</div>
						</div>
					) : (
						<p className="mt-3 text-[13px] text-zinc-500">Paste a job description above and re-run to see exactly which keywords you’re matching and missing.</p>
					)}
				</div>

				{/* Sections + format */}
				<div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
					<p className="text-[14px] font-semibold text-zinc-100">Structure & parsability</p>
					<div className="mt-4 grid grid-cols-2 gap-2">
						{([['contact','Contact'],['summary','Summary'],['experience','Experience'],['education','Education'],['skills','Skills']] as const).map(([key, label]) => {
							const ok = (result.sections as any)[key] as boolean;
							return (
								<div key={key} className="flex items-center gap-2 text-[12px]">
									<span className={'flex h-4 w-4 items-center justify-center rounded-full ' + (ok ? 'bg-emerald-500/20' : 'bg-rose-500/20')}>
										{ok ? <svg width="9" height="9" viewBox="0 0 24 24" fill="none"><path d="M20 6L9 17l-5-5" stroke="#34d399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg> : <svg width="9" height="9" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="#fb7185" strokeWidth="3" strokeLinecap="round"/></svg>}
									</span>
									<span className={ok ? 'text-zinc-300' : 'text-zinc-500'}>{label}</span>
								</div>
							);
						})}
					</div>
					{result.formatIssues.length > 0 && (
						<div className="mt-5 grid gap-2">
							{result.formatIssues.slice(0, 4).map((i) => (
								<div key={i.id} className="rounded-lg border border-white/8 bg-[#0B0B0F] px-3 py-2">
									<div className="flex items-center gap-2">
										<span className={'h-1.5 w-1.5 rounded-full ' + (i.severity === 'high' ? 'bg-rose-400' : i.severity === 'medium' ? 'bg-amber-400' : 'bg-zinc-500')} />
										<p className="text-[12px] font-medium text-zinc-200">{i.title}</p>
									</div>
									<p className="mt-1 text-[11px] text-zinc-500 leading-relaxed">{i.detail}</p>
								</div>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Recommendations */}
			<div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
				<p className="text-[14px] font-semibold text-zinc-100">Action plan</p>
				<div className="mt-4 grid gap-2.5">
					{result.recommendations.map((r, idx) => (
						<div key={idx} className="flex items-start gap-3 rounded-xl border border-white/8 bg-[#0B0B0F] px-4 py-3">
							<span className={'mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ' + (r.priority === 'high' ? 'bg-rose-500/15 text-rose-300' : r.priority === 'medium' ? 'bg-amber-500/15 text-amber-300' : 'bg-white/8 text-zinc-400')}>{r.priority}</span>
							<div>
								<p className="text-[13px] font-medium text-zinc-100">{r.title}</p>
								<p className="mt-0.5 text-[12px] text-zinc-400 leading-relaxed">{r.detail}</p>
							</div>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
