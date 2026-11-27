// Run from any directory before publishing the static site.
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { parse, publicTrip } = require('../assets/itinerary-format.js');
const root = path.resolve(__dirname, '..');

for (const name of ['itinerary.json', 'stop-template.json', 'transport-demo.json']) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
    parse(data);
    if (!isDeepStrictEqual(publicTrip(data), data)) {
      throw new Error();
    }
    if (name === 'itinerary.json') {
      const bundle = fs.readFileSync(path.join(root, 'assets/default-itinerary.js'), 'utf8');
      if (bundle !== 'window.JAPAN_DEFAULT_ITINERARY = ' + JSON.stringify(data) + ';\n') {
        throw new Error();
      }
    }
  } catch {
    console.error(name + ' failed the public-format check. Review its fields, text and URLs, and verify the bundled default matches.');
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log('Public itineraries and bundled default verified.');
