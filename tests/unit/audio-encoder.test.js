const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');

function loadPrismMedia() {
  try {
    return require('prism-media');
  } catch {
    const botRequire = createRequire(path.join(__dirname, '..', '..', 'apps', 'bot', 'package.json'));
    const dpRequire = createRequire(botRequire.resolve('discord-player'));
    const voipRequire = createRequire(dpRequire.resolve('discord-voip'));
    return voipRequire('prism-media');
  }
}

const { opus } = loadPrismMedia();

const encoder = new opus.Encoder({ rate: 48000, channels: 2, frameSize: 960 });

try {
  assert.equal(opus.Encoder.type, 'opusscript');
  assert.equal(typeof encoder.encoder.encode, 'function');
  console.log('Opus encoder runtime dependency check passed.');
} finally {
  encoder.destroy();
}
