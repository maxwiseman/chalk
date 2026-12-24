"use client";

import { Alert, AlertDescription } from "@lesson-planner/ui/components/alert";
import { Button } from "@lesson-planner/ui/components/button";
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "@lesson-planner/ui/components/field";
import { Input } from "@lesson-planner/ui/components/input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@lesson-planner/ui/components/input-group";
import { Spinner } from "@lesson-planner/ui/components/spinner";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
	const [student, isStudent] = useState(false);
	useEffect(
		() =>
			isStudent(new URLSearchParams(location.search).get("next") === "student"),
		[],
	);
	const [signup, create] = useState(false);
	const [error, showError] = useState("");
	const [reveal, toggle] = useState(false);
	const [pending, setPending] = useState(false);
	async function submit(data: FormData) {
		if (pending) return;
		const email = String(data.get("email")).trim();
		const password = String(data.get("password"));
		const name = String(data.get("name")).trim();
		if (signup && name.length < 2) {
			showError("Please enter a name with at least two characters.");
			return;
		}
		setPending(true);
		showError("");
		try {
			const res = signup
				? await authClient.signUp.email({ name, email, password })
				: await authClient.signIn.email({ email, password });
			if (res.error) {
				showError(
					res.error.message || "Please check your details and try again.",
				);
				return;
			}
			try {
				if (signup && !student) sessionStorage.setItem("chalk.import", "yes");
			} catch {
				/* Sign-in works without client storage. */
			}
			const query = new URLSearchParams(location.search);
			const destination = new URLSearchParams();
			for (const key of ["class", "chat"]) {
				const value = query.get(key);
				if (value) destination.set(key, value);
			}
			location.replace(
				student ? "/student" : destination.size ? "/?" + destination : "/",
			);
		} catch {
			showError("Unable to connect. Please try again.");
		} finally {
			setPending(false);
		}
	}
	return (
		<main className="relative grid min-h-dvh place-items-center px-5 py-20">
			<Button
				variant="ghost"
				className="text-muted-foreground absolute top-3 left-3"
				nativeButton={false}
				render={<Link href="/" />}
			>
				<ArrowLeft />
				Back to planner
			</Button>
			<div className="w-full max-w-sm">
				<div className="mb-8 flex flex-col items-center text-center">
					<Image
						unoptimized
						loading="eager"
						width={150}
						height={100}
						alt=""
						src="/apple.webp"
						className="mascot-outline"
					/>
					<h1 className="font-heading mt-4 text-3xl font-medium tracking-tight text-balance">
						{signup ? "Create your account" : "Sign in to Chalk"}
					</h1>
					<p className="text-muted-foreground mt-2 text-balance">
						{student
							? "Join your classes, review lessons and ask Chalk for help."
							: "Keep your classes, lessons and preferences together."}
					</p>
				</div>
				<form
					onSubmit={(event) => {
						event.preventDefault();
						void submit(new FormData(event.currentTarget));
					}}
				>
					<FieldGroup className="gap-5">
						{signup && (
							<Field>
								<FieldLabel htmlFor="name">Name</FieldLabel>
								<Input
									required
									minLength={2}
									maxLength={60}
									autoComplete="name"
									name="name"
									id="name"
									className="bg-card h-10"
								/>
							</Field>
						)}
						<Field>
							<FieldLabel htmlFor="email">Email</FieldLabel>
							<Input
								required
								type="email"
								autoComplete="email"
								name="email"
								id="email"
								className="bg-card h-10"
							/>
						</Field>
						<Field>
							<FieldLabel htmlFor="password">Password</FieldLabel>
							<InputGroup className="bg-card h-10">
								<InputGroupInput
									id="password"
									name="password"
									required
									minLength={8}
									maxLength={128}
									type={reveal ? "text" : "password"}
									autoComplete={signup ? "new-password" : "current-password"}
									aria-describedby={signup ? "length" : undefined}
								/>
								<InputGroupAddon align="inline-end">
									<InputGroupButton
										size="icon-xs"
										aria-label={reveal ? "Hide password" : "Show password"}
										onClick={() => toggle(!reveal)}
									>
										{reveal ? <EyeOff /> : <Eye />}
									</InputGroupButton>
								</InputGroupAddon>
							</InputGroup>
							{signup && (
								<FieldDescription id="length">
									Use at least 8 characters.
								</FieldDescription>
							)}
						</Field>
						{error && (
							<Alert variant="destructive">
								<AlertDescription>{error}</AlertDescription>
							</Alert>
						)}
						<Button size="lg" type="submit" disabled={pending}>
							{pending && <Spinner />}
							{signup ? "Create account" : "Sign in"}
						</Button>
					</FieldGroup>
				</form>
				<p className="text-muted-foreground mt-6 text-center text-sm">
					{signup ? "Already have an account?" : "New to Chalk?"}{" "}
					<Button
						disabled={pending}
						variant="link"
						className="h-auto p-0"
						onClick={() => {
							showError("");
							toggle(false);
							create(!signup);
						}}
					>
						{signup ? "Sign in" : "Create an account"}
					</Button>
				</p>
			</div>
		</main>
	);
}
