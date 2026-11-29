// Turns app.json into one site's store app. APP_SITE picks the site (default afterh); see store/apps.js.
// Web builds ignore all of this: the website picks its site from the domain.
const apps = require('./store/apps');

module.exports = ({ config }) => {
  const slug = process.env.APP_SITE || 'afterh';
  const app = apps[slug];
  if (!app) throw new Error(`APP_SITE "${slug}" has no store app. Choose one of: ${Object.keys(apps).join(', ')}`);
  // A phone build with no API address would quietly run the offline demo, so stop the build instead.
  // Set EXPO_PUBLIC_API_URL once per EAS environment (preview, production) on expo.dev.
  if (process.env.EAS_BUILD && !process.env.EXPO_PUBLIC_API_URL) throw new Error('EXPO_PUBLIC_API_URL is not set for this EAS environment');
  const icons = `./store/${slug}`;
  return {
    ...config,
    name: app.name,
    ios: {
      ...config.ios,
      bundleIdentifier: app.bundleId,
      // Dating app: plain HTTPS to our own API only, no custom encryption, so no export paperwork.
      config: { ...(config.ios && config.ios.config), usesNonExemptEncryption: false },
    },
    android: {
      ...config.android,
      package: app.bundleId,
      adaptiveIcon: {
        ...(config.android && config.android.adaptiveIcon),
        backgroundColor: app.ground,
        foregroundImage: `${icons}/android-icon-foreground.png`,
        backgroundImage: `${icons}/android-icon-background.png`,
        monochromeImage: `${icons}/android-icon-monochrome.png`,
      },
    },
    icon: `${icons}/icon.png`,
    plugins: (config.plugins || []).map((p) =>
      Array.isArray(p) && p[0] === 'expo-notifications' ? [p[0], { ...p[1], color: app.accent }] : p),
    extra: {
      ...config.extra,
      site: slug, // extra.eas.projectId comes from app.json (written once by `eas init`)
    },
  };
};
