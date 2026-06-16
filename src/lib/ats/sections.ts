import type { SectionReport } from './types';
import { normalize, toLines } from './text';

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}/;
const URL_RE = /(https?:\/\/[^\s)]+|(?:www\.|linkedin\.com|github\.com|gitlab\.com)[^\s)]*)/gi;

// Heading keywords per section
const HEADINGS: Record<keyof Omit<SectionReport, 'email' | 'phone' | 'links'>, RegExp> = {
	contact: /\b(contact|email|phone|mobile)\b/i,
	summary: /\b(summary|objective|profile|about\s*me|professional\s*summary)\b/i,
	experience: /\b(experience|employment|work\s*history|professional\s*experience|career)\b/i,
	education: /\b(education|academic|qualification|degree|university|college|b\.?tech|m\.?tech|bachelor|master)\b/i,
	skills: /\b(skills|technical\s*skills|technologies|competenc|expertise|tech\s*stack)\b/i,
};

export function detectSections(resumeText: string): SectionReport {
	const text = normalize(resumeText);
	const lines = toLines(text);

	const emailMatch = text.match(EMAIL_RE);
	const phoneMatch = text.match(PHONE_RE);
	const links = [...text.matchAll(URL_RE)].map((m) => m[0]).slice(0, 6);

	const report: SectionReport = {
		contact: false,
		summary: false,
		experience: false,
		education: false,
		skills: false,
		email: emailMatch ? emailMatch[0] : null,
		phone: phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 8 ? phoneMatch[0].trim() : null,
		links,
	};

	// Contact present if we have an email or a phone or a profile link
	report.contact = Boolean(report.email || report.phone || links.length > 0);

	// A line is treated as a heading if it's short and matches a section regex
	for (const line of lines) {
		const isHeadingLike = line.length <= 40;
		for (const key of ['summary', 'experience', 'education', 'skills'] as const) {
			if (report[key]) continue;
			if (HEADINGS[key].test(line) && (isHeadingLike || HEADINGS[key].test(line))) {
				report[key] = true;
			}
		}
	}

	return report;
}
