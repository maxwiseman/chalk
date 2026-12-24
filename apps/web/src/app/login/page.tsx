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
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import "./login.css";

export default function LoginPage() {
	const [signup, create] = useState(false);
	const [error, showError] = useState("");
	const [reveal, toggle] = useState(false);
	const [pending, setPending] = useState(false);
	return (
		<main className="login">
			<Link className="back" href="/">
				<ArrowLeft size={16} />
				Back to planner
			</Link>
			<form
				onSubmit={async (event) => {
					event.preventDefault();
					if (pending) return;
					const data = new FormData(event.currentTarget);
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
							if (signup) sessionStorage.setItem("chalk.import", "yes");
						} catch {
							/* Sign-in works without client storage. */
						}
						location.replace("/");
					} catch {
						showError("Unable to connect. Please try again.");
					} finally {
						setPending(false);
					}
				}}
			>
				<Image
					unoptimized
					loading="eager"
					width={164}
					height={109}
					alt=""
					src="/apple.webp"
				/>
				<h1>{signup ? "Create your account" : "Sign in to Chalk"}</h1>
				<p>Keep your classes, lessons, and preferences together.</p>
				<FieldGroup>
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
						/>
					</Field>
					<Field>
						<FieldLabel htmlFor="password">Password</FieldLabel>
						<InputGroup>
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
									type="button"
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
				<Button
					type="button"
					disabled={pending}
					variant="link"
					onClick={() => {
						showError("");
						toggle(false);
						create(!signup);
					}}
				>
					{signup
						? "Already have an account? Sign in"
						: "New to Chalk? Create an account"}
				</Button>
			</form>
		</main>
	);
}
