import type { StudentLesson } from "@lesson-planner/db/materials";
import { strToU8, zipSync } from "fflate";

type Sheet = NonNullable<StudentLesson["worksheet"]>;
// Keep the saved wording and mathematical expressions intact. Some writers
// include the question number already, even when the form numbers each row.
export function numberedPrompt(prompt: string, index: number) {
	const prefix = /^(?:Q(?:uestion)?\s*)?([1-9]\d?)[.):]\s+/i.exec(prompt);
	return Number(prefix?.[1]) === index + 1 ? prompt : index + 1 + ". " + prompt;
}
function paragraphs(sheet: Sheet) {
	return [
		sheet.title,
		"Name ____________________________________     Date ______________",
		sheet.directions,
		...sheet.questions.map(({ prompt }, i) => numberedPrompt(prompt, i)),
	];
}
export function printSheet(sheet: Sheet) {
	const win = window.open("", "_blank");
	if (!win) throw Error("Allow pop-ups to print this worksheet.");
	win.opener = null;
	const doc = win.document;
	doc.title = sheet.title;
	const style = doc.createElement("style");
	style.textContent =
		"@page{margin:0.7in}body{font:12pt/1.5 system-ui;color:#111;max-width:8in;margin:auto}h1{font: bold 22pt Georgia}p{white-space:pre-wrap;overflow-wrap:anywhere}p:nth-of-type(n+3){break-inside:avoid;padding-bottom:4rem;border-bottom:1px solid #ddd}";
	doc.head.append(style);
	paragraphs(sheet).forEach((line, i) => {
		const node = doc.createElement(i ? "p" : "h1");
		node.textContent = line;
		doc.body.append(node);
	});
	win.focus();
	win.print();
}
function xml(line: string) {
	return line
		.replace(/\p{Cc}/gu, " ")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}
export function documentBytes(sheet: Sheet) {
	const content = paragraphs(sheet)
		.map(
			(line, i) =>
				`<w:p><w:pPr><w:keepLines/><w:spacing w:after="${i > 2 ? 1400 : 320}"/></w:pPr><w:r><w:rPr>${i ? "" : "<w:b/>"}<w:sz w:val="${i ? 24 : 40}"/></w:rPr><w:t xml:space="preserve">${xml(line)}</w:t></w:r></w:p>`,
		)
		.join("");
	return zipSync({
		"[Content_Types].xml": strToU8(
			'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
		),
		"_rels/.rels": strToU8(
			'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
		),
		"word/document.xml": strToU8(
			`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${content}</w:body></w:document>`,
		),
	});
}
export function download(sheet: Sheet) {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(
		new Blob([new Uint8Array(documentBytes(sheet))], {
			type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
		}),
	);
	a.download =
		sheet.title
			.replace(/[^\p{L}\p{N} -]/gu, "")
			.trim()
			.slice(0, 90) + ".docx";
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
