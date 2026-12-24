import {
	type Chat,
	type Course,
	defaults,
	emptyChat,
	gradeName,
	type Lesson,
	type Store,
} from "./data";

type Example = [string, string, string, string, string];
const fractions: Example[] = [
	[
		"One whole, different pieces",
		"Explain why halves and fourths can cover the same amount.",
		"Fold two equal paper strips in half. Fold one again. Shade one half and two fourths. Ask which is larger before lining up the ends.",
		"A student says three sixths is bigger than one half because three is bigger than one. How could you check?",
		"Both cover the same length when the strips are equal. The three pieces are smaller.",
	],
	[
		"Finding a common unit",
		"Rename two fractions using equal-sized pieces.",
		"Place a half strip beside a third. Ask why we cannot call these two pieces fifths. Partition each strip into sixths. Label 1/2 as 3/6 and 1/3 as 2/6.",
		"Rename 1/4 and 1/2 with the same denominator. Draw the pieces.",
		"1/4 and 2/4. The halves are split into two equal pieces each.",
	],
	[
		"Adding unlike fractions",
		"Add fractions with unlike denominators using a visual model.",
		"Join a 1/2 length and a 1/3 length. Mark sixths on the whole. Walk three sixths, then two more. Record 3/6 + 2/6 = 5/6.",
		"A trail has two legs of 1/2 and 1/4 mile. How far is the walk?",
		"3/4 mile. Rename the half as two quarters, then count three quarters.",
	],
	[
		"How much is left?",
		"Subtract unlike fractions and check the difference by adding back.",
		"Start with 3/4 of a paper strip shaded. Cross off 1/2 of the whole. Label the removed part in fourths and point to the remaining 1/4.",
		"How much longer is 5/6 meter than 1/3 meter?",
		"3/6 or 1/2 meter. Two sixths plus three sixths return to five sixths.",
	],
	[
		"A recipe for the whole class",
		"Solve a two-step fraction problem and defend the result.",
		"A cook combines 1/2 cup of oats and 1/3 cup of seeds. Is one cup enough? Show the ingredients as adjacent lengths in sixths and find the space remaining.",
		"Mix 1/4 cup of raisins with 1/2 cup of nuts. How much room remains in a one-cup bowl?",
		"1/4 cup. The ingredients fill 3/4, leaving one of the four equal parts.",
	],
];
const examples: [string, string, string, Example[]][] = [
	[
		"Ecosystems and food webs",
		"How can I help students see what happens when one species disappears?",
		"Start with a small meadow. Students can move the organisms themselves, then justify predictions by tracing two paths through the web.",
		[
			[
				"A meadow without rabbits",
				"Predict two effects of removing one species from a food web.",
				"Draw grass → rabbit → hawk. Add grass → mouse → hawk. Trace the energy in each arrow. Cover the rabbit. Ask what changes immediately and what might take longer.",
				"If mice also disappear, which organism loses both food sources? Explain using the arrows.",
				"Hawks lose both prey species. Grass is still present but no arrow carries its energy directly to the hawk.",
			],
		],
	],
	[
		"A week of fractions",
		"Plan a week on adding and subtracting fractions with different denominators.",
		"I’d keep the same paper strips all week. Students first see why equal pieces matter, then apply that idea to a recipe on Friday.",
		fractions,
	],
	[
		"Writing with sensory details",
		"Can we turn a plain sentence into a vivid short scene?",
		"Give students the same sentence twice. After hearing the second version, partners identify the words that helped them picture the scene.",
		[
			[
				"Show the storm",
				"Revise a sentence using two precise sensory details.",
				"Write “It was raining.” Then try “Cold drops stung my wrists. Water rattled against the tin roof.” Underline sensations and name the sense behind each one.",
				"Rewrite “The room was busy” using two senses without saying busy.",
				"For example, “Chairs scraped the floor. Warm air smelled of pencil shavings.” Accept two specific details that suggest activity.",
			],
		],
	],
	[
		"The water cycle",
		"I need a simple demonstration of condensation.",
		"A cold cup makes an invisible process visible. Ask students where the drops came from before introducing the word condensation.",
		[
			[
				"Where did the drops come from?",
				"Use evidence to explain condensation on the outside of a cup.",
				"Set out two sealed clear cups, one with ice water and one with room-temperature water. Dry both. Have students predict and record which surface becomes wet.",
				"Why does a cold window sometimes fog up inside?",
				"Water vapor in the room cools at the glass and becomes liquid droplets. The water was already in the air.",
			],
		],
	],
];

function lesson(
	[title, goal, model, question, answer]: Example,
	duration: number,
	topic: string,
): Lesson {
	const unit = Math.floor(duration / 9);
	return {
		title,
		objective: goal,
		materials: [
			"Notebook and pencil",
			/fraction/i.test(topic)
				? "Equal paper strips and markers"
				: /water cycle/i.test(topic)
					? "Two clear cups with lids, water, ice and towels"
					: "Board and index cards",
		],
		prior:
			"Ask students to sketch one thing they already know about " +
			topic +
			". Use their own words to name the key ideas. If they cannot get started, offer a choice between two examples.",
		approach:
			"Keep the first example visible. Students can point to evidence before they have to explain it in new vocabulary.",
		steps: [
			{
				title: "Predict",
				minutes: unit,
				detail:
					"Introduce the question without giving the answer. Allow a quiet minute to sketch a prediction, then compare with a partner.",
			},
			{ title: "Model together", minutes: 3 * unit, detail: model },
			{
				title: "Test the idea",
				minutes: duration - unit * 5,
				detail:
					"Pairs change one feature of the example. One partner predicts the effect, the other checks it against the model. Switch roles, then invite two different explanations. Ask “What evidence would change your mind?”",
			},
			{ title: "Check independently", minutes: unit, detail: question },
		],
		support:
			"Let students label a sketch and rehearse “I think ___ because ___” with a partner. For a challenge, ask for an example where their first explanation fails.",
		assessment:
			question +
			"\n\nLook for — " +
			answer +
			" If the explanation is incomplete, revisit the model and have the student point to the evidence before trying again.",
		standards: [],
	};
}

export function newCourse(
	id: string,
	name: string,
	grade: string,
	state: string,
): Course {
	return {
		id,
		name,
		grade,
		state,
		duration: 45,
		instructions: "",
		active: "",
		draft: { ...emptyChat({ state, grade, standards: [] }), id: id + "-first" },
		chats: [],
	};
}

export function initialStore(name: string, demo: boolean): Store {
	const course = newCourse("cls-main", "5th Grade", "5", "tn");
	if (demo)
		course.chats = examples.map(([title, prompt, reply, items], i) => {
			const id = "sample-" + i;
			const plans = items.map((item, j) => ({
				...lesson(item, 45, title.toLowerCase()),
				id: id + "-" + j,
				grade: "5",
				state: "tn",
				approved: false,
				sample: true,
			}));
			return {
				...emptyChat(),
				id,
				title,
				plans,
				sample: true,
				entries: [
					{ role: "user", text: prompt, id: id + "u" },
					{
						role: "assistant",
						text: reply,
						id: id + "a",
						plans: plans.map((p) => p.id),
					},
				],
			};
		});
	return {
		courses: [course],
		current: course.id,
		notes: {},
		profile: { ...defaults, name },
	};
}

export function preview(input: string, course: Course, chat: Chat, id: string) {
	const days = /\b(week|five days|5[ -]day)/i.test(input)
		? 5
		: Number(input.match(/\b([1-5])[ -](?:days?|lessons?)/i)?.[1] ?? 1);
	const duration = Math.max(
		10,
		Math.min(
			180,
			Number(input.match(/(\d+)[ -]?min/i)?.[1] ?? course.duration),
		),
	);
	const topic =
		input
			.replace(/^.*?\b(?:on|about|covering|teach(?:ing)?)\s+/i, "")
			.replace(/[.?!]+$/, "")
			.trim()
			.slice(0, 90) ||
		chat.standards[0]?.domain ||
		"the topic";
	const match = examples.find((_, i) =>
		[
			/ecosystem|food web/i,
			/fraction/i,
			/sensory/i,
			/water cycle|condensation/i,
		][i]?.test(input),
	);
	const stages = ["Explore", "Represent", "Practice", "Apply", "Reflect"];
	const plans = Array.from({ length: days }, (_, i) => {
		const example = match?.[3][days === 1 && /add/i.test(input) ? 2 : i];
		const template: Example = [
			(days > 1 ? stages[i] + " · " : "") + topic,
			chat.standards[i % chat.standards.length]?.text ??
				"Explain " + topic + " using an example and one piece of evidence.",
			[
				"Draw two contrasting examples of " +
					topic +
					". Ask which features matter and record students’ first ideas.",
				"Create a labeled diagram from yesterday’s example. Invite a partner to describe it without seeing the original.",
				"Work through a new example. Remove one label and have pairs justify what belongs in the gap.",
				"Present an unfamiliar case. Ask pairs to apply the model and mark one place where it breaks down.",
				"Return to the original predictions. Invite each student to rewrite one claim using new evidence.",
			][i] ?? "",
			"What is one idea about " + topic + " you can support with evidence?",
			"A precise claim connected to an example from today’s task.",
		];
		const content = lesson(example ?? template, duration, topic);
		return {
			...content,
			grade: chat.grade,
			state: chat.state,
			id: id + "-" + i,
			preview: true,
			approved: false,
			standards: chat.standards
				.filter((s) => s.code !== "Uncoded")
				.map((s) => s.code),
		};
	});
	return {
		id,
		role: "assistant" as const,
		text:
			"Here’s " +
			(days === 1 ? "an editable starter" : "a " + days + "-lesson sequence") +
			" for " +
			gradeName(chat.grade).toLowerCase() +
			". " +
			(days > 1
				? "Open each day to adjust the sequence."
				: "Open the draft to adapt the examples and timing."),
		plans,
	};
}
