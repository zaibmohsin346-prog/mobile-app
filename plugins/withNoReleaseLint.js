// Stripe's release lint check needs a Google library that isn't public,
// which breaks release builds. Skip lint on release builds.
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('checkReleaseBuilds')) {
      c.modResults.contents = c.modResults.contents.replace(
        /android\s*\{/,
        'android {\n    lint {\n        checkReleaseBuilds false\n        abortOnError false\n    }'
      );
    }
    return c;
  });
