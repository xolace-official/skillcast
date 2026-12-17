// PROTOTYPE (auth spike, prototype/auth): GitHub sign-in through the apps/web
// bounce route (ADR 0003). Throwaway; never merged.
import { useAuthActions } from "@convex-dev/auth/react";
import { useOauth, useSignInWithGithub } from "@convex-dev/auth/methods/github/react";
import { api } from "@skillcast/backend/convex/_generated/api";
import { useConvexAuth, useQuery } from "convex/react";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { Button, Surface } from "heroui-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

// The apps/web origin. localhost works on the iOS simulator (it shares the
// host's network); a device needs the deployed web URL.
const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL ?? "http://localhost:3001";
const APP_CALLBACK = "skillcast://auth";

export function AuthSpike() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signIn } = useSignInWithGithub(api.auth);
  const { flowError } = useOauth();
  const { signOut } = useAuthActions();
  const me = useQuery(api.users.whoami);
  const [log, setLog] = useState<string[]>([]);
  const [keychain, setKeychain] = useState<string>("?");
  const note = (line: string) => setLog((l) => [...l, `${new Date().toISOString().slice(11, 19)} ${line}`]);

  // Show whether a refresh token sits in the keychain (proves persistence).
  useEffect(() => {
    const ns = (process.env.EXPO_PUBLIC_CONVEX_URL ?? "").replace(/[^a-zA-Z0-9]/g, "");
    void SecureStore.getItemAsync(`__convexAuthRefreshToken_${ns}`).then((v) =>
      setKeychain(v ? `refresh token stored (${v.length} chars)` : "no refresh token"),
    );
  }, [isAuthenticated]);

  const signInWithGithub = async () => {
    setLog([]);
    const started = await signIn({ redirectTo: `${SITE_URL}/auth/native-callback` });
    if (started.status !== "redirect") {
      note(`start failed: ${JSON.stringify(started)}`);
      return;
    }
    note(`opening ${started.redirect.host}${started.redirect.pathname}`);
    const result = await WebBrowser.openAuthSessionAsync(started.redirect.toString(), APP_CALLBACK);
    note(`auth session: ${result.type}`);
    if (result.type !== "success") return;
    const url = new URL(result.url);
    const error = url.searchParams.get("convexAuthError");
    const code = url.searchParams.get("convexAuthCode");
    if (error || !code) {
      note(`callback error: ${error ?? "no code"}`);
      return;
    }
    note("got convexAuthCode; redeeming with stored state");
    const done = await signIn({ code });
    note(`redeem: ${JSON.stringify(done)}`);
  };

  return (
    <Surface variant="secondary" className="p-4 rounded-xl mt-4 gap-3">
      <Text className="text-foreground font-medium">Auth spike (PROTOTYPE)</Text>
      <Text className="text-muted text-xs">
        {isLoading ? "loading…" : isAuthenticated ? "signed in" : "signed out"} · {keychain}
      </Text>
      {me && (
        <Text className="text-foreground text-xs font-mono">
          {`login: ${me.login}\ngithubId: ${me.githubId}\nsignIns: ${me.signInCount}\nsession: ${me.sessionId}`}
        </Text>
      )}
      {flowError && <Text className="text-danger text-xs">flowError: {JSON.stringify(flowError)}</Text>}
      <View className="flex-row gap-2">
        {isAuthenticated ? (
          <Button variant="secondary" onPress={() => void signOut()}>
            <Button.Label>Sign out</Button.Label>
          </Button>
        ) : (
          <Button onPress={() => void signInWithGithub()}>
            <Button.Label>Sign in with GitHub</Button.Label>
          </Button>
        )}
      </View>
      {log.map((line) => (
        <Text key={line} className="text-muted text-xs font-mono">
          {line}
        </Text>
      ))}
    </Surface>
  );
}
