import * as React from 'react';

type Props = {
	onChange?: (value: string) => void;
};

const supported = ['LinkedIn Jobs', 'Naukri', 'Indeed', 'Wellfound', 'Company career pages'];

export default function JobDescriptionInput({ onChange }: Props) {
	const [mode, setMode] = React.useState<'paste' | 'url'>('paste');
	const [text, setText] = React.useState('');
	const [url, setUrl] = React.useState('');

	return (
		<div className="rounded-2xl border border-white/10 bg-white/5 p-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<p className="text-sm font-semibold tracking-tight" id="job">
						Job description
					</p>
					<p className="mt-1 text-sm text-zinc-400">Paste it, or import from a job URL.</p>
				</div>
				<div className="inline-flex rounded-xl bg-white/6 p-1 ring-1 ring-white/10">
					<button
						type="button"
						className={
							'h-9 rounded-lg px-3 text-sm transition ' +
							(mode === 'paste'
								? 'bg-white/10 text-white'
								: 'text-zinc-300 hover:text-white')
						}
						onClick={() => setMode('paste')}
					>
						Paste
					</button>
					<button
						type="button"
						className={
							'h-9 rounded-lg px-3 text-sm transition ' +
							(mode === 'url'
								? 'bg-white/10 text-white'
								: 'text-zinc-300 hover:text-white')
						}
						onClick={() => setMode('url')}
					>
						Import URL
					</button>
				</div>
			</div>

			{mode === 'paste' ? (
				<div className="mt-4">
					<textarea
						className="min-h-40 w-full resize-y rounded-xl border border-white/10 bg-zinc-950/40 px-3 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-2 focus-visible:ring-indigo-500/50"
						placeholder="Paste the job description here…"
						value={text}
						onChange={(e) => {
							setText(e.target.value);
							onChange?.(e.target.value);
						}}
					/>
				</div>
			) : (
				<div className="mt-4 grid gap-3">
					<input
						className="h-11 w-full rounded-xl border border-white/10 bg-zinc-950/40 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-2 focus-visible:ring-indigo-500/50"
						placeholder="https://…"
						value={url}
						onChange={(e) => setUrl(e.target.value)}
					/>
					<div className="text-xs text-zinc-400">Supported: {supported.join(' • ')}</div>
					<div className="rounded-xl border border-white/10 bg-white/4 p-3 text-xs text-zinc-400">
						URL import will be wired to the Django API (title/company/requirements extraction).
					</div>
				</div>
			)}
		</div>
	);
}
