// Check only a single missing integer in an explicit fraction equality.
// Skip free responses, negative or mixed numbers and multi-part expressions.
function invalidFractionKey(text: string, answer?: string) {
	if (!answer || !/^\d{1,7}\.?$/.test(answer.trim())) return false;
	const match =
		/(?:^|[:?]\s*)(\d{1,7}|_+)\s*\/\s*(\d{1,7}|_+)\s*=\s*(\d{1,7}|_+)\s*\/\s*(\d{1,7}|_+)[.?!]?$/.exec(
			text,
		);
	if (!match || match.slice(1).filter((s) => s.startsWith("_")).length !== 1)
		return false;
	const [a, b, c, d] = match
		.slice(1)
		.map((s) => Number(s.startsWith("_") ? answer : s)) as [
		number,
		number,
		number,
		number,
	];
	return !b || !d || a * d !== b * c;
}

// The printed sheet has plain-text prompts. Catch defects a successful
// tool call or a passing model review can still leave in the student copy.
export function worksheetWarnings(sheet: {
	questions: { prompt: string; answer?: string }[];
}) {
	const warnings: string[] = [];
	const seen = new Map<string, number>();
	for (const [index, { prompt, answer }] of sheet.questions.entries()) {
		const n = index + 1;
		const text = prompt
			.replace(/^(?:Q(?:uestion)?\s*)?[1-9]\d?[.):]\s+/i, "")
			.replace(/\s+/g, " ")
			.trim();
		if (invalidFractionKey(text, answer))
			warnings.push(
				"Question " +
					n +
					" has an answer that does not make the two fractions equal. Check the missing number.",
			);
		if (
			/\b(?:number line|diagram|figure|picture|chart|graph)\b[^.!?\n]{0,60}\b(?:shown|pictured|provided|printed) below\b/i.test(
				text,
			)
		)
			warnings.push(
				"Question " +
					n +
					" refers to a visual below it. Give students instructions to draw it on the text-only sheet.",
			);
		const prior = seen.get(text);
		if (prior)
			warnings.push(
				"Question " +
					n +
					" repeats question " +
					prior +
					". Check the answer key for both.",
			);
		else seen.set(text, n);
		if (
			/\[(?:(?:insert|add|place|paste) (?:a |an |the )?(?:diagram|image|chart|figure|graph|picture)|(?:diagram|image|chart|figure|graph|picture) (?:of|here)|(?:bar|strip|circle|rectangle) (?:cut|split|divided))\b[^\]\n]{0,180}\]/i.test(
				prompt,
			)
		)
			warnings.push(
				"Question " +
					n +
					" describes an image in brackets. Check that students can draw it from the instructions.",
			);
	}
	return warnings;
}
