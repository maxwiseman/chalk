import {
	type Draft,
	forStudents,
	type TeacherLesson,
} from "@lesson-planner/db/materials";
import type { Plan } from "./data";

// The public walkthrough is completely local. No roster, app credentials or real class content.
export const examplePlan: Plan = {
	id: "example-freefall",
	title: "Which ball lands first?",
	grade: "5",
	state: "tn",
	approved: false,
	sample: true,
	standards: [],
	objective:
		"Use evidence from a simulated drop to explain how mass affects the fall of two balls when there is no air resistance.",
	prior:
		"Hold up a sheet of paper and a book. Ask what would make this a fair test of mass alone. If students focus only on weight, crumple the paper and ask what changed.",
	approach:
		"Students can test a common prediction by watching two objects at once. The simulation removes air resistance and slows the fall so they can compare positions throughout the drop.",
	materials: [
		"Stage presentation and projector",
		"Free fall worksheet and pencils",
		"A sheet of paper and a book",
	],
	steps: [
		{
			title: "Predict the landing order",
			minutes: 5,
			detail:
				"Show “Which ball lands first?” Invite each student to record a prediction on question 1 before comparing with a partner. Ask what would count as evidence against their prediction.",
		},
		{
			title: "Drop both balls",
			minutes: 10,
			detail:
				"Open “One drop, two masses.” Identify the 1 kg and 5 kg balls. Ask what stays the same. Choose Drop both, then Reset and replay. Students use question 2 to compare positions halfway down and at landing. If the projector is unavailable, sketch two trails with paired dots at equal heights for each time step.",
		},
		{
			title: "Explain the pattern",
			minutes: 10,
			detail:
				"Ask partners to connect the equal positions to their original predictions. In this model gravity changes each ball’s speed by the same amount every second. Ask why the book and a flat sheet of paper can behave differently. Use question 3 to name the role of air.",
		},
		{
			title: "Transfer to the Moon",
			minutes: 5,
			detail:
				"Show “Explain the result.” Have students answer question 4 independently and underline their evidence.",
		},
	],
	support:
		"Offer the frame “I predicted ___, but I observed ___ at the same time.” For a challenge, ask why changing the drop height for one ball would make this a different test.",
	assessment:
		"If both balls were dropped together from the same height on the Moon, what would happen? They would land together, later than on Earth. If students say the heavier ball wins, replay the drop and compare positions halfway down.",
};
export function exampleResources(plan: Plan): TeacherLesson | undefined {
	if (plan.id !== examplePlan.id || !plan.sample) return;
	const room = {
		id: "sample",
		name: "Physical science",
		grade: "5",
		members: [],
		code: "",
	};
	const draft: Draft = {
		recap:
			"We tested two balls of different masses without air resistance. We kept the size, starting height and release time the same.",
		stage: {
			features: ["3D", "physics", "controls"],
			slides: [
				{
					key: "predict",
					title: "Which ball lands first?",
					body: "Same size. Same height. No air resistance. Predict the landing order of a 1 kg and a 5 kg ball.",
				},
				{
					key: "test",
					title: "One drop, two masses",
					body: "Choose Drop both to compare the orange 1 kg and blue 5 kg balls in slow motion. Choose Reset to repeat.",
				},
				{
					key: "explain",
					title: "Explain the result",
					body: "Gravity is weaker on the Moon. Would the landing order change? What about the time?",
				},
			],
		},
		worksheet: {
			title: "Free fall investigation",
			directions:
				"Record your prediction before the drop. Use complete sentences or labeled sketches to explain what you see.",
			questions: [
				{
					prompt:
						"Which ball will land first, or will they land together? Explain your prediction.",
					answer:
						"Accept any prediction with a reason. Revisit it after the observation.",
				},
				{
					prompt:
						"Compare the balls halfway down and when they reach the floor. What do you notice?",
					answer:
						"They stay at the same height as each other and reach the floor together.",
				},
				{
					prompt:
						"Why might a flat sheet of paper fall more slowly than a book in our classroom?",
					answer:
						"Air pushes against the sheet as it falls. Our simulation removes that effect.",
				},
				{
					prompt:
						"Repeat the same test on the Moon, where gravity is weaker. Predict the landing order and time compared with Earth. Explain.",
					answer:
						"Both balls still land together. Because gravity changes their speed more slowly there, both take longer than on Earth.",
				},
			],
		},
	};
	return {
		id: plan.id,
		room,
		draft,
		version: 1,
		preview: forStudents(plan.id, room, plan, draft),
		help: 0,
		ready: 0,
	};
}
