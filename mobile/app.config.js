const appJson = require('./app.json');

/**
 * Program OTA stays off unless a project ID is supplied at prebuild/publish time.
 * Food-pack updates are a separate GitHub Release channel and do not use this URL.
 */
module.exports = () => {
  const projectId = process.env.EAS_PROJECT_ID || process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  const channel = process.env.EAS_UPDATE_CHANNEL || appJson.expo.extra?.releaseChannel || 'preview';
  return {
    expo: {
      ...appJson.expo,
      updates: {
        ...appJson.expo.updates,
        enabled: Boolean(projectId),
        checkAutomatically: 'WIFI_ONLY',
        ...(projectId
          ? {
              url: `https://u.expo.dev/${projectId}`,
              requestHeaders: { 'expo-channel-name': channel },
            }
          : {}),
      },
      extra: {
        ...appJson.expo.extra,
        ...(projectId ? { eas: { projectId } } : {}),
      },
    },
  };
};
