import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withSpring,
} from "react-native-reanimated";

import { selectionHaptic } from "@/lib/haptics";

const THUMB_SPRING = { damping: 32, stiffness: 420, mass: 0.9 };

type Props<T extends string> = {
	value: T;
	options: readonly { value: T; label: string }[];
	onChange: (value: T) => void;
};

/** A full-width track whose thumb springs to the selected segment. */
export function SegmentedControl<T extends string>({
	value,
	options,
	onChange,
}: Props<T>) {
	const [rowWidth, setRowWidth] = useState(0);
	const segmentWidth = rowWidth / options.length;
	const selectedIndex = Math.max(
		0,
		options.findIndex((option) => option.value === value),
	);

	return (
		<View className="border-border bg-surface corner-continuous h-[38px] rounded-[9px] border p-0.5">
			<View
				accessibilityRole="tablist"
				className="flex-1 flex-row"
				onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
			>
				{/* Mounted once the width is known, so it starts in place instead of sliding in. */}
				{rowWidth > 0 && (
					<Thumb x={selectedIndex * segmentWidth} width={segmentWidth} />
				)}
				{options.map((option) => {
					const isSelected = option.value === value;
					return (
						<Pressable
							key={option.value}
							accessibilityRole="tab"
							accessibilityState={{ selected: isSelected }}
							className="flex-1 items-center justify-center"
							hitSlop={{ top: 6, bottom: 6 }}
							onPress={() => {
								if (isSelected) return;
								selectionHaptic();
								onChange(option.value);
							}}
						>
							<Text
								numberOfLines={1}
								className={`type-label ${isSelected ? "text-segment-foreground" : "text-muted"}`}
							>
								{option.label}
							</Text>
						</Pressable>
					);
				})}
			</View>
		</View>
	);
}

function Thumb({ x, width }: { x: number; width: number }) {
	const translateX = useSharedValue(x);
	useEffect(() => {
		translateX.set(withSpring(x, THUMB_SPRING));
	}, [x, translateX]);
	const animatedStyle = useAnimatedStyle(() => ({
		transform: [{ translateX: translateX.get() }],
	}));

	return (
		<Animated.View
			style={[
				{ position: "absolute", top: 0, bottom: 0, left: 0, width },
				animatedStyle,
			]}
		>
			<View className="bg-segment corner-continuous flex-1 rounded-[6px]" />
		</Animated.View>
	);
}
