// Only constrain an unambiguous single-period request. A weekly plan can
// mention "a lesson" as an example, or say "one lesson per day".
export function singlePeriod(message: string) {
	if (
		/\b(?:weeks?|weekly|lessons|days|multiple|series|sequence of lessons|per day|each day|every day|daily|days? [1-5])\b/i.test(
			message,
		)
	)
		return;
	const match = message.match(
		/\b(?:one|1|single|a)\s+(?:(?:short|quick|single|full|brief)\s+)?(?:(\d{1,3})[\s-]*(?:min(?:ute)?s?)\s+)?lesson\b/i,
	);
	if (!match) return;
	const count = message.match(/\b(\d{1,2})[\s-]+steps?\b/i);
	// Pass only the requested numbers into the workflow, never the user's text.
	return { minutes: Number(match[1]) || 0, steps: Number(count?.[1]) || 0 };
}
