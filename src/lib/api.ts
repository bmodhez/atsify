export const API_BASE_URL = import.meta.env.PUBLIC_API_BASE_URL ?? '';

export async function apiFetch(path: string, init?: RequestInit) {
	const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
	const res = await fetch(url, {
		...init,
		headers: {
			'Content-Type': 'application/json',
			...(init?.headers ?? {}),
		},
	});
	if (!res.ok) {
		const text = await res.text().catch(() => '');
		throw new Error(`API request failed (${res.status}): ${text || res.statusText}`);
	}
	return res;
}
