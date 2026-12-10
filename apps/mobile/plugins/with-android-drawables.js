// Images copied into Android resource folders that other plugins don't write, such as the
// widget preview for today's screen densities (drawable-xxhdpi) and its English version
// (drawable-b+en-xxhdpi). Options map a path under res/ to a file in the app.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = function withAndroidDrawables(config, files = {}) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const res = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
      for (const [target, source] of Object.entries(files)) {
        const out = path.join(res, target);
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.copyFileSync(path.resolve(mod.modRequest.projectRoot, source), out);
      }
      return mod;
    },
  ]);
};
