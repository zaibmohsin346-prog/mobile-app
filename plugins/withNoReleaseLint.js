// Stripe ships optional "push provisioning" code that refers to a Google
// library that isn't public. Release builds then fail in lint and R8.
// Skip release lint and tell R8 those optional classes are absent on purpose.
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const RULE = '-dontwarn com.stripe.android.pushProvisioning.**';

module.exports = (config) => {
  config = withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('checkReleaseBuilds')) {
      c.modResults.contents = c.modResults.contents.replace(
        /android\s*\{/,
        'android {\n    lint {\n        checkReleaseBuilds false\n        abortOnError false\n    }'
      );
    }
    return c;
  });
  return withDangerousMod(config, [
    'android',
    (c) => {
      const f = path.join(c.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      if (!s.includes(RULE)) fs.writeFileSync(f, s + '\n' + RULE + '\n');
      return c;
    },
  ]);
};
