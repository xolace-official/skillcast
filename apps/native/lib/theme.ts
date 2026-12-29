import {
	DarkTheme,
	DefaultTheme,
	type Theme,
} from "expo-router/react-navigation";
import { useLayoutEffect } from "react";
import { useColorScheme } from "react-native";
import { Uniwind } from "uniwind";

// Native headers need plain hex: a theme variable there makes the large title disappear. Keep these
// the same as the matching variables in global.css. The splash backgrounds in app.json match too.
const headerColors = {
	light: {
		background: "#F5F0E6",
		card: "#F5F0E6",
		text: "#1E1A15",
		primary: "#A23A2C",
		border: "#E2D9C8",
	},
	dark: {
		background: "#16130F",
		card: "#16130F",
		text: "#EEE6D8",
		primary: "#E5937A",
		border: "#2F2A22",
	},
};

const navigationThemes = {
	light: {
		...DefaultTheme,
		colors: { ...DefaultTheme.colors, ...headerColors.light },
	},
	dark: { ...DarkTheme, colors: { ...DarkTheme.colors, ...headerColors.dark } },
} satisfies Record<string, Theme>;

/**
 * Keeps the Skillcast theme on the system's light or dark setting, and returns the matching
 * navigation theme. Uniwind only follows the system by itself for themes named "light" and "dark".
 */
export function useFollowSystemTheme() {
	const scheme = useColorScheme() === "dark" ? "dark" : "light";

	useLayoutEffect(() => {
		Uniwind.setTheme(`skillcast-${scheme}`);
	}, [scheme]);

	return navigationThemes[scheme];
}
