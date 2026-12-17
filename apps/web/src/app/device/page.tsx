"use client";
// PROTOTYPE (auth spike): the /device page the CLI sends people to (ADR 0003).
import { useAuthActions } from "@convex-dev/auth/react";
import { useSignInWithGithub } from "@convex-dev/auth/methods/github/react";
import { api } from "@skillcast/backend/convex/_generated/api";
import { Button } from "@skillcast/ui/components/button";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function DevicePage() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signIn } = useSignInWithGithub(api.auth);
  const { signOut } = useAuthActions();
  const me = useQuery(api.users.whoami);
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("code") ?? "");
  const lookup = useQuery(api.deviceAuth.lookup, isAuthenticated && code.length >= 8 ? { userCode: code } : "skip");
  const approve = useMutation(api.deviceAuth.approve);
  const deny = useMutation(api.deviceAuth.deny);
  const [result, setResult] = useState<string | null>(null);

  if (isLoading) return <p>Loading…</p>;

  if (!isAuthenticated) {
    return (
      <div className="grid gap-4">
        <p>Sign in to connect the Skillcast CLI.</p>
        <Button onClick={() => void signIn()}>Sign in with GitHub</Button>
      </div>
    );
  }

  const act = async (fn: typeof approve, verb: string) => {
    try {
      await fn({ userCode: code });
      setResult(`${verb}. You can return to your terminal.`);
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="grid gap-4">
      <p>
        Signed in as <b>{me?.login ?? "…"}</b>{" "}
        <button type="button" className="underline text-sm" onClick={() => void signOut()}>
          sign out
        </button>
      </p>
      <label className="grid gap-1">
        Code shown in your terminal
        <input
          className="rounded border px-2 py-1 font-mono text-lg tracking-widest"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="XXXX-XXXX"
        />
      </label>
      {lookup?.found === false && <p>No such code.</p>}
      {lookup?.found && (
        <p>
          Code <b className="font-mono">{lookup.userCode}</b>: {lookup.expired ? "expired" : lookup.status}
        </p>
      )}
      <div className="flex gap-2">
        <Button disabled={!lookup?.found || lookup.status !== "pending" || lookup.expired} onClick={() => void act(approve, "Approved")}>
          Approve
        </Button>
        <Button variant="outline" disabled={!lookup?.found || lookup.status !== "pending"} onClick={() => void act(deny, "Denied")}>
          Deny
        </Button>
      </div>
      {result && <p>{result}</p>}
      <pre className="text-xs opacity-60">{JSON.stringify(me, null, 2)}</pre>
    </div>
  );
}

export default function Page() {
  return (
    <div className="container mx-auto max-w-md px-4 py-8">
      <h1 className="mb-4 text-2xl font-semibold">Connect the CLI</h1>
      <Suspense>
        <DevicePage />
      </Suspense>
    </div>
  );
}
