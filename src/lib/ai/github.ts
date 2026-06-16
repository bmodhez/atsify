// ── GitHub enrichment ─────────────────────────────────────────────────────
// Ported from the Python "hiring-agent" project. Given resume text, finds a
// GitHub username, fetches the profile + repositories, classifies each repo
// as open_source (multiple contributors) vs self_project (single), asks the
// LLM to pick the most impressive ones, and renders a "=== GITHUB DATA ==="
// text block that evaluateResume() folds into its prompt.
//
// Best-effort: every network call is guarded. Without a GITHUB_TOKEN the
// public API allows ~60 req/hour, so contributor lookups are capped and we
// stop immediately on a 403 (rate limit) instead of throwing.

import { aiGenerate } from "./llm";

const GH_API = "https://api.github.com";
const MAX_REPOS = 30; // how many repos to pull
const MAX_CONTRIBUTOR_LOOKUPS = 12; // cap secondary calls to protect rate limit

export interface GithubProject {
	name: string;
	description: string | null;
	github_url: string | null;
	live_url: string | null;
	technologies: string[];
	project_type: "open_source" | "self_project";
	contributor_count: number;
	author_commit_count: number;
	total_commit_count: number;
	stars: number;
	forks: number;
	language: string | null;
}

export interface GithubEnrichment {
	username: string;
	profile: Record<string, unknown>;
	projects: GithubProject[];
	githubText: string;
}

function ghToken(): string | undefined {
	return (
		(import.meta as any).env?.GITHUB_TOKEN || process.env.GITHUB_TOKEN
	);
}

function ghHeaders(): Record<string, string> {
	const headers: Record<string, string> = {
		Accept: "application/vnd.github+json",
		"User-Agent": "resumefit-ai",
	};
	const token = ghToken();
	if (token) headers.Authorization = `token ${token}`;
	return headers;
}

// Returns { status, data, rateLimited }. Never throws.
async function ghFetch(
	url: string,
): Promise<{ status: number; data: any; rateLimited: boolean }> {
	try {
		const res = await fetch(url, { headers: ghHeaders() });
		const remaining = res.headers.get("x-ratelimit-remaining");
		const rateLimited = res.status === 403 && remaining === "0";
		const data = res.status === 200 ? await res.json() : null;
		return { status: res.status, data, rateLimited };
	} catch {
		return { status: 0, data: null, rateLimited: false };
	}
}

export function extractGithubUsername(text: string): string | null {
	if (!text) return null;
	// Prefer an explicit github.com/<user> URL.
	const url = text.match(/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))/i);
	if (url) {
		const candidate = url[1];
		// Skip non-user paths.
		const reserved = new Set(["orgs", "sponsors", "topics", "marketplace", "features"]);
		if (!reserved.has(candidate.toLowerCase())) return candidate;
	}
	return null;
}

async function fetchProfile(username: string): Promise<Record<string, unknown> | null> {
	const { status, data } = await ghFetch(`${GH_API}/users/${username}`);
	if (status !== 200 || !data) return null;
	return {
		username,
		name: data.name ?? null,
		bio: data.bio ?? null,
		public_repos: data.public_repos ?? null,
		followers: data.followers ?? null,
		following: data.following ?? null,
		created_at: data.created_at ?? null,
		updated_at: data.updated_at ?? null,
	};
}

async function fetchContributorStats(
	owner: string,
	repo: string,
): Promise<{ contributorCount: number; authorCommits: number; totalCommits: number }> {
	const { status, data } = await ghFetch(
		`${GH_API}/repos/${owner}/${repo}/contributors?per_page=100`,
	);
	if (status !== 200 || !Array.isArray(data)) {
		return { contributorCount: 1, authorCommits: 0, totalCommits: 0 };
	}
	let authorCommits = 0;
	let totalCommits = 0;
	for (const c of data) {
		const contributions = Number(c?.contributions ?? 0);
		totalCommits += contributions;
		if (String(c?.login ?? "").toLowerCase() === owner.toLowerCase()) {
			authorCommits = contributions;
		}
	}
	return { contributorCount: data.length, authorCommits, totalCommits };
}

async function fetchRepos(username: string): Promise<GithubProject[]> {
	const { status, data } = await ghFetch(
		`${GH_API}/users/${username}/repos?sort=updated&per_page=${MAX_REPOS}&type=all`,
	);
	if (status !== 200 || !Array.isArray(data)) return [];

	// Sort by stars first so contributor lookups target the best repos.
	const repos = data
		.filter((r: any) => !(r.fork && (r.forks_count ?? 0) < 5))
		.sort((a: any, b: any) => (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0));

	const projects: GithubProject[] = [];
	let lookups = 0;

	for (const r of repos) {
		let contributorCount = 1;
		let authorCommits = 0;
		let totalCommits = 0;

		if (lookups < MAX_CONTRIBUTOR_LOOKUPS) {
			const stats = await fetchContributorStats(username, r.name);
			contributorCount = stats.contributorCount;
			authorCommits = stats.authorCommits;
			totalCommits = stats.totalCommits;
			lookups++;
		}

		projects.push({
			name: r.name,
			description: r.description ?? null,
			github_url: r.html_url ?? null,
			live_url: r.homepage || null,
			technologies: r.language ? [r.language] : [],
			project_type: contributorCount > 1 ? "open_source" : "self_project",
			contributor_count: contributorCount,
			author_commit_count: authorCommits,
			total_commit_count: totalCommits,
			stars: r.stargazers_count ?? 0,
			forks: r.forks_count ?? 0,
			language: r.language ?? null,
		});
	}

	return projects;
}

// Ask the LLM to select the most impressive projects (mirrors the Python
// github_project_selection prompt). Falls back to the top-by-stars list.
async function selectTopProjects(projects: GithubProject[]): Promise<GithubProject[]> {
	const eligible = projects.filter((p) => p.author_commit_count >= 4);
	const pool = eligible.length ? eligible : projects;
	if (pool.length <= 7) return pool.slice(0, 7);

	const prompt = `You are a technical recruiter selecting the most impressive GitHub projects for evaluating a candidate.
Prefer projects with higher author_commit_count and contributions to popular projects (more stars / multiple contributors).
Avoid trivial tutorial repos. Select up to 7 UNIQUE projects.

Repositories (JSON):
${JSON.stringify(
	pool.map((p) => ({
		name: p.name,
		description: p.description,
		stars: p.stars,
		language: p.language,
		project_type: p.project_type,
		author_commit_count: p.author_commit_count,
		contributor_count: p.contributor_count,
	})),
	null,
	2,
)}

Respond with ONLY a JSON array of the selected project names, e.g. ["name1","name2"].`;

	const out = await aiGenerate(prompt, { temperature: 0.1 });
	if (out) {
		try {
			let t = out.trim();
			if (t.startsWith("```json")) t = t.slice(7);
			else if (t.startsWith("```")) t = t.slice(3);
			if (t.endsWith("```")) t = t.slice(0, -3);
			const a = t.indexOf("[");
			const b = t.lastIndexOf("]");
			if (a !== -1 && b !== -1) t = t.slice(a, b + 1);
			const names: string[] = JSON.parse(t);
			const byName = new Map(pool.map((p) => [p.name, p]));
			const picked: GithubProject[] = [];
			for (const n of names) {
				const p = byName.get(n);
				if (p && !picked.includes(p)) picked.push(p);
			}
			if (picked.length) return picked.slice(0, 7);
		} catch {
			// fall through
		}
	}
	return pool.slice(0, 7);
}

function buildGithubText(
	profile: Record<string, unknown>,
	projects: GithubProject[],
): string {
	let t = "\n\n=== GITHUB DATA ===\n";
	t += "GitHub Profile:\n";
	t += `- Username: ${profile.username ?? "N/A"}\n`;
	t += `- Name: ${profile.name ?? "N/A"}\n`;
	t += `- Bio: ${profile.bio ?? "N/A"}\n`;
	t += `- Public Repositories: ${profile.public_repos ?? "N/A"}\n`;
	t += `- Followers: ${profile.followers ?? "N/A"}\n`;
	t += `- Following: ${profile.following ?? "N/A"}\n`;
	t += `- Account Created: ${profile.created_at ?? "N/A"}\n`;

	t += `\nGitHub Projects (${projects.length} total):\n`;
	projects.slice(0, 10).forEach((p, i) => {
		t += `${i + 1}. ${p.name ?? "N/A"}\n`;
		t += `   Description: ${p.description ?? "N/A"}\n`;
		t += `   URL: ${p.github_url ?? "N/A"}\n`;
		t += `   Type: ${p.project_type}\n`;
		t += `   Stars: ${p.stars}  Forks: ${p.forks}  Language: ${p.language ?? "N/A"}\n`;
		t += `   Author commits: ${p.author_commit_count}  Contributors: ${p.contributor_count}\n\n`;
	});
	return t;
}

// Main entry point: returns enrichment or null if no usable GitHub data.
export async function enrichWithGithub(
	resumeText: string,
): Promise<GithubEnrichment | null> {
	const username = extractGithubUsername(resumeText);
	if (!username) return null;

	const profile = await fetchProfile(username);
	if (!profile) return null;

	const allProjects = await fetchRepos(username);
	const projects = await selectTopProjects(allProjects);
	const githubText = buildGithubText(profile, projects);

	return { username, profile, projects, githubText };
}
