// Metro config: PowerSync needs platform-specific resolution (native SDK vs web SDK).
// See https://docs.powersync.com/client-sdks/frameworks/react-native-web-support.md
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.unstable_conditionsByPlatform = config.resolver.unstable_conditionsByPlatform ?? {};
config.resolver.unstable_conditionsByPlatform.web = [
  ...(config.resolver.unstable_conditionsByPlatform.web ?? []),
  'react-native-web',
];

const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolve ?? context.resolveRequest;
  if (platform === 'web') {
    if (['@powersync/react-native', '@op-engineering/op-sqlite', 'react-native-prompt-android'].includes(moduleName)) {
      return { type: 'empty' };
    }
  } else if (moduleName === '@powersync/web') {
    return { type: 'empty' };
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
