import * as React from 'react';

const field = 'w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 py-2.5 text-[14px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40';

export default function ContactForm({ to }: { to: string }) {
	const [name, setName] = React.useState('');
	const [email, setEmail] = React.useState('');
	const [subject, setSubject] = React.useState('');
	const [message, setMessage] = React.useState('');
	const [sent, setSent] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);

	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		if (!name.trim() || !email.trim() || !message.trim()) {
			setError('Please fill in your name, email, and message.');
			return;
		}
		const mailSubject = subject.trim() || `Contact from ${name}`;
		const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;
		const href = `mailto:${to}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(body)}`;
		window.location.href = href;
		setSent(true);
	};

	if (sent) {
		return (
			<div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-5 text-[14px] text-emerald-200">
				Thanks, {name || 'there'}! Your email draft is ready in your mail app. If it didn't open, email us directly at{' '}
				<a href={`mailto:${to}`} className="underline underline-offset-2">{to}</a>.
			</div>
		);
	}

	return (
		<form onSubmit={submit} className="grid gap-3">
			<div className="grid gap-3 sm:grid-cols-2">
				<input className={field} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
				<input className={field} type="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
			</div>
			<input className={field} placeholder="Subject (optional)" value={subject} onChange={(e) => setSubject(e.target.value)} />
			<textarea className={field + ' min-h-[140px] resize-y'} placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value)} />
			{error && <p className="text-[13px] text-rose-300">{error}</p>}
			<button type="submit" className="inline-flex items-center justify-center h-11 px-5 text-[15px] font-semibold rounded-lg bg-white text-zinc-900 hover:bg-zinc-100 shadow-[0_0_0_1px_rgba(255,255,255,0.1),inset_0_1px_0_rgba(255,255,255,0.5)] transition-all">
				Send message
			</button>
		</form>
	);
}
