// Gom content/ thành site/data.json và kiểm tra lỗi dữ liệu. Chạy: node scripts/build.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KINDS = ['hanviet', 'chu', 'dich', 'tomluoc', 'soanmoi'];
const fail = m => { throw new Error(m); };

function parse(raw, file) {
  const m = raw.trim().match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) || fail(`${file}: thiếu phần đầu ---`);
  const t = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    t[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const k of ['id', 'title', 'group', 'source', 'kind']) if (!t[k]) fail(`${file}: thiếu "${k}"`);
  if (!KINDS.includes(t.kind)) fail(`${t.id}: kind lạ "${t.kind}"`);
  t.full = t.full === 'true';
  t.chapters = t.chapters === 'true';
  t.blocks = m[2].trim().split(/\n\s*\n/).map(b => {
    if (b.startsWith('## ')) return { h: b.slice(3) };
    if (b.startsWith('> ')) return { n: b.slice(2) };
    const [p, nghia] = b.split(/\n= /);
    return nghia ? { p, v: nghia } : { p };
  });
  if (t.chapters && !t.blocks[0].h) fail(`${t.id}: bài chia phẩm phải mở đầu bằng "## "`);
  return t;
}

const texts = [];
for (const dir of ['kinh', 'nghi-thuc'])
  for (const f of readdirSync(join(root, 'content', dir)).filter(f => f.endsWith('.md')).sort())
    for (let part of readFileSync(join(root, 'content', dir, f), 'utf8').normalize('NFC').split(/\n===\n/)) {
      // Kinh rất dài: thư mục content/kinh/<id>/ chứa mỗi phẩm một tệp, nối vào theo thứ tự tên
      const more = join(root, 'content', dir, part.match(/^id: (.+)$/m)?.[1].trim() ?? '');
      if (part.includes('chapters: true') && existsSync(more))
        part = [part, ...readdirSync(more).sort().map(x => readFileSync(join(more, x), 'utf8').normalize('NFC'))].join('\n\n');
      texts.push(parse(part, f));
    }

const ids = new Set();
for (const t of texts) ids.has(t.id) ? fail(`trùng id ${t.id}`) : ids.add(t.id);
const rites = JSON.parse(readFileSync(join(root, 'content/nghi-thuc.json'), 'utf8'));
for (const r of rites) for (const i of r.items) ids.has(i) || fail(`nghi thức ${r.id}: không có bài ${i}`);

// Tiếng tụng: mỗi phần là [tệp, giây bắt đầu, giây kết thúc]
const audio = JSON.parse(readFileSync(join(root, 'content/am-thanh.json'), 'utf8'));
for (const [id, a] of Object.entries(audio.texts)) {
  const t = texts.find(t => t.id === id) || fail(`âm thanh: không có bài ${id}`);
  if (t.chapters !== !!a.chapters || (a.chapters && a.chapters.length !== t.blocks.filter(b => b.h).length)) fail(`âm thanh ${id}: số phẩm không khớp`);
  for (const [f, from, to] of a.chapters ? a.chapters.flat() : a.parts) if (!audio.sizes[f] || !(from >= 0 && to > from)) fail(`âm thanh ${id}: tệp chưa có dung lượng hoặc mốc thời gian sai`);
}

writeFileSync(join(root, 'site/data.json'), JSON.stringify({ texts, rites, audio }));
console.log(`${texts.length} bài, ${rites.length} nghi thức, ${Object.keys(audio.texts).length} bài có tiếng tụng → site/data.json`);
