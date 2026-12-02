// Metro 0.83 passes file paths; image-size 2 accepts bytes only.
const fs = require('node:fs');
const core = require('@greenbook/image-size-core');
function imageSize(input) {
  return core.imageSize(typeof input === 'string' ? fs.readFileSync(input) : input);
}
module.exports = Object.assign(imageSize, core, { default: imageSize, imageSize });
