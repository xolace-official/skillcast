import { Stack, useRouter } from "expo-router";
import { Text, View } from "react-native";

import { Button } from "@/components/button";

export default function NotFoundScreen() {
	const router = useRouter();

	return (
		<View className="flex-1 justify-center gap-6 px-5">
			<Stack.Screen options={{ title: "" }} />
			<View className="gap-3">
				<Text className="type-lesson-title text-foreground">
					This page doesn't exist
				</Text>
				<Text className="type-reading text-muted">
					The link may be old or mistyped.
				</Text>
			</View>
			<Button label="Go to Library" onPress={() => router.replace("/")} />
		</View>
	);
}
