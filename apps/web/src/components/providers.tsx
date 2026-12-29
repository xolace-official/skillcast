"use client";

import { Toaster } from "@skillcast/ui/components/sonner";
import { ConvexProvider, ConvexReactClient } from "convex/react";

import { ENV } from "../env";
import { ThemeProvider } from "./theme-provider";

const convex = new ConvexReactClient(ENV.NEXT_PUBLIC_CONVEX_URL);

export default function Providers({ children }: { children: React.ReactNode }) {
	return (
		<ThemeProvider
			attribute="class"
			defaultTheme="system"
			enableSystem
			disableTransitionOnChange
		>
			<ConvexProvider client={convex}>{children}</ConvexProvider>
			<Toaster richColors />
		</ThemeProvider>
	);
}
