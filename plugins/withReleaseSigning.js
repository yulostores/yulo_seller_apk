// Release signing for `make apk`. android/ is regenerated on every build (expo prebuild --clean),
// so the signing setup lives here instead of in a hand-edited build.gradle.
//
// Gradle gets the key through -P properties (the Makefile passes them when keys/release.keystore
// exists): yuloKeystore, yuloKeyAlias, yuloStorePassword, yuloKeyPassword. Without them the
// release build keeps Expo's default — the debug key.
const { withAppBuildGradle } = require("expo/config-plugins");

const SIGNING = `
        release {
            if (project.hasProperty('yuloKeystore')) {
                storeFile file(project.property('yuloKeystore'))
                storePassword project.property('yuloStorePassword')
                keyAlias project.property('yuloKeyAlias')
                keyPassword project.property('yuloKeyPassword')
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (!gradle.includes("yuloKeystore")) {
      // Add a release signing config next to the debug one…
      gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING}`);
      // …and point the release build type at it (Expo's template signs release with debug).
      gradle = gradle.replace(
        /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
        "$1signingConfig signingConfigs.release",
      );
    }
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
