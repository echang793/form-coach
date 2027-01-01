// Builds the web app into dist/: `npm run web:build`. Any host that serves static files over https can run it.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
const lib = 'node_modules/@mediapipe/tasks-vision';
execSync('npx expo export -p web --clear', { stdio: 'inherit' });
// Some hosts skip folders called node_modules, which is where Expo puts the fonts.
renameSync('dist/assets/node_modules', 'dist/assets/lib');
for (const f of readdirSync('dist/_expo/static/js/web')) { const p = `dist/_expo/static/js/web/${f}`; writeFileSync(p, readFileSync(p, 'utf8').replaceAll('/assets/node_modules/', 'assets/lib/')); }
// Relative addresses let it run from a subfolder, which is how GitHub Pages serves it.
writeFileSync('dist/index.html', readFileSync('dist/index.html', 'utf8').replaceAll('"/_expo/', '"_expo/'));
mkdirSync('dist/pose/wasm', { recursive: true });
copyFileSync(`${lib}/vision_bundle.mjs`, 'dist/pose/vision_bundle.mjs');
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) copyFileSync(`${lib}/wasm/${f}`, `dist/pose/wasm/${f}`);
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
const all = walk('dist').sort(); const hash = (list) => { const h = createHash('sha256'); for (const f of list) h.update(f).update(readFileSync(f)); return h.digest('hex').slice(0, 12); };
const shell = all.filter((f) => !f.startsWith('dist/pose/') && !/\/(sw\.js|metadata\.json|_headers)$/.test(f));
const page = readFileSync('dist/index.html', 'utf8');
const js = shell.filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('');
const needed = ['./', ...shell.map((f) => f.slice(5)).filter((f) => f !== 'index.html' && (page.includes(f) || js.includes(f)))];
writeFileSync('dist/sw.js', readFileSync('public/sw.js', 'utf8').replace("'rep-and-bowl-app-BUILD'", `'rep-and-bowl-app-${hash(shell)}'`).replace("'rep-and-bowl-pose-POSE'", `'rep-and-bowl-pose-${hash(all.filter((f) => f.startsWith('dist/pose/')))}'`).replace('= FILES', `= ${JSON.stringify(needed)}`));
// Read by Cloudflare Pages and Netlify. The page has the same policy in its <head> for other hosts.
const csp = page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
writeFileSync('dist/.nojekyll', ''); // lets GitHub Pages serve folders that start with _
writeFileSync('dist/_headers', `/*\n  Content-Security-Policy: ${csp}; frame-ancestors 'none'\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: geolocation=()\n/sw.js\n  Cache-Control: no-cache\n/_expo/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
console.log(`Web app ready in dist/ (${Math.round(all.reduce((n, f) => n + statSync(f).size, 0) / 1e6)} MB, ${needed.length} files saved for offline use)`);
