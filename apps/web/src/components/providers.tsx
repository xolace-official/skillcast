"use client";

import { Toaster } from "@skillcast/ui/components/sonner";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { api } from "@skillcast/backend/convex/_generated/api";
import { ConvexReactClient } from "convex/react";

import { ENV } from "../env";
import { ThemeProvider } from "./theme-provider";

const convex = new ConvexReactClient(ENV.NEXT_PUBLIC_CONVEX_URL);

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <ConvexAuthProvider
        client={convex}
        api={{
          refreshSession: api.auth.refreshSession,
          signOut: api.auth.signOut,
          isAuthenticated: api.auth.isAuthenticated,
        }}
      >
        {children}
      </ConvexAuthProvider>
      <Toaster richColors />
    </ThemeProvider>
  );
}
