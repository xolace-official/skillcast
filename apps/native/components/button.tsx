import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useThemeColor } from "heroui-native";
import { Text } from "react-native";

import { PressScale } from "@/components/press-scale";

type Props = {
	label: string;
	onPress: () => void;
	/** An SF Symbol drawn before the label. */
	symbol?: SymbolViewProps["name"];
};

export function Button({ label, onPress, symbol }: Props) {
	const symbolColor = useThemeColor("accent-foreground");

	return (
		<PressScale
			accessibilityLabel={label}
			onPress={onPress}
			className="corner-continuous bg-accent min-h-12 flex-row items-center justify-center gap-2.5 rounded-[10px] px-5"
		>
			{symbol && <SymbolView name={symbol} size={13} tintColor={symbolColor} />}
			<Text className="type-button text-accent-foreground">{label}</Text>
		</PressScale>
	);
}
