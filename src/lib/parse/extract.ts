// ── Resume file → plain text extraction ───────────────────────────
// Supports PDF (via unpdf) and DOCX (via mammoth). Plain text passes through.

export interface ExtractResult {
	text: string;
	kind: 'pdf' | 'docx' | 'text';
	pages?: number;
}

export async function extractText(file: {
	buffer: ArrayBuffer;
	name: string;
	type: string;
}): Promise<ExtractResult> {
	const name = file.name.toLowerCase();
	const isPdf = file.type === 'application/pdf' || name.endsWith('.pdf');
	const isDocx =
		file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
		name.endsWith('.docx');

	if (isPdf) {
		const text = await extractPdf(file.buffer);
		return { text, kind: 'pdf' };
	}
	if (isDocx) {
		const text = await extractDocx(file.buffer);
		return { text, kind: 'docx' };
	}
	// Fallback: treat as UTF-8 text
	const text = new TextDecoder('utf-8').decode(file.buffer);
	return { text, kind: 'text' };
}

async function extractPdf(buffer: ArrayBuffer): Promise<string> {
	const { extractText: unpdfExtract, getDocumentProxy } = await import('unpdf');
	const data = new Uint8Array(buffer);
	const pdf = await getDocumentProxy(data);
	const { text } = await unpdfExtract(pdf, { mergePages: true });
	return Array.isArray(text) ? text.join('\n') : text;
}

async function extractDocx(buffer: ArrayBuffer): Promise<string> {
	const mammoth = await import('mammoth');
	const result = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
	return result.value;
}
