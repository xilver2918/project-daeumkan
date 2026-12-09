import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
  new Function(script);
  scripts.push(`<script>${script.replace(/<\/script/gi, '<\\/script')}</script>`);
  return '';
});
html = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, source) => `<style>${asset(source)}</style>`);
html = html.replace('</body>', () => `${scripts.join('\n')}\n</body>`);
const output = path.join(dist, 'preview.html');
fs.writeFileSync(output, html);
console.log(`오프라인 미리보기 생성: ${output}`);
