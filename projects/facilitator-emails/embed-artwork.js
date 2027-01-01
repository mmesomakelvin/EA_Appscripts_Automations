const fs = require('node:fs');
const path = require('node:path');

const png = fs.readFileSync(process.argv[2]);
if (png.toString('hex', 0, 8) !== '89504e470d0a1a0a') {
  throw new Error('Choose a PNG file for the email artwork.');
}

// Keep the artwork in a separate, local Apps Script file for clasp to upload.
const source = "function newYearArtwork_() {\n  return '" + png.toString('base64') + "';\n}\n";
fs.writeFileSync(path.join(__dirname, 'Source', 'Artwork.js'), source);
