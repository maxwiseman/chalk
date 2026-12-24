import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "../index.css";
import Providers from "@/components/providers";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const heading = Lora({ subsets: ["latin"], variable: "--font-heading" });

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
		<html
			lang="en"
			suppressHydrationWarning
			className={`${sans.variable} ${heading.variable}`}
		>
			<body className="antialiased">
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
