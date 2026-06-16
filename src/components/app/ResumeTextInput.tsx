import * as React from 'react';

interface Props {
	value: string;
	onChange: (v: string) => void;
	minH?: string;
}

/**
 * Resume input that supports three sources:
 *  1. Auto-prefill from the last analyzer scan (sessionStorage)
 *  2. Upload a PDF/DOCX (extracted via /api/extract)
 *  3. Manual paste
 */
export default function ResumeTextInput({ value, onChange, minH = 'min-h-[180px]' }: Props) {
	const [uploading, setUploading] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);
	const [fromScan, setFromScan] = React.useState(false);
	const [fileName, setFileName] = React.useState<string | null>(null);
	const inputRef = React.useRef<HTMLInputElement>(null);

	// Prefill from the last analyzer scan if the field is empty
	React.useEffect(() => {
		if (value) return;
		try {
			const last = sessionStorage.getItem('atsify:lastResume');
			if (last && last.trim().length > 40) {
				onChange(last);
				setFromScan(true);
			}
		} catch {}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const upload = async (file: File | null) => {
		if (!file) return;
		if (file.size > 10 * 1024 * 1024) { setError('File too large (max 10MB).'); return; }
		setUploading(true); setError(null);
		try {
			const form = new FormData();
			form.append('resume', file);
			const res = await fetch('/api/extract', { method: 'POST', body: form });
			const data = await res.json();
			if (!res.ok || data.error) throw new Error(data.error || 'Could not read file.');
			onChange(data.text);
			setFileName(file.name);
			setFromScan(false);
		} catch (e: any) {
			setError(e.message ?? 'Upload failed.');
		} finally {
			setUploading(false);
		}
	};

	const field = `w-full ${minH} resize-y rounded-xl border border-white/10 bg-[#0B0B0F] px-3 py-2.5 text-[13px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40`;

	return (
		<div className="grid gap-2">
			<div className="flex items-center justify-between gap-2">
				<label className="text-[13px] font-medium text-zinc-300">Your resume</label>
				<div className="flex items-center gap-2">
					{fromScan && <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 ring-1 ring-emerald-500/20">From last scan</span>}
					{fileName && <span className="text-[11px] text-zinc-500 max-w-[120px] truncate">{fileName}</span>}
					<input ref={inputRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(e) => upload(e.target.files?.[0] ?? null)} />
					<button
						type="button"
						onClick={() => inputRef.current?.click()}
						disabled={uploading}
						className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[12px] font-medium text-zinc-300 hover:bg-white/[0.06] hover:text-zinc-100 disabled:opacity-60 transition-all"
					>
						{uploading ? (
							<svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>
						) : (
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>
						)}
						Upload PDF/DOCX
					</button>
					{value && (
						<button
							type="button"
							aria-label="Clear resume"
							title="Clear"
							onClick={() => { onChange(''); setFileName(null); setFromScan(false); setError(null); if (inputRef.current) inputRef.current.value = ''; }}
							className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-rose-300 hover:border-rose-500/30 hover:bg-rose-500/10 transition-all"
						>
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/></svg>
						</button>
					)}
				</div>
			</div>
			<textarea
				value={value}
				onChange={(e) => { onChange(e.target.value); setFromScan(false); }}
				placeholder="Paste your resume text, or upload a file above…"
				className={field}
			/>
			{error && <p className="text-[12px] text-rose-300">{error}</p>}
		</div>
	);
}
