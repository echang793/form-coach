const fs = require('fs');
// install.sh writes this file. A free Apple account needs an app ID nobody else has used.
module.exports = ({ config }) => {
  let id = process.env.FORM_COACH_BUNDLE_ID;
  try { id = id || fs.readFileSync(`${__dirname}/.bundle-id`, 'utf8').trim(); } catch {}
  if (id) config.ios.bundleIdentifier = id;
  return config;
};
