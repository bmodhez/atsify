import type { APIRoute } from 'astro';

// Prerender to a static /sitemap.xml at build time.
export const prerender = true;

// Public, indexable routes only — auth, dashboard, API and error
// pages are intentionally excluded.
const routes: { path: string; priority: string; changefreq: string }[] = [
	{ path: '/', priority: '1.0', changefreq: 'weekly' },
	{ path: '/ats-checker', priority: '0.9', changefreq: 'weekly' },
	{ path: '/ats-score-checker', priority: '0.9', changefreq: 'weekly' },
	{ path: '/resume-checker', priority: '0.9', changefreq: 'weekly' },
	{ path: '/resume-optimizer', priority: '0.8', changefreq: 'weekly' },
	{ path: '/resume-builder', priority: '0.8', changefreq: 'weekly' },
	{ path: '/cover-letter-generator', priority: '0.8', changefreq: 'weekly' },
	{ path: '/about', priority: '0.5', changefreq: 'monthly' },
	{ path: '/contact', priority: '0.5', changefreq: 'monthly' },
	{ path: '/privacy-policy', priority: '0.3', changefreq: 'yearly' },
	{ path: '/terms', priority: '0.3', changefreq: 'yearly' },
];

export const GET: APIRoute = ({ site }) => {
	const base = (
		import.meta.env.PUBLIC_SITE_URL ||
		site?.toString() ||
		'http://localhost:4321'
	).replace(/\/$/, '');

	const lastmod = new Date().toISOString().split('T')[0];

	const urls = routes
		.map(({ path, priority, changefreq }) => {
			const loc = `${base}${path}`;
			return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
		})
		.join('\n');

	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

	return new Response(xml, {
		headers: {
			'Content-Type': 'application/xml; charset=utf-8',
			'Cache-Control': 'public, max-age=3600',
		},
	});
};
