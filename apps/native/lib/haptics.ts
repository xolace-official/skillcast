import * as Haptics from "expo-haptics";

/** For pressing a button. */
export const tapHaptic = () =>
	Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

/** For moving between choices, such as segments. */
export const selectionHaptic = () => Haptics.selectionAsync();
