const https = require('https');
const fs = require('fs');
const zlib = require('zlib');
const { spawn } = require('child_process');

const PORT = parseInt(process.env.PORT || '8080', 10);
const UUID = process.env.UUID;
if (!UUID) { console.error('UUID env required'); process.exit(1); }
const arch = process.arch === 'arm64' ? 'arm64-v8a' : '64';
const url = `https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-${arch}.zip`;

function download(u, redirects = 0) {
  return new Promise((resolve, reject) => {
    https.get(u, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
        res.resume();
        return resolve(download(res.headers.location, redirects + 1));
      }
      if (res.statusCode !== 200) return reject(new Error('HTTP ' + res.statusCode));
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

function extractEntry(buf, wanted) {
  let off = 0;
  while (off + 30 <= buf.length) {
    if (buf.readUInt32LE(off) !== 0x04034b50) break;
    const method = buf.readUInt16LE(off + 8);
    const compSize = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const name = buf.toString('utf8', off + 30, off + 30 + nameLen);
    const dataStart = off + 30 + nameLen + extraLen;
    const data = buf.subarray(dataStart, dataStart + compSize);
    if (name === wanted) {
      if (method === 0) return Buffer.from(data);
      if (method === 8) return zlib.inflateRawSync(data);
      throw new Error('unsupported zip method ' + method);
    }
    off = dataStart + compSize;
  }
  throw new Error('entry not found: ' + wanted);
}

(async () => {
  console.log('downloading xray', url);
  const zip = await download(url);
  const bin = extractEntry(zip, 'xray');
  fs.writeFileSync('/tmp/xray', bin, { mode: 0o755 });
  const config = {
    log: { loglevel: 'warning' },
    inbounds: [{
      port: PORT,
      protocol: 'vless',
      settings: { clients: [{ id: UUID }], decryption: 'none' },
      streamSettings: { network: 'ws', wsSettings: { path: '/tk-rail' } }
    }],
    outbounds: [{ protocol: 'freedom' }]
  };
  fs.writeFileSync('/tmp/config.json', JSON.stringify(config));
  console.log('starting xray on port', PORT);
  const child = spawn('/tmp/xray', ['run', '-c', '/tmp/config.json'], { stdio: 'inherit' });
  child.on('exit', (code) => { console.error('xray exited', code); process.exit(code || 1); });
})().catch((e) => { console.error(e); process.exit(1); });
