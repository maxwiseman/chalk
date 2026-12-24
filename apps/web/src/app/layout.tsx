import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import "../index.css";
import Providers from "@/components/providers";

export const metadata: Metadata = {
	title: "Chalk · Lesson planner",
	description:
		"Plan a lesson or a whole week with your syllabus and state standards.",
	icons: { icon: "/book.svg" },
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className="antialiased">
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
