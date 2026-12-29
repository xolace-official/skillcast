import "@/global.css";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { Stack } from "expo-router";
import { ThemeProvider } from "expo-router/react-navigation";
import { HeroUINativeProvider } from "heroui-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { useFollowSystemTheme } from "@/lib/theme";

import { ENV } from "../src/env";

const convex = new ConvexReactClient(ENV.EXPO_PUBLIC_CONVEX_URL, {
	unsavedChangesWarning: false,
});

export default function RootLayout() {
	const navigationTheme = useFollowSystemTheme();
	const { background, primary, text } = navigationTheme.colors;

	return (
		<ConvexProvider client={convex}>
			<GestureHandlerRootView style={{ flex: 1 }}>
				<KeyboardProvider>
					<HeroUINativeProvider>
						<ThemeProvider value={navigationTheme}>
							<Stack
								screenOptions={{
									contentStyle: { backgroundColor: background },
									headerBackButtonDisplayMode: "minimal",
									headerShadowVisible: false,
									headerTintColor: primary,
									headerTitleStyle: {
										color: text,
										fontFamily: "Geist-SemiBold",
									},
									headerLargeTitleStyle: {
										color: text,
										fontFamily: "Geist-Bold",
									},
								}}
							/>
						</ThemeProvider>
					</HeroUINativeProvider>
				</KeyboardProvider>
			</GestureHandlerRootView>
		</ConvexProvider>
	);
}
