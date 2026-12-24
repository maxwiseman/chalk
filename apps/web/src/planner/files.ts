async function readPdf(bytes: ArrayBuffer) {
	const pdf = await import("pdfjs-dist");
	pdf.GlobalWorkerOptions.workerSrc = new URL(
		"pdfjs-dist/build/pdf.worker.min.mjs",
		import.meta.url,
	).toString();
	const task = pdf.getDocument({ data: bytes, useSystemFonts: true });
	try {
		const doc = await task.promise;
		if (doc.numPages > 100)
			throw new Error("Choose a syllabus with 100 pages or fewer.");
		const pages: string[] = [];
		for (let i = 1; i <= doc.numPages; i++) {
			const page = await doc.getPage(i);
			const content = await page.getTextContent();
			pages.push(
				content.items
					.map((item) =>
						"str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
					)
					.join(""),
			);
			page.cleanup();
		}
		return pages.join("\n");
	} finally {
		await task.destroy();
	}
}

async function readWord(bytes: ArrayBuffer) {
	const { unzipSync, strFromU8 } = await import("fflate");
	const path = "word/document.xml";
	const raw = unzipSync(new Uint8Array(bytes), {
		filter: (file) => file.name === path && file.originalSize <= 10_000_000,
	})[path];
	if (!raw)
		throw new Error(
			"This Word document could not be read. Try exporting it as a PDF.",
		);
	const doc = new DOMParser().parseFromString(
		strFromU8(raw),
		"application/xml",
	);
	return Array.from(doc.getElementsByTagNameNS("*", "p"), (p) =>
		Array.from(p.getElementsByTagNameNS("*", "t"), (t) => t.textContent).join(
			"",
		),
	).join("\n");
}

export async function extractText(file: File) {
	if (file.size > 10_000_000)
		throw new Error("Choose a file smaller than 10 MB.");
	const ext = file.name.split(".").pop()?.toLowerCase();
	let text: string;
	if (ext === "pdf") text = await readPdf(await file.arrayBuffer());
	else if (ext === "docx") text = await readWord(await file.arrayBuffer());
	else if (ext && ["txt", "md", "csv"].includes(ext)) text = await file.text();
	else
		throw new Error("Choose a PDF, Word (.docx), text, CSV or Markdown file.");
	const cleaned = text.replaceAll("\u0000", "").trim();
	if (!cleaned)
		throw new Error(
			"No readable text found. Paste the text or upload a searchable document.",
		);
	if (cleaned.length > 60000)
		throw new Error(
			"Choose a shorter file or paste the current unit (60,000 characters max).",
		);
	return cleaned;
}
