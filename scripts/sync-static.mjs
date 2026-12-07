// Copies static/ into public/ before a build (the build wipes public/), plus the
// click-to-edit script and styles, which load only for a signed-in editor with Edit on.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(here, '../public');
await fs.rm(pub, {recursive: true, force: true});
await fs.cp(path.join(here, '../static'), pub, {recursive: true});
await fs.mkdir(path.join(pub, 'assets'), {recursive: true});
for (const name of ['inline-edit.js', 'inline-edit.css']) {
  await fs.copyFile(path.join(here, '../editor-assets', name), path.join(pub, 'assets', name));
}
await fs.writeFile(path.join(pub, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
  '',
].join('\n'));
console.log('Static files copied to public/');
