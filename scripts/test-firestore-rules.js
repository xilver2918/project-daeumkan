import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tools = process.env.DAEUMKAN_RULES_TOOLS;
const cli = tools ? resolve(tools, 'node_modules/firebase-tools/lib/bin/firebase.js')
  : resolve(root, 'tests/firestore/node_modules/firebase-tools/lib/bin/firebase.js');
if (!existsSync(cli)) throw new Error('먼저 npm --prefix tests/firestore ci 를 실행해주세요. Java 21 이상도 필요합니다.');
const cache = tools ? resolve(tools, '.cache') : resolve(root, 'node_modules/.cache/firestore-checks');
mkdirSync(cache, { recursive: true });
const config = resolve(cache, 'firebase.json');
writeFileSync(config, readFileSync(resolve(root, 'tests/firestore/firebase.json')));
writeFileSync(resolve(cache, 'firestore.rules'), readFileSync(resolve(root, 'firestore.rules')));
const child = spawn(process.execPath, [cli, 'emulators:exec', '--config', config,
  '--project', 'demo-daeumkan-tests', '--only', 'firestore', 'node --test tests/firestore/security.test.js'], {
  cwd: root, stdio: 'inherit', windowsHide: true,
  env: { ...process.env, CI: 'true', FIREBASE_CLI_DISABLE_UPDATE_CHECK: '1',
    XDG_CONFIG_HOME: resolve(cache, 'config'), FIREBASE_EMULATORS_PATH: resolve(cache, 'emulators') },
});
child.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
child.on('exit', (code) => { process.exitCode = code ?? 1; });
