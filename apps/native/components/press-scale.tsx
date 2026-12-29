import type { ReactNode } from "react";
import { Pressable, type PressableProps, View } from "react-native";
import Animated, {
	Easing,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";

import { tapHaptic } from "@/lib/haptics";

const PRESSED_SCALE = 0.97;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

type Props = Omit<
	PressableProps,
	"children" | "className" | "style" | "onPressIn" | "onPressOut"
> & {
	children: ReactNode;
	/** Styles the pressed surface. */
	className?: string;
};

/** A pressable that shrinks slightly while held. Buttons, tiles and rows share its motion. */
export function PressScale({ children, className, onPress, ...props }: Props) {
	const pressed = useSharedValue(0);
	const animatedStyle = useAnimatedStyle(() => ({
		transform: [{ scale: 1 - (1 - PRESSED_SCALE) * pressed.get() }],
		opacity: 1 - 0.15 * pressed.get(),
	}));

	return (
		<Pressable
			accessibilityRole="button"
			{...props}
			onPressIn={() => {
				pressed.set(withTiming(1, { duration: 120, easing: EASE_OUT }));
			}}
			onPressOut={() => {
				pressed.set(withTiming(0, { duration: 180, easing: EASE_OUT }));
			}}
			onPress={(event) => {
				tapHaptic();
				onPress?.(event);
			}}
		>
			{/* Uniwind classes are unreliable on an animated view, so a plain one inside takes them. */}
			<Animated.View style={animatedStyle}>
				<View className={className}>{children}</View>
			</Animated.View>
		</Pressable>
	);
}
