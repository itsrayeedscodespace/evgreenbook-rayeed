const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const imageSize = require('../vendor/image-size-compat/index.cjs');
const core = require('@greenbook/image-size-core');
const asset = path.join(__dirname, '../assets/images/favicon.png');
test('Metro path and byte inputs use the patched parser with identical dimensions', () => {
  const bytes = fs.readFileSync(asset);
  const expected = core.imageSize(bytes);
  assert.ok(expected.width > 0 && expected.height > 0);
  assert.deepEqual(imageSize(asset), expected);
  assert.deepEqual(imageSize(bytes), expected);
  assert.deepEqual(imageSize.imageSize(bytes), expected);
  assert.deepEqual(imageSize.default(asset), expected);
});
test('truncated and unknown image data fails without returning dimensions', () => {
  assert.throws(() => imageSize(Buffer.alloc(0)));
  assert.throws(() => imageSize(Buffer.from('not an image')));
});
