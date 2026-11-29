// Pins the Firebase Android BoM used by React Native Firebase (its documented override:
// `react-native.versions.firebase.bom` on the root project).
// Why: the BoM bundled with @react-native-firebase 27 (35.0.x) ships firebase-auth 25, compiled with
// Kotlin 2.4 metadata, while Expo SDK 58 / React Native 0.88 compile with Kotlin 2.2, which cannot
// read it. BoM 34.x keeps firebase-auth 24 and builds cleanly. Remove once the toolchains align.
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// @generated withFirebaseBom';

module.exports = function withFirebaseBom(config, { bom }) {
  return withProjectBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes(MARKER)) {
      c.modResults.contents += `
${MARKER}
project.ext {
  set('react-native', [
    versions: [
      firebase: [bom: "${bom}"],
    ],
  ])
}
`;
    }
    return c;
  });
};
