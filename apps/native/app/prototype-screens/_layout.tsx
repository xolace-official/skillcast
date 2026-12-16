// PROTOTYPE — throwaway route for wayfinder ticket #14 (Mobile MVP screens). See PROTOTYPE-mobile-screens/README.md.
import { Stack, useGlobalSearchParams } from "expo-router";
import {
	DarkTheme,
	DefaultTheme,
	ThemeProvider,
} from "expo-router/react-navigation";
import { useThemeColor } from "heroui-native";
import { useUniwind } from "uniwind";
import { View } from "react-native";

import { PlayerProvider } from "@/PROTOTYPE-mobile-screens/player";
import { MiniPlayerB } from "@/PROTOTYPE-mobile-screens/variant-b";
import { MiniPlayerD } from "@/PROTOTYPE-mobile-screens/variant-d";
import { ModeProvider } from "@/PROTOTYPE-mobile-screens/variant-c";
import {
	PrototypeSwitcher,
	VariantProvider,
	useVariant,
} from "@/PROTOTYPE-mobile-screens/variant";

function Overlays() {
	const { variant } = useVariant();
	return (
		<>
			{variant === "B" && <MiniPlayerB />}
			{variant === "D" && <MiniPlayerD />}
			<PrototypeSwitcher />
		</>
	);
}

export default function PrototypeLayout() {
	const { variant } = useGlobalSearchParams<{ variant?: string }>();
	const bg = useThemeColor("background");
	const { theme } = useUniwind();
	const fg = theme === "dark" ? "#FFFFFF" : "#000000";
	return (
		<ThemeProvider value={theme === "dark" ? DarkTheme : DefaultTheme}>
			<PlayerProvider>
				<VariantProvider initial={variant}>
					<ModeProvider>
						<View style={{ flex: 1 }}>
							<Stack
								screenOptions={{
									headerBackButtonDisplayMode: "minimal",
									headerShadowVisible: false,
                headerTintColor: fg,
                headerTitleStyle: { color: fg },
                headerLargeTitleStyle: { color: fg },
									contentStyle: { backgroundColor: bg },
								}}
							>
								<Stack.Screen name="index" />
								<Stack.Screen name="course/[courseId]" />
								<Stack.Screen name="lesson/[lessonId]" />
								<Stack.Screen
									name="player"
									options={{
										presentation: "formSheet",
										sheetGrabberVisible: true,
										sheetAllowedDetents: [1.0],
										headerShown: false,
									}}
								/>
							</Stack>
							<Overlays />
						</View>
					</ModeProvider>
				</VariantProvider>
			</PlayerProvider>
		</ThemeProvider>
	);
}
