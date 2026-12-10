// Default (untranslated) Android string resources, for names the native side looks up, such as
// the home-screen widget's label. Translations live in locales/*.json under "android".
const { AndroidConfig, withStringsXml } = require('expo/config-plugins');

module.exports = function withAndroidStrings(config, strings = {}) {
  return withStringsXml(config, (mod) => {
    const items = Object.entries(strings).map(([name, value]) => ({ $: { name }, _: value }));
    mod.modResults = AndroidConfig.Strings.setStringItem(items, mod.modResults);
    return mod;
  });
};
