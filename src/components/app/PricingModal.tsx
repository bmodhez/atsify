import * as React from 'react';
import { FREE_LIMIT } from '../../lib/usage';
import GoProButton from './GoProButton';

const FREE_FEATURES = [
	'Unlimited ATS scans',
	'Real-time ATS score + keyword match',
	'Missing keyword suggestions',
	`${FREE_LIMIT} AI optimizations + ${FREE_LIMIT} cover letters`,
];

const PRO_FEATURES = [
	'Unlimited AI resume optimizations',
	'Unlimited AI cover letters',
	'Line-by-line bullet rewrites',
	'Resume comparison + versioning',
	'Priority support',
];

const Check = ({ accent }: { accent?: boolean }) => (
	<svg width="16" height="16" viewBox="0 0 24 24" fill="none" className={(accent ? 'text-violet-400' : 'text-zinc-500') + ' shrink-0 mt-0.5'}>
		<path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth={accent ? 2.2 : 2} strokeLinecap="round" strokeLinejoin="round" />
	</svg>
);

export default function PricingModal({
	open,
	onClose,
	feature,
}: {
	open: boolean;
	onClose: () => void;
	feature?: 'optimize' | 'cover-letter';
}) {
	// Keep the node mounted briefly so the exit animation can play.
	const [mounted, setMounted] = React.useState(open);
	const [show, setShow] = React.useState(false);

	React.useEffect(() => {
		if (open) {
			setMounted(true);
			const t = requestAnimationFrame(() => setShow(true));
			return () => cancelAnimationFrame(t);
		} else {
			setShow(false);
			const t = setTimeout(() => setMounted(false), 260);
			return () => clearTimeout(t);
		}
	}, [open]);

	// Close on Escape + lock body scroll while open.
	React.useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
		document.addEventListener('keydown', onKey);
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
	}, [open, onClose]);

	if (!mounted) return null;

	const title = feature === 'cover-letter'
		? "You've used your free cover letters"
		: feature === 'optimize'
			? "You've used your free optimizations"
			: 'Upgrade to keep going';

	return (
		<div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
			{/* backdrop */}
			<div
				onClick={onClose}
				className={'absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ' + (show ? 'opacity-100' : 'opacity-0')}
			/>

			{/* panel */}
			<div
				role="dialog"
				aria-modal="true"
				className={
					'relative w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#0B0B0F] shadow-[0_24px_80px_-12px_rgba(0,0,0,0.8)] transition-all duration-300 ease-[cubic-bezier(0.21,0.74,0.27,1)] ' +
					(show ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-4 scale-95')
				}
			>
				{/* ambient glow */}
				<div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-violet-600/25 blur-3xl" />

				{/* close */}
				<button
					onClick={onClose}
					aria-label="Close"
					className="absolute right-3.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors"
				>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
				</button>

				<div className="relative p-6 sm:p-8">
					<div className="text-center max-w-md mx-auto">
						<span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-[11px] font-semibold text-violet-300 ring-1 ring-violet-500/25">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7.4-6.3-4.6L5.7 21.4 8 14 2 9.4h7.6z" /></svg>
							Pro
						</span>
						<h2 className="mt-3 text-xl sm:text-2xl font-bold tracking-tight text-zinc-50">{title}</h2>
						<p className="mt-2 text-[13px] text-zinc-400 leading-relaxed">
							Go Pro for unlimited AI resume optimizations and cover letters that get you interviews.
						</p>
					</div>

					<div className="mt-7 grid gap-4 sm:grid-cols-2">
						{/* Free */}
						<div className="rounded-xl border border-white/8 bg-white/[0.02] p-5">
							<div className="flex items-baseline justify-between">
								<p className="text-sm font-semibold text-zinc-300">Free</p>
								<p className="text-[11px] text-zinc-500">Current plan</p>
							</div>
							<div className="mt-3 flex items-baseline gap-1">
								<span className="text-3xl font-bold tracking-tight text-zinc-50">₹0</span>
								<span className="text-sm text-zinc-500">/month</span>
							</div>
							<ul className="mt-5 space-y-2.5">
								{FREE_FEATURES.map((f) => (
									<li key={f} className="flex items-start gap-2.5 text-[12.5px] text-zinc-300"><Check /><span>{f}</span></li>
								))}
							</ul>
						</div>

						{/* Pro */}
						<div className="relative rounded-xl p-px bg-gradient-to-b from-violet-500/50 via-violet-500/20 to-white/8">
							<div className="relative h-full rounded-[calc(0.75rem-1px)] bg-[#0B0B0F] p-5 overflow-hidden">
								<div className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-violet-500/15 blur-3xl" />
								<div className="relative">
									<div className="flex items-baseline justify-between">
										<div className="flex items-center gap-2">
											<p className="text-sm font-semibold text-zinc-100">Pro</p>
											<span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300 ring-1 ring-violet-500/25">Popular</span>
										</div>
										<p className="text-[11px] text-zinc-500">Cancel anytime</p>
									</div>
									<div className="mt-3 flex items-baseline gap-1">
										<span className="text-3xl font-bold tracking-tight text-zinc-50">₹199</span>
										<span className="text-sm text-zinc-500">/month</span>
									</div>
									<ul className="mt-5 space-y-2.5">
										{PRO_FEATURES.map((f) => (
											<li key={f} className="flex items-start gap-2.5 text-[12.5px] text-zinc-200"><Check accent /><span>{f}</span></li>
										))}
									</ul>
								</div>
							</div>
						</div>
					</div>

					<div className="mt-7 flex flex-col-reverse sm:flex-row items-center justify-center gap-3">
						<button onClick={onClose} className="text-[13px] font-medium text-zinc-400 hover:text-zinc-100 transition-colors px-4 h-11 whitespace-nowrap">
							Maybe later
						</button>
						<GoProButton
							label="Upgrade to Pro"
							className="inline-flex w-full items-center justify-center gap-2 h-11 px-6 text-[15px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all"
						/>
					</div>
				</div>
			</div>
		</div>
	);
}
