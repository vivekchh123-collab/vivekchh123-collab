import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as si from 'simple-icons';

const here = new URL('./', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('config.json', here)));
const font = await readFile(new URL('../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff', here));
const dataFile = new URL('data/github.json', here);
const sample = !existsSync(dataFile);
const data = sample ? sampleData() : JSON.parse(await readFile(dataFile));

const T = 12; // loop length, seconds
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r2 = n => Math.round(n * 100) / 100;
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
const d = s => `style="animation-delay:${r2(s)}s"`;
function rng(seed = 7) { return () => ((seed = (seed * 48271) % 2147483647) / 2147483647); }
function wrap(s, n) {
  const out = [''];
  for (const w of s.split(' ')) {
    const last = out.at(-1);
    if (last && (last + ' ' + w).length > n) out.push(w); else out[out.length - 1] = last ? last + ' ' + w : w;
  }
  return out;
}

function sampleData() {
  const r = rng(11), weeks = [], start = Date.UTC(2025, 11, 28);
  for (let w = 0; w < 52; w++) weeks.push(Array.from({ length: 7 }, (_, i) => {
    let level = r() < 0.55 ? 0 : 1 + Math.floor(r() * 4);
    if (w === 40) level = 1 + (i % 4);
    return { date: new Date(start + (w * 7 + i) * 864e5).toISOString().slice(0, 10), count: level * 2, level };
  }));
  return { commits: 240, prs: 12, issues: 5, stars: 3, repos: 14, followers: 8,
    total: weeks.flat().reduce((n, x) => n + x.count, 0),
    languages: { TypeScript: 52, JavaScript: 22, Python: 14, 'C++': 8, CSS: 4 }, weeks };
}

const KEYFRAMES = `
.pop,.drop,.flip,.fade{transform-box:fill-box;transform-origin:center;animation:${T}s infinite both}
.pop{animation-name:pop}.drop{animation-name:drop}.flip{animation-name:flip}.fade{animation-name:fade}
@keyframes pop{0%{opacity:0;transform:scale(.2)}4%{opacity:1;transform:scale(1.15)}6%,87%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.2)}}
@keyframes drop{0%{opacity:0;transform:translateY(-70px)}6%{opacity:1;transform:translateY(5px)}8%,87%{opacity:1;transform:none}92%,100%{opacity:0;transform:none}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}6%,87%{opacity:1;transform:scaleX(1)}92%,100%{opacity:0;transform:scaleX(0)}}
@keyframes fade{0%{opacity:0}6%,87%{opacity:1}92%,100%{opacity:0}}`;

// A card collects the characters it draws, so each SVG carries only its own font subset.
async function card(file, w, h, label, build) {
  for (const theme of ['light', 'dark']) {
    const c = cfg.colours[theme], used = new Set([' ']);
    const text = (x, y, s, size = 24, fill = c.text, extra = '') => {
      for (const ch of String(s)) used.add(ch);
      return `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
    };
    const sq = (x, y, s, fill, extra = '') =>
      `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(s)}" height="${r2(s)}" rx="${r2(s * 0.2)}" fill="${fill}" ${extra}/>`;
    const { body, css = '' } = await build({ c, text, sq, theme });
    const woff2 = await subsetFont(font, [...used].join(''), { targetFormat: 'woff2' });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<style>@font-face{font-family:M;src:url(data:font/woff2;base64,${woff2.toString('base64')}) format('woff2')}text{font-family:M,monospace}${KEYFRAMES}${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${c.card}" stroke="${c.border}" stroke-width="2"/>
${body}
</svg>\n`;
    await writeFile(new URL(`cards/${file}-${theme}.svg`, here), svg);
  }
}

const sampleTag = (k, x, y) => sample ? k.text(x, y, 'Sample data', 18, k.c.muted, 'text-anchor="end"') : '';

function icon(slug, x, y, size, fill) {
  const found = si['si' + slug[0].toUpperCase() + slug.slice(1)];
  if (found) return { title: found.title, svg: `<path transform="translate(${x} ${y}) scale(${size / 24})" fill="${fill}" d="${found.path}"/>` };
  const shape = slug === 'linkedin'
    ? '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10v7M7 7v.1M11 17v-7M11 13c0-4 6-4 6 0v4"/>'
    : '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>';
  return { title: slug, svg: `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${fill}" stroke-width="2" stroke-linecap="round">${shape}</g>` };
}

const FONT = Object.fromEntries(Object.entries({
  A:'0E11111F111111',B:'1E11111E11111E',C:'0E11101010110E',D:'1E11111111111E',E:'1F10101E10101F',F:'1F10101E101010',
  G:'0E11101713110F',H:'1111111F111111',I:'1F04040404041F',J:'0702020202120C',K:'11121418141211',L:'1010101010101F',
  M:'111B1515111111',N:'11191915131311',O:'0E11111111110E',P:'1E11111E101010',Q:'0E11111115120D',R:'1E11111E141211',
  S:'0F10100E01011E',T:'1F040404040404',U:'1111111111110E',V:'11111111110A04',W:'1111111515150A',X:'11110A040A1111',
  Y:'11110A04040404',Z:'1F01020408101F',
}).map(([ch, hex]) => [ch, hex.match(/../g).map(h => parseInt(h, 16).toString(2).padStart(5, '0'))]));

// 40x40 brightness grid; null marks background. Uses your photo, else your GitHub avatar, else your initial.
async function portrait() {
  const file = ['photo.jpg', 'photo.jpeg', 'photo.png', 'data/avatar.png'].map(f => new URL(f, here)).find(existsSync);
  if (!file) {
    const g = FONT[cfg.name[0].toUpperCase()] ?? FONT.V;
    return Array.from({ length: 1600 }, (_, i) => {
      const col = Math.floor((i % 40 - 7.5) / 5), row = Math.floor((Math.floor(i / 40) - 2.5) / 5);
      return g[row]?.[col] === '1' ? { lum: (i % 40) / 40 } : null;
    });
  }
  const path = decodeURIComponent(file.pathname);
  let img = sharp(await sharp(path).rotate().flatten({ background: '#ffffff' }).toBuffer());
  if (cfg.photoCrop) { // {x,y,size} as fractions of the photo width/height
    const m = await img.metadata(), size = Math.round(cfg.photoCrop.size * Math.min(m.width, m.height));
    img = img.extract({ left: Math.round(cfg.photoCrop.x * m.width), top: Math.round(cfg.photoCrop.y * m.height), width: size, height: size });
  }
  const px = await img.resize(40, 40, { fit: 'cover', position: sharp.strategy.attention }).toColourspace('srgb').raw().toBuffer();
  const rgb = i => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
  const lum = i => { const [r, g, b] = rgb(i); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  // flood fill the plain background in from the top and sides
  const bg = new Set(), seed = rgb(0), near = i => Math.hypot(...rgb(i).map((v, j) => v - seed[j])) < 45;
  const queue = [];
  for (let i = 0; i < 40; i++) queue.push(i, i * 40, i * 40 + 39);
  while (queue.length) {
    const i = queue.pop();
    if (bg.has(i) || !near(i)) continue;
    bg.add(i);
    for (const j of [i - 40, i + 40, i % 40 ? i - 1 : -1, i % 40 < 39 ? i + 1 : -1]) if (j >= 0 && j < 1600) queue.push(j);
  }
  const vals = [...Array(1600).keys()].filter(i => !bg.has(i)).map(lum).sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.02)] ?? 0, hi = vals[Math.floor(vals.length * 0.98)] ?? 1;
  return Array.from({ length: 1600 }, (_, i) =>
    bg.has(i) ? null : { lum: Math.min(1, Math.max(0, (lum(i) - lo) / (hi - lo || 1))) });
}

await rm(new URL('cards/', here), { recursive: true, force: true });
await mkdir(new URL('cards/', here), { recursive: true });
const face = await portrait();

await card('header', 1280, 420, `${cfg.name}, ${cfg.role}`, ({ c, text, sq, theme }) => {
  let body = '';
  face.forEach((p, i) => {
    const x = i % 40, y = Math.floor(i / 40);
    // light mode: dark pixels get strong shades; dark mode: bright pixels do
    const fill = p ? c.portrait[Math.round((theme === 'light' ? 1 - p.lum : p.lum) * 6)] : c.squares[0];
    body += sq(30 + x * 9, 30 + y * 9, 8, fill, p ? `class="pop" ${d((x + y) * 0.025)}` : '');
  });
  const letters = cfg.name.toUpperCase().slice(0, 8).split('');
  const cols = letters.length * 6 - 1, cell = Math.min(20, Math.floor(810 / (cols + 2)));
  const x0 = 430, y0 = 56, on = new Set(), r = rng();
  letters.forEach((ch, n) => (FONT[ch] ?? []).forEach((row, y) =>
    [...row].forEach((bit, x) => bit === '1' && on.add(`${n * 6 + x + 1},${y + 1}`))));
  let lit = '', clip = '';
  for (let x = 0; x < cols + 2; x++) for (let y = 0; y < 9; y++) {
    const px = x0 + x * cell, py = y0 + y * cell, s = cell - 3;
    body += sq(px, py, s, c.squares[0]);
    const lv = Math.floor(r() * 5);
    if (lv) body += sq(px, py, s, c.squares[lv], `class="noise" ${d(r() * 0.5)}`);
    if (on.has(`${x},${y}`)) {
      lit += sq(px, py, s, c.squares[3], `class="pop" ${d(1.2 + x * 0.04)}`);
      clip += sq(px, py, s, '#000');
    }
  }
  const width = (cols + 2) * cell;
  body += `${lit}<clipPath id="n">${clip}</clipPath><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".65"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<g clip-path="url(#n)"><rect class="sweep" x="${x0 - 140}" y="${y0}" width="140" height="${9 * cell}" fill="url(#g)"/></g>`;
  body += text(x0, 300, cut(cfg.role, 44), 29) + (cfg.location ? text(x0, 346, cfg.location, 24, c.muted) : '');
  return { body, css: `.noise{opacity:0;animation:noise ${T}s infinite both}
@keyframes noise{0%{opacity:0}4%,12%{opacity:1}22%,92%{opacity:0}100%{opacity:0}}
.sweep{opacity:0;animation:sweep ${T}s infinite}
@keyframes sweep{0%,34%{opacity:0;transform:none}35%{opacity:1}55%{opacity:1;transform:translateX(${width + 140}px)}56%,100%{opacity:0}}` };
});

await card('about', 1280, 340, 'About me: ' + cfg.about.map(a => a.message).join('; '), ({ c, text, sq }) => {
  let body = text(40, 52, '$ git log --graph', 24, c.muted);
  const rows = cfg.about.slice(0, 4);
  body += `<path class="line" d="M54 100V${100 + (rows.length - 1) * 64}" stroke="${c.squares[2]}" stroke-width="4" pathLength="100" fill="none"/>`;
  rows.forEach((a, i) => {
    const y = 100 + i * 64, hash = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
    const head = i === 0 ? ' (HEAD -> main)' : '';
    body += `<g class="fade" ${d(0.3 + i * 0.55)}>${sq(44, y - 10, 20, c.squares[i ? 2 : 3])}${text(86, y + 8, hash, 22, c.squares[3])}`
      + (head ? text(196, y + 8, head.trim(), 22, c.squares[3]) : '')
      + text(head ? 406 : 196, y + 8, cut(a.message, head ? 52 : 68), 22)
      + text(1240, y + 8, a.date, 20, c.muted, 'text-anchor="end"') + '</g>';
  });
  return { body, css: `.line{stroke-dasharray:100;animation:draw ${T}s infinite both}
@keyframes draw{0%{stroke-dashoffset:100;opacity:1}18%,87%{stroke-dashoffset:0;opacity:1}92%,100%{stroke-dashoffset:0;opacity:0}}` };
});

const tools = cfg.stack.slice(0, 16);
await card('stack', 1280, 40 + Math.ceil(tools.length / 8) * 160, 'Stack: ' + tools.join(', '), ({ c, text, sq }) => ({
  body: tools.map((slug, i) => {
    const x = 29 + (i % 8) * 154, y = 28 + Math.floor(i / 8) * 160;
    const ic = icon(slug, x + 48, y + 26, 48, c.text);
    return `<g class="flip" ${d(i * 0.12)}>${sq(x, y, 144, c.squares[0], 'opacity=".7"')}${ic.svg}${text(x + 72, y + 120, cut(ic.title, 12), 18, c.text, 'text-anchor="middle"')}</g>`;
  }).join(''),
}));

const stats = [['commits', data.commits], ['PRs', data.prs], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
await card('stats', 630, 420, 'Stats: ' + stats.map(([k, v]) => `${v} ${k}`).join(', '), (k) => {
  const { c, text, sq } = k;
  const max = Math.log(1 + Math.max(1, ...stats.map(s => s[1])));
  let body = text(28, 46, 'Stats', 28) + sampleTag(k, 602, 44) + text(28, 74, 'commits: past year', 18, c.muted);
  stats.forEach(([label, v], i) => {
    const x = 42 + i * 115, n = v ? Math.max(1, Math.round(Math.log(1 + v) / max * 9)) : 0;
    for (let j = 0; j < n; j++) body += sq(x + 29, 344 - j * 25, 22, c.squares[Math.min(4, 1 + Math.floor(j / 2))], `class="drop" ${d(i * 0.25 + j * 0.1)}`);
    if (!n) body += sq(x + 29, 344, 22, c.squares[0]);
    body += text(x + 40, (n ? 344 - (n - 1) * 25 : 344) - 14, v, 26, c.text, 'text-anchor="middle"')
      + text(x + 40, 396, label, 20, c.muted, 'text-anchor="middle"');
  });
  return { body };
});

const entries = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
const top = entries.slice(0, 5), other = entries.slice(5).reduce((n, e) => n + e[1], 0);
if (other) top.push(['Other', other]);
const sum = top.reduce((n, e) => n + e[1], 0) || 1;
// largest remainder, so the squares always total 100
const shares = top.map(([name, v]) => ({ name, exact: v / sum * 100, n: Math.floor(v / sum * 100) }));
const spare = top.length ? 100 - shares.reduce((n, s) => n + s.n, 0) : 0;
[...shares].sort((a, b) => (b.exact % 1) - (a.exact % 1)).slice(0, spare).forEach(s => s.n++);
await card('languages', 630, 420, 'Languages: ' + shares.map(s => `${s.name} ${s.n}%`).join(', '), (k) => {
  const { c, text, sq } = k;
  const tone = [c.squares[4], c.squares[3], c.squares[2], c.squares[1], c.muted, c.border];
  const cells = shares.flatMap((s, i) => Array(s.n).fill(tone[i]));
  let body = text(28, 46, 'Languages', 28) + sampleTag(k, 602, 44);
  for (let i = 0; i < 100; i++) {
    const x = 28 + (i % 10) * 32, y = 76 + Math.floor(i / 10) * 32;
    body += sq(x, y, 27, c.squares[0]) + (cells[i] ? sq(x, y, 27, cells[i], `class="pop" ${d(i * 0.025)}`) : '');
  }
  shares.forEach((s, i) => {
    body += sq(370, 90 + i * 50, 22, tone[i]) + text(404, 108 + i * 50, cut(s.name, 11), 21) + text(602, 108 + i * 50, s.n + '%', 18, c.muted, 'text-anchor="end"');
  });
  return { body };
});

const days = data.weeks.flat();
let best = { len: 0, end: -1 }, run = 0;
days.forEach((x, i) => { run = x.count ? run + 1 : 0; if (run > best.len) best = { len: run, end: i }; });
let i = days.length - 1, current = 0;
if (i >= 0 && !days[i].count) i--; // today isn't over yet
const curEnd = i;
while (i >= 0 && days[i].count) { current++; i--; }
const fmt = s => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const range = (len, end) => len ? `${fmt(days[end - len + 1].date)} – ${fmt(days[end].date)}` : 'none yet';
await card('streak', 1280, 300, `${data.total} contributions, current streak ${current} days, longest ${best.len} days`, (k) => {
  const { c, text, sq } = k;
  const weeks = data.weeks.slice(-53);
  let body = text(32, 46, 'The past year', 28) + sampleTag(k, 870, 44), idx = days.length - weeks.flat().length;
  const step = Math.min(.18, 4 / Math.max(1, best.len));
  weeks.forEach((w, x) => w.forEach(day => {
    const y = new Date(day.date + 'T00:00:00Z').getUTCDay(), px = 32 + x * 16, py = 80 + y * 16;
    body += sq(px, py, 13, c.squares[day.level], `class="pop" ${d(x * 0.02)}`);
    const n = idx - (best.end - best.len + 1);
    if (best.len && n >= 0 && n < best.len) body += sq(px, py, 13, c.squares[4], `stroke="${c.text}" stroke-width="1.5" class="pop" ${d(2 + n * step)}`);
    idx++;
  }));
  body += text(32, 240, 'Outlined squares: longest streak', 18, c.muted);
  [[data.total, 'total contributions', weeks.length ? `${fmt(days[0].date)} – ${fmt(days.at(-1).date)}` : ''],
   [current, 'current streak, days', range(current, curEnd)],
   [best.len, 'longest streak, days', range(best.len, best.end)]].forEach(([v, label, when], j) => {
    const y = 66 + j * 80;
    body += `<g class="fade" ${d(0.5 + j * 0.3)}>${text(910, y, v, 34, c.squares[3])}${text(1010, y - 12, label, 18)}${text(1010, y + 14, when, 16, c.muted)}</g>`;
  });
  return { body };
});

await card('projects-heading', 1280, 90, 'Projects', ({ c, text, sq }) => ({
  body: [1, 2, 3, 4].map(n => sq(32 + (n - 1) * 28, 34, 22, c.squares[n], `class="pop" ${d(n * 0.15)}`)).join('') + text(160, 56, 'Projects', 30),
}));

const dot = c => ({ TypeScript: c.squares[3], JavaScript: c.squares[2], Python: c.squares[4] });
for (const [n, p] of cfg.projects.slice(0, 4).entries()) {
  await card(`project-${n + 1}`, 630, 300, `${p.repo}: ${p.description}`, ({ c, text, sq }) => {
    let body = [0, 1, 2].map(i => sq(540 + i * 22, 28, 18, c.squares[i + 1], `class="pop" ${d(i * 0.15)}`)).join('')
      + text(30, 58, cut(p.repo, 24), 32);
    wrap(p.description, 39).slice(0, 3).forEach((line, i) => body += `<g class="fade" ${d(0.3 + i * 0.2)}>${text(30, 110 + i * 34, line, 23, c.muted)}</g>`);
    body += sq(30, 219, 18, dot(c)[p.language] ?? c.squares[2], `class="pop" ${d(0.9)}`) + text(58, 235, p.language, 20);
    let x = 30;
    p.tags.slice(0, 3).forEach((t, i) => {
      const w = t.length * 11.4 + 24;
      body += `<g class="pop" ${d(1.1 + i * 0.15)}><rect x="${r2(x)}" y="252" width="${r2(w)}" height="34" rx="6" fill="${c.squares[0]}"/>${text(x + 12, 275, t, 19)}</g>`;
      x += w + 10;
    });
    return { body };
  });
}

for (const [n, l] of cfg.links.slice(0, 4).entries()) {
  await card(`link-${n + 1}`, 300, 90, l.label, ({ c, text }) => ({
    body: `<g class="pop" ${d(n * 0.2)}>${icon(l.icon, 36, 27, 36, c.squares[3]).svg}</g><g class="fade" ${d(n * 0.2 + 0.2)}>${text(92, 55, l.label, 30)}</g>`,
  }));
}

await card('footer', 1280, 150, 'git push origin main: Everything up-to-date', ({ c, text, sq }) => ({
  body: `<g class="fade" ${d(0)}>${text(40, 48, '$ git push origin main', 24)}</g>`
    + Array.from({ length: 50 }, (_, i) => sq(40 + i * 24, 68, 20, c.squares[0]) + sq(40 + i * 24, 68, 20, c.squares[3], `class="pop" ${d(0.4 + i * 0.05)}`)).join('')
    + `<g class="fade" ${d(3.1)}>${text(40, 126, 'Everything up-to-date', 22, c.muted)}</g>`,
}));

const pic = (file, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${file}-dark.svg"><img src="profile/cards/${file}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
const linked = (url, html) => `<a href="${esc(url)}">${html}</a>`;
const readme = [
  pic('header', `${cfg.fullName}: ${cfg.role}`, '100%'),
  pic('about', 'About me: ' + cfg.about.map(a => `${a.message} (${a.date})`).join('; '), '100%'),
  pic('stack', 'Tech stack: ' + tools.map(s => icon(s, 0, 0, 1, '#000').title).join(', '), '100%'),
  pic('stats', `${sample ? 'Sample data. ' : ''}` + stats.map(([k, v]) => `${v} ${k}`).join(', '), '49%') + '\n' +
    pic('languages', `${sample ? 'Sample data. ' : ''}Languages: ` + shares.map(s => `${s.name} ${s.n}%`).join(', '), '49%'),
  pic('streak', `${sample ? 'Sample data. ' : ''}${data.total} contributions, current streak ${current} days, longest streak ${best.len} days`, '100%'),
  pic('projects-heading', 'Projects', '100%'),
  ...[0, 2].map(a => cfg.projects.slice(a, a + 2).map((p, i) => linked(p.url, pic(`project-${a + i + 1}`, `${p.repo}: ${p.description}`, '49%'))).join('\n')),
  cfg.links.slice(0, 4).map((l, n) => linked(l.url, pic(`link-${n + 1}`, l.label, '23%'))).join('\n'),
  pic('footer', 'git push origin main: Everything up-to-date', '100%'),
].map(s => `<p align="center">\n${s}\n</p>`).join('\n');
await writeFile(new URL('../README.md', here), readme + '\n');
console.log(`Rendered cards and README.md${sample ? ' with SAMPLE data' : ''}`);
