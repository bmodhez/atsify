import * as React from 'react';

type Props = {
	accept?: string;
	maxSizeMb?: number;
	onFileSelected?: (file: File) => void;
};

const formatBytes = (bytes: number) => {
	const units = ['B', 'KB', 'MB', 'GB'];
	let size = bytes;
	let u = 0;
	while (size >= 1024 && u < units.length - 1) {
		size /= 1024;
		u += 1;
	}
	return `${size.toFixed(size < 10 && u > 0 ? 1 : 0)} ${units[u]}`;
};

export default function ResumeDropzone({
	accept = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	maxSizeMb = 10,
	onFileSelected,
}: Props) {
	const inputId = React.useId();
	const [dragActive, setDragActive] = React.useState(false);
	const [file, setFile] = React.useState<File | null>(null);
	const [error, setError] = React.useState<string | null>(null);

	const maxBytes = React.useMemo(() => maxSizeMb * 1024 * 1024, [maxSizeMb]);

	const validateAndSet = (f: File | null) => {
		if (!f) return;
		setError(null);
		if (f.size > maxBytes) {
			setError(`File is too large (max ${maxSizeMb}MB).`);
			return;
		}
		setFile(f);
		onFileSelected?.(f);
	};

	return (
		<div>
			<label
				htmlFor={inputId}
				className={
					'group relative flex cursor-pointer flex-col items-center justify-center rounded-3xl border bg-white/5 p-8 text-center ring-1 transition ' +
					(dragActive
						? 'border-indigo-400/40 ring-indigo-400/30'
						: 'border-white/10 ring-white/10 hover:border-white/15 hover:bg-white/7')
				}
				onDragEnter={(e) => {
					e.preventDefault();
					setDragActive(true);
				}}
				onDragOver={(e) => {
					e.preventDefault();
					setDragActive(true);
				}}
				onDragLeave={(e) => {
					e.preventDefault();
					setDragActive(false);
				}}
				onDrop={(e) => {
					e.preventDefault();
					setDragActive(false);
					validateAndSet(e.dataTransfer.files?.[0] ?? null);
				}}
			>
				<input
					id={inputId}
					type="file"
					accept={accept}
					className="sr-only"
					onChange={(e) => validateAndSet(e.target.files?.[0] ?? null)}
				/>

				<div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
					<div className="h-2 w-2 rounded-full bg-indigo-400" />
				</div>
				<p className="mt-4 text-base font-semibold tracking-tight">Drop your resume</p>
				<p className="mt-1 text-sm text-zinc-300">PDF or DOCX. We’ll extract sections and run ATS checks.</p>

				<div className="mt-5 inline-flex items-center justify-center rounded-xl bg-white/5 px-3 py-2 text-xs text-zinc-300 ring-1 ring-white/10">
					Choose file
				</div>

				{file ? (
					<div className="mt-5 w-full rounded-2xl bg-zinc-950/50 p-4 text-left ring-1 ring-white/10">
						<p className="text-xs font-medium text-zinc-200">Selected</p>
						<p className="mt-2 text-sm text-zinc-50">{file.name}</p>
						<p className="mt-1 text-xs text-zinc-400">{formatBytes(file.size)}</p>
					</div>
				) : null}
			</label>

			{error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
		</div>
	);
}
