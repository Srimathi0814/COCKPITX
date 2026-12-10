module.exports = ({ config }) => {
  const androidGoogleMapsApiKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  if (!androidGoogleMapsApiKey) return config;

  return {
    ...config,
    extra: { ...config.extra, androidGoogleMapsEnabled: true },
    plugins: [
      ...config.plugins,
      ['react-native-maps', { androidGoogleMapsApiKey }],
    ],
  };
};
