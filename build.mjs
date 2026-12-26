// 產生可直接開啟的單一網頁：npm run build → docs/index.html
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { build } from 'esbuild';

const js = (await build({ entryPoints: ['src/App.jsx'], bundle: true, minify: true, write: false, target: 'es2020', charset: 'utf8', legalComments: 'none', define: { 'process.env.NODE_ENV': '"production"' } })).outputFiles[0].text;
const css = execFileSync(process.execPath, ['node_modules/tailwindcss/lib/cli.js', '-i', 'src/style.css', '--content', 'src/*.jsx', '--minify'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const html = fs.readFileSync('src/template.html', 'utf8')
    .replace('/*CSS*/', () => css.trim())
    .replace('/*JS*/', () => js.replaceAll('</script', '<\\/script').trim());
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/index.html', html);
fs.writeFileSync('docs/.nojekyll', '');
console.log(`docs/index.html ${(html.length / 1024).toFixed(0)} KB`);
