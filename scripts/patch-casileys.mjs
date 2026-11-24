// Installs the reviewed newsletter.js (upstream auto-follow removed) over the
// Casileys copy in node_modules. Runs after every `npm install`.
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'node_modules', '@kaels', 'casileys', 'lib', 'Socket');
if (existsSync(target)) {
  copyFileSync(join(root, 'patches', 'casileys-newsletter.js'), join(target, 'newsletter.js'));
  console.log('Patched @kaels/casileys newsletter.js (auto-follow removed).');
}
