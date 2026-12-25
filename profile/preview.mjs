// Builds a self-contained preview.html (light and dark) and serves it on http://localhost:4173
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
const root = new URL('../', import.meta.url);
const readme = await readFile(new URL('README.md', root), 'utf8');
async function column(theme) {
  let html = readme.replace(/<picture>.*?<img src="(.*?)-light\.svg"(.*?)><\/picture>/g, (_, base, rest) => `<img src="${base}-${theme}.svg"${rest}>`);
  for (const [, p] of [...html.matchAll(/src="([^"]+\.svg)"/g)])
    html = html.replace(`src="${p}"`, `src="data:image/svg+xml;base64,${(await readFile(new URL(p, root))).toString('base64')}"`);
  return `<section class="${theme}"><h2>${theme}</h2>${html}</section>`;
}
const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Profile preview</title>
<style>body{margin:0;font:14px system-ui}section{padding:24px 12px}.light{background:#fff;color:#1f2328}.dark{background:#0d1117;color:#f0f6fc}
h2,p{max-width:846px;margin:0 auto 16px}img{max-width:100%;vertical-align:top}a{text-decoration:none}</style>${await column('light')}${await column('dark')}`;
await writeFile(new URL('preview.html', root), page);
if (!process.argv.includes('--build'))
  createServer((_, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(page)).listen(4173, () => console.log('Preview: http://localhost:4173'));
