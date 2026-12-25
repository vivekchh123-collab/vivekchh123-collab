import { readFile, readdir } from 'node:fs/promises';
import sharp from 'sharp';
const dir = new URL('cards/', import.meta.url);
const files = (await readdir(dir)).filter(f => f.endsWith('.svg'));
for (const f of files) {
  const svg = await readFile(new URL(f, dir));
  await sharp(svg).png().toBuffer(); // throws on malformed XML
  if (/<script|href="http|url\(http/.test(svg)) throw new Error(f + ': outside reference or script');
}
const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
for (const [, p] of readme.matchAll(/(?:src|srcset)="([^"]+)"/g)) await readFile(new URL('../' + p, import.meta.url));
console.log(`${files.length} SVGs valid, all README images exist`);
