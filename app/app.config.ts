// app.json is the configuration; this only adds the preview variant (APP_VARIANT=preview, set by the EAS "preview"
// profile): its own app id and name, so a test build installs next to the released app instead of clashing with it.
import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;
  if (process.env.APP_VARIANT !== "preview") return base;
  return {
    ...base,
    name: `${base.name} (prøve)`,
    android: { ...base.android, package: `${base.android?.package}.preview` },
  };
};
