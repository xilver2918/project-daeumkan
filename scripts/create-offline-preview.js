import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const entry = path.join(dist, 'index.html');
if (!fs.existsSync(entry)) throw new Error('먼저 npm run build를 실행해주세요.');

function asset(source) {
  const target = path.resolve(dist, source.replace(/^\//, ''));
  if (!target.startsWith(`${dist}${path.sep}`)) throw new Error('빌드 폴더 밖의 파일은 포함할 수 없습니다.');
  return fs.readFileSync(target, 'utf8');
}

let html = fs.readFileSync(entry, 'utf8');
const scripts = [];
html = html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, source) => {
  const script = asset(source);
  const checked = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: script, encoding: 'utf8' });
  if (checked.status !== 0) throw new Error('미리보기 JavaScript 구문 검사를 통과하지 못했습니다.');
  scripts.push(`<script type="module">${script.replace(/<\/script/gi, '<\\/script')}</script>`);
  return '';
});
html = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, source) => `<style>${asset(source)}</style>`);
html = html.replace('</body>', () => `${scripts.join('\n')}\n</body>`);
const output = path.join(dist, 'preview.html');
fs.writeFileSync(output, html);
console.log(`오프라인 미리보기 생성: ${output}`);
