import type { ConfigContext } from "expo/config";

// `APP_VARIANT=development` builds "Skillcast Dev", which installs beside the real app. The package
// scripts set it. Anything else, such as a release build, gets the real identity.
const isDev = process.env.APP_VARIANT === "development";

// Everything that doesn't depend on the variant is in app.json.
export default ({ config }: ConfigContext): ConfigContext["config"] => ({
	...config,
	name: isDev ? "Skillcast Dev" : "Skillcast",
	ios: {
		...config.ios,
		bundleIdentifier: isDev
			? "com.xolaceincorg.skillcast.dev"
			: "com.xolaceincorg.skillcast",
	},
});
