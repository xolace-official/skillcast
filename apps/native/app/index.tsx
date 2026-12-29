import { Stack } from "expo-router";
import { ScrollView, Text, View } from "react-native";

export default function LibraryScreen() {
	return (
		<ScrollView
			contentInsetAdjustmentBehavior="automatic"
			contentContainerClassName="px-5 py-10"
		>
			<Stack.Screen
				options={{ title: "Library", headerLargeTitleEnabled: true }}
			/>
			<View className="gap-3">
				<Text className="type-lesson-title text-foreground">
					No Courses yet
				</Text>
				<Text className="type-reading text-muted">
					Courses are made on your computer. Run{" "}
					<Text className="text-accent font-mono">skillcast</Text> in a terminal
					and pick a Skill, and its Course shows up here.
				</Text>
			</View>
		</ScrollView>
	);
}
