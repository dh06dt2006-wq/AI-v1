{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('kt.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kt.' + k, JSON.stringify(v)); } catch {} }
};
const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const DAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const WEEK = ['vu-lan', 'toi', 'cau-an', 'sam-hoi', 'phap-cu', 'toi', 'dia-tang'];
const KIND = { hanviet: 'Phiên âm Hán Việt kèm nghĩa', chu: 'Thần chú, âm Hán Việt', dich: 'Bản dịch nghĩa', tomluoc: 'Bản tóm lược, không phải toàn văn', soanmoi: 'Văn soạn mới' };
let texts, rites, T, R;

// Chọn thời khóa chính theo ngày âm lịch, nếu không có gì đặc biệt thì theo thứ.
function plan(d) {
  const l = lunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
  const tag = `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}`;
  if (l.month === 7 && !l.leap && l.day === 15) return { l, tag, id: 'vu-lan', why: 'Rằm tháng Bảy, ngày Vu Lan báo hiếu.' };
  if (l.day === 14 || l.day === l.length) return { l, tag, id: 'sam-hoi', why: `Hôm nay ${l.day} âm lịch, ngày sám hối.` };
  if (l.day === 1 || l.day === 15) return { l, tag, id: 'cau-an', why: l.day === 1 ? 'Mùng một, tụng Phổ Môn cầu an.' : 'Ngày rằm, tụng Phổ Môn cầu an.' };
  return { l, tag, id: WEEK[d.getDay()], why: '' };
}

/* Âm thanh tạo tại chỗ, không cần tệp */
let ac;
function tone(parts, dur) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const t = ac.currentTime;
    for (const [f, g, k] of parts) {
      const o = ac.createOscillator(), v = ac.createGain();
      o.frequency.value = f; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur * k);
      o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur * k);
    }
  } catch {}
}
const bell = () => tone([[196, .3, 1], [392.6, .16, .8], [587, .1, .55], [823, .06, .35], [1180, .03, .2]], 7);
const wood = () => tone([[330, .5, 1], [520, .2, .6], [890, .08, .3]], .14);

function home() {
  const now = new Date(), p = plan(now), log = store.get('log', {}), did = log[key(now)] || [];
  $('date').textContent = `${DAYS[now.getDay()]}, ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}, âm lịch ${p.tag}`;
  $('why').textContent = p.why || R[p.id].about;
  $('today').innerHTML = [p.id, 'sang', 'ngan'].map(id =>
    `<a href="#nghi-${id}" class="${did.includes(id) ? 'done' : ''}">${esc(R[id].title)}<small>khoảng ${R[id].minutes} phút</small></a>`).join('');

  const verses = T['phap-cu'].blocks.filter(b => /^\(\d+\)/.test(b.p || ''));
  const v = verses[Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5) % verses.length].p.match(/^\((\d+)\) ([\s\S]*)/);
  $('verse').textContent = v[2]; $('versesrc').textContent = `Kinh Pháp Cú, kệ ${v[1]}`;

  $('week').innerHTML = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i), q = plan(d);
    return `<li><a href="#nghi-${q.id}" class="${i ? '' : 'now'} ${q.why ? 'sp' : ''}"><span>${i ? DAYS[d.getDay()] : 'Hôm nay'}</span><span>${esc(R[q.id].title)}</span><small>${q.tag} ÂL</small></a></li>`;
  }).join('');

  let n = 0;
  $('log').innerHTML = Array.from({ length: 28 }, (_, i) => {
    const d = addDays(now, i - 27), on = !!log[key(d)]?.length; n += on;
    return `<i class="${on ? 'on' : ''}" title="${d.getDate()}/${d.getMonth() + 1}"></i>`;
  }).join('');
  $('logtext').textContent = n ? `Đã tụng ${n} ngày trong 28 ngày.` : 'Bấm “Hoàn mãn” cuối mỗi nghi thức để ghi một cánh sen.';
}

function count() {
  const n = store.get('bead', 0);
  $('n').textContent = n;
  $('round').textContent = `${Math.floor(n / 108)} tràng, lẻ ${n % 108} trên 108`;
}

function list() {
  const q = plain($('q').value.trim());
  if (!q) {
    const order = ['Kinh tụng', 'Kinh lớn', 'Kinh ngắn', 'Thần chú', 'Sám hối', 'Niệm Phật', 'Mở đầu', 'Kết thúc'];
    $('list').innerHTML = order.map(g => `<h3>${g}</h3>` + texts.filter(t => t.group === g).map(t =>
      `<a href="#kinh-${t.id}"><b>${esc(t.title)}</b><small>${esc(t.about || KIND[t.kind])}</small></a>`).join('')).join('');
    return;
  }
  const hits = [];
  for (const t of texts) {
    let cut = '';
    for (const b of t.blocks) for (const raw of [b.p, b.v, b.h]) {
      if (cut || !raw) continue;
      const s = raw.replace(/\n/g, ' ').normalize('NFC'), i = plain(s).indexOf(q); // bỏ dấu giữ nguyên độ dài chuỗi NFC
      if (i >= 0) cut = (i > 40 ? '…' : '') + esc(s.slice(Math.max(0, i - 40), i)) + `<mark>${esc(s.slice(i, i + q.length))}</mark>` + esc(s.slice(i + q.length, i + q.length + 70)) + '…';
    }
    const name = plain(t.title).includes(q);
    if (name || cut) hits.push([name, `<a href="#kinh-${t.id}"><b>${esc(t.title)}</b><small>${cut || esc(t.about || KIND[t.kind])}</small></a>`]);
  }
  $('list').innerHTML = hits.sort((a, b) => b[0] - a[0]).map(h => h[1]).join('') || '<p class="sub">Không tìm thấy. Thử từ ngắn hơn.</p>';
}

const BELL = '<button class="bell" aria-label="Thỉnh chuông"><svg viewBox="0 0 24 24" fill="#3b2a00" aria-hidden="true"><path d="M3 9h18c0 6-3 10-9 10S3 15 3 9z"/><path d="M8 20h8v2H8zM3 6h18v2H3z"/></svg></button>';
const line = s => esc(s).replace(/\s*\(o\)/g, BELL);
const body = t => t.blocks.map(b => b.h ? `<h3>${esc(b.h)}</h3>` : b.n ? `<p class="n">${esc(b.n)}</p>` :
  `<p class="p">${line(b.p)}</p>${b.v ? `<p class="v">${line(b.v)}</p>` : ''}`).join('');
const src = t => `<p class="src">${KIND[t.kind]}. ${esc(t.source)}.${t.checked ? ` ${esc(t.checked)}.` : ''}</p>`;

function read(kind, id) {
  const r = kind === 'nghi' ? R[id] : null, t = r ? null : T[id];
  $('art').innerHTML = r
    ? `<header><h1>${esc(r.title)}</h1><p>${esc(r.about)} Khoảng ${r.minutes} phút.</p><ul class="toc">${r.items.map((i, k) => `<li><a href="#" data-to="${k}">${esc(T[i].title)}</a></li>`).join('')}</ul></header>`
      + r.items.map((i, k) => `<section style="padding:0"><h2 id="s${k}">${esc(T[i].title)}</h2>${src(T[i])}${body(T[i])}</section>`).join('')
      + `<div class="end"><button id="done">Hoàn mãn</button><p id="donetext">Ghi thời khóa này vào hôm nay.</p></div>`
    : `<header><h1>${esc(t.title)}</h1>${t.about ? `<p>${esc(t.about)}</p>` : ''}${src(t)}</header>${body(t)}`;
  if (r) $('done').onclick = () => {
    const log = store.get('log', {}), k = key(new Date());
    log[k] = [...new Set([...(log[k] || []), id])]; store.set('log', log);
    bell(); stop(); $('done').disabled = true; $('done').textContent = 'Đã ghi'; $('donetext').textContent = 'Nguyện đem công đức này hướng về khắp tất cả.';
  };
}

/* Tự cuộn, giữ màn hình sáng khi thiết bị cho phép */
let raf = 0, lock;
function stop() { cancelAnimationFrame(raf); raf = 0; lock?.release?.().catch(() => {}); lock = null; $('auto').setAttribute('aria-pressed', 'false'); $('spwrap').hidden = true; }
function start() {
  $('auto').setAttribute('aria-pressed', 'true'); $('spwrap').hidden = false;
  navigator.wakeLock?.request('screen').then(l => raf ? lock = l : l.release()).catch(() => {});
  let y = scrollY, last = performance.now();
  const step = t => {
    if (Math.abs(scrollY - y) > 3) y = scrollY; // người đọc tự kéo
    y += Math.min(t - last, 100) / 1000 * $('speed').value * 5; last = t;
    scrollTo(0, y);
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 1) return stop();
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

let homeY = 0, view = 'home';
function route() {
  const [, kind, id] = location.hash.match(/^#(kinh|nghi)-([a-z-]+)$/) || [];
  const ok = kind && (kind === 'nghi' ? R : T)[id];
  stop();
  if (view === 'home' && ok) homeY = lastY;
  $('home').hidden = !!ok; $('reader').hidden = !ok;
  if (ok) { read(kind, id); scrollTo(0, 0); view = 'reader'; }
  else { home(); if (view !== 'home') scrollTo(0, homeY); view = 'home'; }
  document.title = ok ? ok.title : 'Thư viện kinh tụng';
}
let lastY = 0;
addEventListener('scroll', () => { if (view === 'home' && !$('home').hidden) lastY = scrollY; }, { passive: true });

let fs = store.get('fs', 19);
const size = d => { fs = Math.min(34, Math.max(15, fs + d)); $('art').style.setProperty('--fs', fs + 'px'); store.set('fs', fs); };
const mean = on => { $('art').classList.toggle('nomean', !on); $('mean').setAttribute('aria-pressed', on); store.set('mean', on); };
let mo = store.get('mo', true);
const setMo = () => $('mo').setAttribute('aria-pressed', mo);

$('less').onclick = () => size(-2); $('more').onclick = () => size(2);
$('mean').onclick = () => mean($('mean').getAttribute('aria-pressed') !== 'true');
$('auto').onclick = () => raf ? stop() : start();
$('speed').value = store.get('speed', 4); $('speed').oninput = e => store.set('speed', +e.target.value);
$('bead').onclick = () => { const n = store.get('bead', 0) + 1; store.set('bead', n); count(); if (n % 108 === 0) bell(); else if (mo) wood(); };
$('undo').onclick = () => { store.set('bead', Math.max(0, store.get('bead', 0) - 1)); count(); };
$('zero').onclick = () => { store.set('bead', 0); count(); };
$('mo').onclick = () => { mo = !mo; store.set('mo', mo); setMo(); };
$('q').oninput = list;
$('art').addEventListener('click', e => {
  if (e.target.closest('.bell')) bell();
  const to = e.target.closest('[data-to]');
  if (to) { e.preventDefault(); $('s' + to.dataset.to).scrollIntoView(); }
});

fetch('data.json').then(r => r.json()).then(d => {
  ({ texts, rites } = d);
  T = Object.fromEntries(texts.map(t => [t.id, t])); R = Object.fromEntries(rites.map(r => [r.id, r]));
  $('rites').innerHTML = rites.map(r => `<a href="#nghi-${r.id}"><h3>${esc(r.title)}</h3><p>${esc(r.about)}</p><small>${r.items.length} phần, khoảng ${r.minutes} phút</small></a>`).join('');
  size(0); mean(store.get('mean', true)); setMo(); count(); list(); route();
  addEventListener('hashchange', route);
  // Mở lại vào ngày hôm sau thì cập nhật ngày mới
  addEventListener('visibilitychange', () => { if (!document.hidden && !$('home').hidden) home(); });
}).catch(() => { $('why').textContent = 'Không tải được dữ liệu kinh. Xin tải lại trang.'; });

if ('serviceWorker' in navigator && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
