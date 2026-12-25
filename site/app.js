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
const GROUPS = ['Kinh tụng', 'Kinh lớn', 'Kinh ngắn', 'Thần chú', 'Sám hối', 'Niệm Phật', 'Mở đầu', 'Kết thúc'];
const KIND = { hanviet: 'Phiên âm Hán Việt kèm nghĩa', chu: 'Thần chú, âm Hán Việt', dich: 'Bản dịch nghĩa', tomluoc: 'Bản tóm lược, không phải toàn văn', soanmoi: 'Văn soạn mới' };
const ART = /claude/.test(location.hostname); // khung artifact: không tải tệp, không service worker
let texts, rites, audio, T, R;

// Ngày vía theo âm lịch. Ngày 30 của tháng thiếu tính vào ngày cuối tháng.
const FEAST = {
  '1/1': ['Mùng một Tết, vía Phật Di Lặc'], '8/2': ['Phật Thích Ca xuất gia'], '15/2': ['Phật Thích Ca nhập Niết-bàn'],
  '19/2': ['Vía Bồ-tát Quán Thế Âm đản sinh', 'pho-mon'], '21/2': ['Vía Bồ-tát Phổ Hiền'], '4/4': ['Vía Bồ-tát Văn Thù'],
  '15/4': ['Lễ Phật Đản'], '19/6': ['Vía Bồ-tát Quán Thế Âm thành đạo', 'pho-mon'], '13/7': ['Vía Bồ-tát Đại Thế Chí'],
  '15/7': ['Rằm tháng Bảy, ngày Vu Lan báo hiếu', 'vu-lan'], '30/7': ['Vía Bồ-tát Địa Tạng', 'dia-tang'],
  '19/9': ['Vía Bồ-tát Quán Thế Âm xuất gia', 'pho-mon'], '30/9': ['Vía Phật Dược Sư', 'duoc-su'],
  '17/11': ['Vía Phật A Di Đà', 'toi'], '8/12': ['Phật Thích Ca thành đạo']
};
const TRAI = [1, 8, 14, 15, 18, 23, 24, 28, 29, 30];

// Chọn thời khóa chính: ngày vía, rồi ngày sám hối và sóc vọng, rồi lịch tuần.
function plan(d) {
  const l = lunar(d.getDate(), d.getMonth() + 1, d.getFullYear()), last = l.day === l.length;
  const tag = `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}`;
  const f = l.leap ? null : FEAST[`${l.day}/${l.month}`] || (last && FEAST[`30/${l.month}`]) || null;
  const mine = store.get('week', WEEK)[d.getDay()];
  let id = R[mine] ? mine : WEEK[d.getDay()], why = '';
  if (l.day === 14 || last) { id = 'sam-hoi'; why = `Ngày ${l.day} âm lịch, ngày sám hối.`; }
  else if (l.day === 1 || l.day === 15) { id = 'cau-an'; why = l.day === 1 ? 'Mùng một, tụng Phổ Môn cầu an.' : 'Ngày rằm, tụng Phổ Môn cầu an.'; }
  if (f) { id = f[1] || id; why = f[1] || !why ? f[0] + '.' : `${f[0]}. ${why}`; }
  return { l, tag, id, why, feast: !!f };
}

/* Kinh dài chia phẩm. Chỉ số khối giữ theo toàn bài để tìm kiếm và đọc tiếp đúng chỗ. */
const words = bs => bs.reduce((n, b) => n + (b.p ? b.p.split(/\s+/).length : 0), 0);
const mins = bs => Math.max(1, Math.round(words(bs) / 120));
function chaps(t) {
  if (!t.chapters) return null;
  if (!t.ch) {
    t.ch = [];
    t.blocks.forEach((b, i) => b.h ? t.ch.push({ h: b.h, from: i, to: i + 1 }) : t.ch.at(-1).to = i + 1);
    for (const c of t.ch) { c.blocks = t.blocks.slice(c.from, c.to); c.sum = c.blocks[1]?.n || ''; }
  }
  return t.ch;
}
const chapOf = (t, i) => chaps(t).findIndex(c => i >= c.from && i < c.to) + 1;
const turn = id => Math.min(store.get('turn', {})[id] || 1, chaps(T[id]).length);
const setTurn = (id, n) => store.set('turn', { ...store.get('turn', {}), [id]: n > chaps(T[id]).length ? 1 : n });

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

/* Tiếng tụng: phát thẳng từ Internet Archive, mỗi bài là một hoặc vài đoạn [tệp, từ giây, đến giây] */
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const track = (id, n) => { const a = audio.texts[id]; return a ? (a.chapters ? a.chapters[n - 1] : a.parts) || null : null; };
const total = ps => ps.reduce((s, p) => s + p[2] - p[1], 0);
const mb = n => n < 1e6 ? 'dưới 1 MB' : `${Math.round(n / 1e6)} MB`;
const long = t => t < 60 ? `${Math.round(t)} giây` : `${Math.round(t / 60)} phút`;

/* Tệp trên máy, giữ trong IndexedDB: "tep:bai-n" là tệp người dùng chọn, "mp3:ten" là bản đã tải về */
let db = null; const disk = new Map(), getting = new Map();
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const openDisk = async () => {
  if (ART || !window.indexedDB) return;
  try {
    const r = indexedDB.open('kinh-tung', 1); r.onupgradeneeded = () => r.result.createObjectStore('tep', { keyPath: 'key' });
    const d = await Promise.race([ask(r), new Promise((_, no) => setTimeout(no, 3000))]);
    for (const f of await ask(d.transaction('tep').objectStore('tep').getAll())) disk.set(f.key, f);
    db = d;
  } catch {}
};
const write = fn => new Promise((ok, no) => { const t = db.transaction('tep', 'readwrite'); fn(t.objectStore('tep')); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
async function keep(f) { navigator.storage?.persist?.().catch(() => {}); await write(s => s.put(f)); toss(f.key); disk.set(f.key, f); }
function toss(key) { const f = disk.get(key); if (now && f?.url && au.dataset.url === f.url) shut(); if (f?.url) URL.revokeObjectURL(f.url); disk.delete(key); }
async function drop(key) { await write(s => s.delete(key)); toss(key); }
const link = f => f.url ||= URL.createObjectURL(f.blob);
const why = e => e?.name === 'QuotaExceededError' ? 'Máy không còn đủ chỗ trống.' : 'Chưa lưu được vào máy. Xin thử lại.';
const mine1 = (id, n) => `tep:${id}-${n}`;
const lacks = ps => [...new Set(ps.map(p => p[0]))].filter(f => !disk.has('mp3:' + f));

function measure(blob) { // độ dài tệp; bản ghi của trình duyệt có thể chưa ghi sẵn độ dài
  return new Promise((ok, no) => {
    const a = new Audio(), u = URL.createObjectURL(blob), end = f => { clearTimeout(t); a.removeAttribute('src'); URL.revokeObjectURL(u); f(); };
    const t = setTimeout(() => end(no), 15000), see = () => { if (Number.isFinite(a.duration) && a.duration > 0) { const d = a.duration; end(() => ok(d)); } else a.currentTime = 1e7; };
    a.onloadedmetadata = see; a.ondurationchange = () => Number.isFinite(a.duration) && see(); a.onerror = () => end(no); a.preload = 'metadata'; a.src = u;
  });
}
async function pick(id, n, file) {
  let dur; try { dur = await measure(file); } catch { return 'Máy không đọc được tệp này. Xin chọn tệp âm thanh khác, ví dụ MP3 hoặc M4A.'; }
  try { await keep({ key: mine1(id, n), blob: file, name: file.name, dur }); } catch (e) { return why(e); }
  return 'Đã lưu tệp vào máy này.';
}
async function fetchAll(id, n, tell) {
  const need = lacks(track(id, n)), all = need.reduce((s, f) => s + audio.sizes[f], 0); let got = 0;
  try {
    for (const f of need) {
      const r = await fetch(audio.base + f); if (!r.ok) throw 0;
      const rd = r.body.getReader(), bits = []; let len = 0;
      for (let x; !(x = await rd.read()).done;) { bits.push(x.value); len += x.value.length; tell(`Đang tải ${Math.min(99, Math.floor((got + len) / all * 100))}%. Xin giữ trang này mở.`); }
      if (len !== audio.sizes[f]) throw 0;
      got += len; await keep({ key: 'mp3:' + f, blob: new Blob(bits, { type: 'audio/mpeg' }), name: f });
    }
    return 'Đã tải xong, nghe được khi mất mạng.';
  } catch (e) { return e?.name ? (e.name === 'TypeError' ? 'Mất kết nối khi đang tải. Xin thử lại.' : why(e)) : 'Tải chưa trọn. Xin thử lại.'; }
}

// full: ở trang đọc bài thì có thêm phần tệp trên máy
const listen = (id, n = 0, full = false) => {
  const ps = track(id, n), own = disk.get(mine1(id, n)), a = audio.texts[id];
  if (!ps && !own && !full && !TTS) return '';
  const at = `data-id="${id}" data-n="${n}"`, busy = getting.get(`${id}-${n}`), miss = ps ? lacks(ps) : [];
  return `<div class="listen" ${at}>`
    + (own ? `<button data-play="own" ${at}>Nghe tệp của bạn, ${long(own.dur)}</button>` : '')
    + (ps && (!own || full) ? (ART ? `<a class="btn" href="${audio.page}" target="_blank" rel="noopener">Nghe tụng trên Internet Archive</a>`
      : `<button data-play="mau" ${at}>Nghe tụng${a.title ? ' ' + a.title : ''}, ${long(total(ps))}</button>`)
      + `<p class="src">${a.note ? a.note + ' ' : ''}${esc(audio.by)}. <a href="${audio.page}" target="_blank" rel="noopener">Nguồn</a>, giấy phép <a href="${audio.licenseUrl}" target="_blank" rel="noopener">${audio.license}</a>.</p>` : '')
    + (TTS && (full || !(ps || own)) ? `<button class="tts" data-play="may" ${at}>Nghe máy đọc</button>` : '')
    + (full && db ? `<details${busy ? ' open' : ''}><summary>Tệp trên máy</summary>`
      + (ps ? miss.length ? `<button data-get${busy ? ' disabled' : ''}>Tải bản tụng về máy, ${mb(miss.reduce((s, f) => s + audio.sizes[f], 0))}</button>` : '<p>Bản tụng đã ở trên máy, nghe được khi mất mạng.</p>' : '')
      + (own ? `<p>Tệp của bạn: ${esc(own.name)}</p>` : '')
      + `<div class="row l"><label class="btn file">${own ? 'Đổi tệp khác' : 'Chọn tệp tụng của bạn'}<input type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav"></label>${own ? '<button data-drop>Bỏ tệp này</button>' : ''}</div>`
      + `<p class="src">Tệp bạn chọn chỉ lưu trên máy này, không gửi đi đâu.</p><p class="note" role="status">${esc(busy || '')}</p></details>` : '')
    + '</div>';
};
const box = (id, n) => $('art').querySelector(`.listen[data-id="${id}"][data-n="${n}"]`);
function redraw(id, n, msg) {
  const el = box(id, n); if (!el || !el.querySelector('details')) return;
  el.outerHTML = listen(id, n, true); const d = box(id, n).querySelector('details'); d.open = true; d.querySelector('.note').textContent = msg;
}
async function get(id, n) {
  const k = `${id}-${n}`; if (getting.has(k)) return;
  const tell = m => { getting.set(k, m); const p = box(id, n)?.querySelector('.note'); if (p && p.textContent !== m) p.textContent = m; };
  getting.set(k, 'Đang tải…'); redraw(id, n, 'Đang tải…');
  const m = await fetchAll(id, n, tell); getting.delete(k); redraw(id, n, m);
}
function shelf() { // danh sách tệp trên máy ở trang Thời khóa riêng
  $('disk').hidden = !db; if (!db) return;
  const fs = [...disk.values()], label = f => {
    if (f.key.startsWith('mp3:')) return 'Bản tụng tải về: ' + f.name.replace(/\.mp3$/, '').replace(/\./g, ' ');
    const [, id, n] = f.key.match(/^tep:(.+)-(\d+)$/); return `${T[id] ? T[id].title : id}${+n && T[id] ? ', ' + (chaps(T[id])[n - 1]?.h || '') : ''}: ${f.name}`;
  };
  $('files').innerHTML = fs.map(f => `<li><span>${esc(label(f))}, ${mb(f.blob.size)}</span><button data-key="${esc(f.key)}">Xóa</button></li>`).join('') || '<li class="sub">Chưa có tệp nào. Mở một bài rồi chọn mục Tệp trên máy.</li>';
  $('disksum').textContent = fs.length ? `Tổng cộng ${mb(fs.reduce((s, f) => s + f.blob.size, 0))}. Phần sao lưu bên dưới không gồm các tệp này.` : '';
}
/* Máy đọc: dùng giọng tiếng Việt có sẵn trên thiết bị, đọc đúng lời trên trang, từng câu một */
const TTS = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let rd = null, awake = null; // rd: { list: [{ b, s }], i, on, root, turn }
const viet = () => { const v = speechSynthesis.getVoices().filter(v => /^vi\b/i.test(v.lang.replace('_', '-'))); return v.find(x => x.localService) || v[0]; };
const voices = () => new Promise(ok => { if (speechSynthesis.getVoices().length) return ok(); const t = setTimeout(ok, 1500); speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); ok(); }, { once: true }); });
const speakable = s => s.replace(/\([^)]*(?:lần|lạy|hơi)[^)]*\)|\(o\)/g, '').replace(/^\((\d+)\)/, 'Kệ $1.').replace(/[“”"]/g, '');
function cut(s) { // câu ngắn, vì nhiều máy ngắt giữa chừng khi câu quá dài
  const out = [];
  for (const line of speakable(s).split(/\n|(?<=[.!?:;…])\s+/)) {
    let w = '';
    for (const x of line.trim().split(/\s+/)) { if (w && (w + ' ' + x).length > 180 || w.length > 90 && /,$/.test(w)) { out.push(w); w = ''; } w += (w ? ' ' : '') + x; }
    if (/[\p{L}\d]/u.test(w)) out.push(w);
  }
  return out;
}
const hush = () => { rd.turn++; rd.on = false; speechSynthesis.cancel(); awake?.release?.().catch(() => {}); awake = null; };
const mark = b => {
  const old = $('art').querySelector('.read'); old?.classList.remove('read');
  const el = b === null || !rd?.root.isConnected ? null : [...rd.root.querySelectorAll('[data-b]')].find(e => e.dataset.b.split('.').pop() === String(b));
  if (!el || el === old) { el?.classList.add('read'); return; }
  el.classList.add('read');
  const r = el.getBoundingClientRect(), seen = !old || (q => q.bottom > 60 && q.top < innerHeight)(old.getBoundingClientRect());
  if (seen && !raf && (r.top < 70 || r.bottom > innerHeight - 130)) el.scrollIntoView({ block: r.height > innerHeight - 220 ? 'start' : 'center' }); // người đọc đã kéo đi chỗ khác thì thôi
};
function show() {
  if (!rd) return;
  $('pplay').textContent = rd.on ? 'Dừng' : 'Phát'; $('ptime').textContent = `Câu ${rd.i + 1}/${rd.list.length}`;
  if (!rd.drag) $('pseek').value = rd.i; $('pseek').setAttribute('aria-valuetext', $('ptime').textContent);
}
function utter() {
  const me = ++rd.turn, x = rd.list[rd.i], u = new SpeechSynthesisUtterance(x.s), v = rd.voice; rd.on = true;
  u.voice = v; u.lang = v.lang; u.rate = .85;
  u.onend = () => { if (rd?.turn !== me) return; if (rd.i < rd.list.length - 1) { rd.i++; utter(); } else { hush(); rd.i = 0; mark(null); show(); say('Đã hết bài.'); } };
  u.onerror = () => { if (rd?.turn !== me) return; hush(); show(); say('Máy ngừng đọc. Bấm Phát để đọc tiếp.'); };
  rd.u = u; // giữ tham chiếu, nếu không vài trình duyệt không báo khi đọc xong
  speechSynthesis.speak(u); mark(x.b); show();
}
function resume() { say(''); speechSynthesis.cancel(); navigator.wakeLock?.request('screen').then(l => rd?.on ? awake = l : l.release()).catch(() => {}); utter(); }
async function recite(id, n, root) {
  if (now || rd) shut();
  const t = T[id], c = n ? chaps(t)[n - 1] : { blocks: t.blocks, from: 0 };
  const list = c.blocks.flatMap((b, i) => cut(b.h ? b.h + '.' : b.p || '').map(s => ({ b: c.from + i, s })));
  const my = rd = { list, i: 0, on: false, root, turn: 0 };
  $('ptitle').textContent = 'Máy đọc: ' + t.title + (n ? ', ' + c.h : ''); $('pseek').max = list.length - 1; $('player').hidden = false; document.body.classList.add('playing');
  say(''); show();
  if (!viet()) await voices();
  if (rd !== my) return;
  if (!(rd.voice = viet())) { say('Máy này chưa có giọng đọc tiếng Việt. Xin thêm giọng tiếng Việt trong phần cài đặt đọc văn bản của máy, rồi mở lại trang.'); return; }
  resume();
}

let au, now = null; // now: { id, n, ps, k } với k là đoạn đang phát
const before = () => total(now.ps.slice(0, now.k));
const say = m => { $('pmsg').textContent = m; $('pmsg').hidden = !m; };
function paint() {
  if (!now) return;
  const on = !au.paused, at = before() + Math.max(0, (now.want ?? au.currentTime) - now.ps[now.k][1]);
  $('pplay').textContent = on ? 'Dừng' : 'Phát';
  if (now.want == null) now.pos = au.currentTime;
  if (now.drag) return;
  $('pseek').value = at; $('ptime').textContent = `${clock(at)} / ${clock(total(now.ps))}`;
  $('pseek').setAttribute('aria-valuetext', $('ptime').textContent);
}
function part(k, sec, go = true) {
  const p = now.ps[k], f = disk.get(p[0]) || disk.get('mp3:' + p[0]), url = f ? link(f) : audio.base + p[0]; now.k = k; now.want = sec; say('');
  if (au.dataset.url !== url || au.error) { au.dataset.url = url; au.src = `${url}#t=${sec}`; }
  else if (au.readyState) { au.currentTime = sec; now.want = null; }
  if (go) au.play().catch(e => { if (e.name === 'NotAllowedError') say('Bấm Phát để nghe.'); });
  paint();
}
function seek(s, go) {
  let k = 0; while (k < now.ps.length - 1 && s >= now.ps[k][2] - now.ps[k][1]) { s -= now.ps[k][2] - now.ps[k][1]; k++; }
  part(k, now.ps[k][1] + s, go);
}
function setup() {
  au = new Audio(); au.preload = 'metadata';
  au.onloadedmetadata = () => { if (now?.want != null) { if (Math.abs(au.currentTime - now.want) > 1) au.currentTime = now.want; now.want = null; } };
  au.onplay = au.onpause = paint;
  au.onwaiting = () => say('Đang tải tiếng tụng…'); au.onplaying = () => { say(''); paint(); };
  au.onerror = () => { if (now) { now.want ??= Math.max(now.ps[now.k][1], now.pos ?? 0); say((au.src.startsWith('blob:') ? 'Không đọc được tệp trên máy. Xin chọn lại tệp.' : 'Không tải được tiếng tụng. Xin kiểm tra mạng rồi bấm Phát lại.')); au.pause(); paint(); } };
  au.onended = () => { if (au.ended && now?.want == null) next(); };
  au.ontimeupdate = () => { if (!now || now.want != null || au.seeking) return; if (au.currentTime >= now.ps[now.k][2]) next(); else paint(); };
}
function next() {
  if (!now) return;
  if (now.k < now.ps.length - 1) return part(now.k + 1, now.ps[now.k + 1][1]);
  au.pause(); part(0, now.ps[0][1], false); say('Đã hết bài.');
}
function play(id, n, mode) {
  if (rd) shut();
  if (!au) setup();
  const own = mode === 'own' && disk.get(mine1(id, n));
  now = { id, n, ps: own ? [[own.key, 0, own.dur]] : track(id, n), k: 0 };
  const name = !own && audio.texts[id].title || T[id].title + (n ? ', ' + chaps(T[id])[n - 1].h : '');
  $('ptitle').textContent = name; $('pseek').max = total(now.ps); $('player').hidden = false; document.body.classList.add('playing');
  if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: name, artist: own ? own.name : audio.by });
  part(0, now.ps[0][1]);
}
function shut() { if (rd) { hush(); mark(null); rd = null; } now = null; au?.pause(); say(''); $('player').hidden = true; document.body.classList.remove('playing'); }

function home() {
  const now = new Date(), p = plan(now), log = store.get('log', {}), did = log[key(now)] || [];
  $('date').textContent = `${DAYS[now.getDay()]}, ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}, âm lịch ${p.tag}`;
  $('why').textContent = p.why || R[p.id].about;
  $('today').innerHTML = [p.id, 'sang', 'ngan'].map(id =>
    `<a href="#nghi-${id}" class="${did.includes(id) ? 'done' : ''}">${esc(R[id].title)}<small>khoảng ${R[id].minutes} phút</small></a>`).join('');

  const verses = T['phap-cu'].blocks.map((b, i) => [b.p || '', i]).filter(x => /^\(\d+\)/.test(x[0]));
  const [vt, vi] = verses[Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5) % verses.length];
  const v = vt.match(/^\((\d+)\) ([\s\S]*)/);
  $('verse').textContent = v[2]; $('versesrc').textContent = `Kinh Pháp Cú, kệ ${v[1]}`;
  $('versesrc').href = `#kinh-phap-cu-${chapOf(T['phap-cu'], vi)}`; $('versesrc').dataset.b = vi;

  const pos = store.get('pos', []).filter(x => target(x.h));
  $('resume').innerHTML = pos.length ? '<p>Đọc tiếp</p>' + pos.map(x => `<a href="${esc(x.h)}" data-b="${esc(x.b)}">${esc(title(x.h))}<small>${x.p ? `đã đọc ${x.p}%` : 'phẩm kế tiếp'}</small></a>`).join('') : '';
  $('rites').innerHTML = [...rites, ...own()].map(r => `<a href="#nghi-${r.id}"><h3>${esc(r.title)}</h3><p>${esc(r.about)}</p><small>${r.items.length} phần, khoảng ${r.minutes} phút</small></a>`).join('')
    + '<a href="#rieng" class="add"><h3>Soạn nghi thức riêng</h3><p>Tự chọn bài và thứ tự cho mình hoặc cho gia đình.</p><small>Lịch tuần, nhắc giờ, sao lưu</small></a>';

  $('week').innerHTML = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(now, i), q = plan(d);
    return `<li><a href="#nghi-${q.id}" class="${i ? '' : 'now'} ${q.why ? 'sp' : ''}"><span>${i ? DAYS[d.getDay()] : 'Hôm nay'}</span><span>${esc(R[q.id].title)}</span><small>${q.tag} ÂL</small></a></li>`;
  }).join('');

  calendar();
}

let month = null, picked = null;
const CAN = 'Giáp Ất Bính Đinh Mậu Kỷ Canh Tân Nhâm Quý'.split(' '), CHI = 'Tý Sửu Dần Mão Thìn Tỵ Ngọ Mùi Thân Dậu Tuất Hợi'.split(' ');
function calendar() {
  const now = new Date(), log = store.get('log', {});
  month ||= new Date(now.getFullYear(), now.getMonth(), 1); picked ||= now;
  const y = month.getFullYear(), m = month.getMonth(), len = new Date(y, m + 1, 0).getDate(), pad = (month.getDay() + 6) % 7;
  $('month').textContent = `Tháng ${m + 1}, ${y}`;
  const ys = [...new Set([1, len].map(d => lunar(d, m + 1, y).year))].map(a => `${CAN[(a + 6) % 10]} ${CHI[(a + 8) % 12]}`);
  $('lunaryear').textContent = `Năm ${ys.join(', sang năm ')}. Chữ nhỏ là ngày âm lịch.`;
  let n = 0;
  $('cal').innerHTML = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => `<b>${d}</b>`).join('') + '<i></i>'.repeat(pad)
    + Array.from({ length: len }, (_, i) => {
      const d = new Date(y, m, i + 1), p = plan(d), on = !!log[key(d)]?.length; n += on;
      return `<button data-d="${i + 1}" class="${p.feast ? 'feast' : p.why ? 'sp' : ''}${on ? ' on' : ''}${key(d) === key(now) ? ' now' : ''}" aria-pressed="${key(d) === key(picked)}" aria-label="${i + 1}/${m + 1}, âm lịch ${p.tag}${p.feast ? ', ngày vía' : ''}${on ? ', đã tụng' : ''}">${i + 1}<small>${p.l.day === 1 || i === 0 ? `${p.l.day}/${p.l.month}` : p.l.day}</small></button>`;
    }).join('');
  $('logtext').textContent = n ? `Tháng này đã tụng ${n} ngày, đánh dấu bằng cánh sen.` : 'Bấm “Hoàn mãn” cuối mỗi nghi thức để ghi một cánh sen vào lịch.';
  const p = plan(picked), did = (log[key(picked)] || []).map(i => R[i]?.title).filter(Boolean);
  $('day').innerHTML = `<h2>${DAYS[picked.getDay()]}, ${picked.getDate()}/${picked.getMonth() + 1}</h2><p>Âm lịch ${p.tag}${TRAI.includes(p.l.day) ? ', thuộc mười ngày trai' : ''}.</p>${p.why ? `<p><b>${esc(p.why)}</b></p>` : ''}
    <a class="btn" href="#nghi-${p.id}">${esc(R[p.id].title)}</a>${did.length ? `<p>Đã tụng: ${esc(did.join(', '))}.</p>` : ''}`;
}

function count() {
  const n = store.get('bead', 0);
  $('n').textContent = n;
  $('round').textContent = `${Math.floor(n / 108)} tràng, lẻ ${n % 108} trên 108`;
}

function list() {
  const q = plain($('q').value.trim());
  if (!q) {
    const card = t => `<a href="#kinh-${t.id}"><b>${esc(t.title)}</b><small>${esc(t.about || KIND[t.kind])}</small></a>`;
    const fav = store.get('fav', []).filter(i => T[i]);
    $('list').innerHTML = (fav.length ? '<h3>Bài đã lưu</h3>' + fav.map(i => card(T[i])).join('') : '') + GROUPS.map(g => `<h3>${g}</h3>` + texts.filter(t => t.group === g).map(card).join('')).join('');
    return;
  }
  const hits = [];
  for (const t of texts) {
    let cut = '', at = -1;
    for (const [bi, b] of t.blocks.entries()) for (const raw of [b.p, b.v, b.h]) {
      if (cut || !raw) continue;
      const s = raw.replace(/\n/g, ' ').normalize('NFC'), i = plain(s).indexOf(q); // bỏ dấu giữ nguyên độ dài chuỗi NFC
      if (i >= 0) at = bi, cut = (i > 40 ? '…' : '') + esc(s.slice(Math.max(0, i - 40), i)) + `<mark>${esc(s.slice(i, i + q.length))}</mark>` + esc(s.slice(i + q.length, i + q.length + 70)) + '…';
    }
    const name = plain(t.title).includes(q);
    if (name || cut) hits.push([name, `<a href="#kinh-${t.id}${cut && t.chapters ? '-' + chapOf(t, at) : ''}"${cut ? ` data-b="${at}"` : ''}><b>${esc(t.title)}</b><small>${cut || esc(t.about || KIND[t.kind])}</small></a>`]);
  }
  $('list').innerHTML = hits.sort((a, b) => b[0] - a[0]).map(h => h[1]).join('') || '<p class="sub">Không tìm thấy. Thử từ ngắn hơn.</p>';
}

const BELL = '<button class="bell" aria-label="Thỉnh chuông"><svg viewBox="0 0 24 24" fill="#3b2a00" aria-hidden="true"><path d="M3 9h18c0 6-3 10-9 10S3 15 3 9z"/><path d="M8 20h8v2H8zM3 6h18v2H3z"/></svg></button>';
const line = s => esc(s).replace(/\s*\(o\)/g, BELL);
const body = (blocks, from = 0, pre = '') => blocks.map((b, i) => `<div data-b="${pre}${from + i}">${b.h ? `<h3>${esc(b.h)}</h3>` : b.n ? `<p class="n">${esc(b.n)}</p>` :
  `<p class="p">${line(b.p)}</p>${b.v ? `<p class="v">${line(b.v)}</p>` : ''}`}</div>`).join('');
const src = t => `<p class="src">${KIND[t.kind]}. ${esc(t.source)}.${t.checked ? ` ${esc(t.checked)}.` : ''}</p>`;

// Địa chỉ hợp lệ: #kinh-ten, #kinh-ten-3 (phẩm 3), #kinh-ten-0 (trọn bộ), #nghi-ten
function target(h) {
  const [, kind, id, n] = String(h).match(/^#(kinh|nghi)-([a-z0-9-]+?)(?:-(\d+))?$/) || [];
  const o = kind && (kind === 'nghi' ? R : T)[id];
  if (!o || !Object.hasOwn(kind === 'nghi' ? R : T, id)) return null;
  if (n !== undefined && (kind === 'nghi' || !o.chapters || +n > chaps(o).length)) return null;
  return { kind, id, o, n: n === undefined ? null : +n };
}
const title = h => { const x = target(h); return x.n ? `${x.o.title}, ${chaps(x.o)[x.n - 1].h}` : x.o.title; };
const minis = (bs, from, pre = '') => bs.map((b, i) => b.h ? `<li><a href="#" data-to="${pre}${from + i}">${esc(b.h)}</a></li>` : '').join('');

function item(id, k) { // một bài trong nghi thức; kinh chia phẩm thì lấy phẩm đang tới lượt
  const t = T[id], cs = chaps(t);
  if (!cs) return body(t.blocks, 0, k + '.');
  const n = turn(id), c = cs[n - 1];
  return `<label for="t${k}">Hôm nay tụng</label><select id="t${k}" data-turn="${id}">${cs.map((x, i) => `<option value="${i + 1}"${i + 1 === n ? ' selected' : ''}>${esc(x.h)}, khoảng ${mins(x.blocks)} phút</option>`).join('')}</select>` + listen(id, n) + body(c.blocks, c.from, k + '.');
}

function read({ kind, id, o, n }) {
  if (kind === 'nghi') {
    $('art').innerHTML = `<header><h1>${esc(o.title)}</h1><p>${esc(o.about)} Khoảng ${o.minutes} phút.</p><ul class="toc">${o.items.map((i, k) => `<li><a href="#" data-to="s${k}">${esc(T[i].title)}</a></li>`).join('')}</ul></header>`
      + o.items.map((i, k) => `<section style="padding:0"><h2 id="s${k}">${esc(T[i].title)}</h2>${src(T[i])}${T[i].chapters ? '' : listen(i)}${item(i, k)}</section>`).join('')
      + `<div class="end"><button id="done">Hoàn mãn</button><p id="donetext">Ghi thời khóa này vào hôm nay.</p></div>`;
    $('done').onclick = () => {
      const log = store.get('log', {}), k = key(new Date());
      log[k] = [...new Set([...(log[k] || []), id])]; store.set('log', log);
      const moved = [...new Set(o.items)].filter(i => T[i].chapters).map(i => { setTurn(i, turn(i) + 1); return `Lần sau: ${T[i].title}, ${chaps(T[i])[turn(i) - 1].h}.`; });
      forget(); bell(); stop(); $('done').disabled = true; $('done').textContent = 'Đã ghi'; $('donetext').textContent = ['Nguyện đem công đức này hướng về khắp tất cả.', ...moved].join(' ');
    };
    return;
  }
  const cs = chaps(o), base = `#kinh-${id}`;
  if (n) {
    const c = cs[n - 1];
    $('art').innerHTML = `<header><p><a href="${base}">${esc(o.title)}, mục lục</a></p><h1>${esc(c.h)}</h1>${src(o)}${listen(id, n, true)}</header>${body(c.blocks.slice(1), c.from + 1)}
      <div class="turn">${n > 1 ? `<a class="btn" href="${base}-${n - 1}">Phẩm trước</a>` : ''}${n < cs.length ? `<a class="btn main" href="${base}-${n + 1}">Sang ${esc(cs[n].h)}</a>` : `<a class="btn" href="${base}">Về mục lục</a>`}</div>`;
    return;
  }
  const fav = store.get('fav', []).includes(id);
  $('art').innerHTML = `<header><h1>${esc(o.title)}</h1>${o.about ? `<p>${esc(o.about)}</p>` : ''}${src(o)}<div class="row l"><button id="fav" aria-pressed="${fav}">${fav ? 'Đã lưu' : 'Lưu bài này'}</button>${cs && n === null ? `<a class="btn" href="${base}-0">Đọc liền trọn bộ, khoảng ${mins(o.blocks)} phút</a>` : ''}</div>${cs ? '' : listen(id, 0, true)}${!cs && o.blocks.filter(b => b.h).length > 2 ? `<ul class="toc">${minis(o.blocks, 0)}</ul>` : ''}</header>`
    + (cs && n === null ? `<ol class="chaps">${cs.map((c, i) => `<li><a href="${base}-${i + 1}"><b>${esc(c.h)}</b>${c.sum ? `<span>${esc(c.sum)}</span>` : ''}<small>khoảng ${mins(c.blocks)} phút</small></a></li>`).join('')}</ol>` : body(o.blocks));
  $('fav').onclick = () => {
    const f = store.get('fav', []), on = !f.includes(id);
    store.set('fav', on ? [...f, id] : f.filter(x => x !== id));
    $('fav').setAttribute('aria-pressed', on); $('fav').textContent = on ? 'Đã lưu' : 'Lưu bài này'; list();
  };
}

/* Nhớ chỗ đang đọc, giữ ba bài gần nhất */
const forget = () => store.set('pos', store.get('pos', []).filter(x => x.h !== location.hash));
function remember() {
  const h = location.hash, x = target(h), max = document.documentElement.scrollHeight - innerHeight;
  if (view !== 'reader' || !x || scrollY < 200 || max < 600 || $('done')?.disabled) return;
  if (!$('art').querySelector('[data-b]')) return;
  let rest = store.get('pos', []).filter(p => p.h !== h);
  if (scrollY > max - 80) { // đọc hết bài: chuyển sang phẩm kế nếu có
    if (x.n && x.n < chaps(x.o).length) { const nx = `#kinh-${x.id}-${x.n + 1}`; if (!rest.some(p => p.h === nx)) rest = [{ h: nx, b: '', p: 0 }, ...rest]; }
    else if (x.kind === 'nghi') return;
  } else {
    const el = [...$('art').querySelectorAll('[data-b]')].find(e => e.getBoundingClientRect().bottom > 90);
    rest = [{ h, b: el?.dataset.b || '', p: Math.max(1, Math.round(scrollY / max * 100)) }, ...rest];
  }
  store.set('pos', rest.slice(0, 3));
}
let remT = 0;
addEventListener('scroll', () => { if (view === 'reader') { clearTimeout(remT); const h = location.hash; remT = setTimeout(() => h === location.hash && remember(), 250); } }, { passive: true });

/* Thời khóa riêng */
const known = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const own = () => store.get('own', []).map(r => ({ ...r, about: 'Nghi thức tự soạn.', items: r.items.filter(i => known(T, i)) })).filter(r => r.items.length)
  .map(r => ({ ...r, minutes: Math.max(1, r.items.reduce((n, i) => n + mins(T[i].chapters ? chaps(T[i])[turn(i) - 1].blocks : T[i].blocks), 0)) }));
const index = () => { R = Object.fromEntries([...rites, ...own()].map(r => [r.id, r])); };
let ed = { id: '', items: [] };
const options = (sel = '') => [...rites, ...own()].map(r => `<option value="${r.id}"${r.id === sel ? ' selected' : ''}>${esc(r.title)}</option>`).join('');
function edit(r) {
  ed = r ? { id: r.id, items: [...r.items] } : { id: '', items: [] };
  $('edname').value = r?.title || ''; $('edmsg').textContent = ''; items();
}
function items() {
  $('editems').innerHTML = ed.items.map((i, k) => `<li><span>${esc(T[i].title)}</span><button type="button" data-op="up" data-k="${k}" aria-label="Đưa ${esc(T[i].title)} lên"${k ? '' : ' disabled'}>↑</button><button type="button" data-op="down" data-k="${k}" aria-label="Đưa ${esc(T[i].title)} xuống"${k < ed.items.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-op="del" data-k="${k}" aria-label="Bỏ ${esc(T[i].title)}">Bỏ</button></li>`).join('') || '<li class="sub">Chưa có bài nào. Chép từ nghi thức có sẵn hoặc thêm từng bài.</li>';
}
function mine() {
  index();
  $('own').innerHTML = own().map(r => `<li><a href="#nghi-${r.id}">${esc(r.title)}</a><button data-ed="${r.id}">Sửa</button><button data-rm="${r.id}">Xóa</button></li>`).join('');
  $('edcopy').innerHTML = '<option value="">Bắt đầu từ trang trống</option>' + options();
  $('edadd').innerHTML = GROUPS.map(g => `<optgroup label="${g}">${texts.filter(t => t.group === g).map(t => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}</optgroup>`).join('');
  const w = store.get('week', WEEK);
  $('myweek').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<label>${DAYS[d]}<select data-w="${d}">${options(R[w[d]] ? w[d] : WEEK[d])}</select></label>`).join('');
  $('time').value = store.get('time', '05:30'); remind(); items();
  $('ics').hidden = $('icsnote').hidden = ART; shelf();
  $('bak').value = JSON.stringify(Object.fromEntries(Object.keys(VALID).map(k => [k, store.get(k, null)]).filter(x => x[1] !== null))); $('bakmsg').textContent = '';
}

/* Nhắc giờ */
const stamp = (d, hm) => key(d).replace(/-/g, '') + 'T' + hm.replace(':', '') + '00';
const plus = hm => { const [h, m] = hm.split(':').map(Number), t = Math.min(h * 60 + m + 30, 1439); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
function remind() {
  const hm = $('time').value || '05:30', d = addDays(new Date(), 1);
  $('gcal').href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'Thời khóa tụng niệm', dates: `${stamp(d, hm)}/${stamp(d, plus(hm))}`, recur: 'RRULE:FREQ=DAILY' });
}
function ics() {
  const hm = $('time').value || '05:30', at = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), t = s => s.replace(/([,;\\])/g, '\\$1');
  const ev = (uid, d, sum, more = []) => ['BEGIN:VEVENT', `UID:${uid}@kinh-tung`, `DTSTAMP:${at}`, `DTSTART:${stamp(d, hm)}`, `DTEND:${stamp(d, plus(hm))}`, `SUMMARY:${t(sum)}`, ...more, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(sum)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Thu vien kinh tung//VI', ...ev('hang-ngay', addDays(new Date(), 1), 'Thời khóa tụng niệm', ['RRULE:FREQ=DAILY'])];
  for (let i = 1; i <= 365; i++) {
    const d = addDays(new Date(), i), p = plan(d), last = p.l.day === p.l.length;
    if (p.feast) out.push(...ev(key(d), d, p.why.split('. ')[0].replace(/\.$/, '')));
    else if (p.l.day === 14 || last) out.push(...ev(key(d), d, `Sám hối, ${p.l.day} âm lịch`));
  }
  return [...out, 'END:VCALENDAR', ''].join('\r\n');
}

/* Sao lưu: chỉ nhận đúng khóa và đúng dạng dữ liệu */
const obj = v => v && typeof v === 'object' && !Array.isArray(v), num = v => Number.isFinite(v) && v >= 0;
const VALID = {
  log: v => obj(v) && Object.entries(v).every(([k, x]) => /^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(x) && x.every(i => typeof i === 'string')),
  bead: num, fs: v => num(v) && v >= 15 && v <= 34, speed: v => num(v) && v >= 1 && v <= 10,
  mean: v => typeof v === 'boolean', mo: v => typeof v === 'boolean', time: v => /^\d\d:\d\d$/.test(v),
  fav: v => Array.isArray(v) && v.every(i => known(T, i)),
  turn: v => obj(v) && Object.entries(v).every(([k, n]) => known(T, k) && Number.isInteger(n) && n > 0),
  own: v => Array.isArray(v) && v.every(r => obj(r) && /^r[a-z0-9]+$/.test(r.id) && typeof r.title === 'string' && Array.isArray(r.items) && r.items.every(i => known(T, i))),
  week: v => Array.isArray(v) && v.length === 7 && v.every(i => typeof i === 'string'),
  pos: v => Array.isArray(v) && v.length < 4 && v.every(x => obj(x) && typeof x.h === 'string' && typeof x.b === 'string' && num(x.p))
};
function restore(raw) {
  let d; try { d = JSON.parse(raw); } catch { return 'Đoạn chữ này không đúng định dạng. Xin chép lại trọn vẹn.'; }
  const ks = obj(d) ? Object.keys(d).filter(k => Object.hasOwn(VALID, k)) : [];
  const bad = ks.filter(k => !VALID[k](d[k]));
  if (!ks.length || bad.length) return 'Dữ liệu không hợp lệ nên chưa thay đổi gì.';
  for (const k of Object.keys(VALID)) { if (ks.includes(k)) store.set(k, d[k]); else try { localStorage.removeItem('kt.' + k); } catch {} }
  prefs(); mine(); list();
  return `Đã khôi phục. Có ${Object.keys(store.get('log', {})).length} ngày tụng.`;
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

let homeY = 0, view = 'home', jump = '';
const at = b => $('art').querySelector(`[data-b="${CSS.escape(b)}"]`);
function route() {
  const x = target(location.hash), to = x ? 'reader' : location.hash === '#rieng' ? 'mine' : 'home';
  stop(); clearTimeout(remT);
  if (view === 'home' && to !== 'home') homeY = lastY;
  for (const id of ['home', 'reader', 'mine']) $(id).hidden = id !== to;
  if (x) { read(x); scrollTo(0, 0); if (jump) at(jump)?.scrollIntoView(); }
  else if (to === 'mine') { edit(); mine(); scrollTo(0, 0); }
  else { index(); home(); if (view !== 'home') scrollTo(0, homeY); }
  view = to; jump = '';
  document.title = x ? title(location.hash) : to === 'mine' ? 'Thời khóa riêng' : 'Thư viện kinh tụng';
}
let lastY = 0;
addEventListener('scroll', () => { if (view === 'home' && !$('home').hidden) lastY = scrollY; }, { passive: true });

let fs = 19;
const size = d => { fs = Math.min(34, Math.max(15, fs + d)); $('art').style.setProperty('--fs', fs + 'px'); store.set('fs', fs); };
const mean = on => { $('art').classList.toggle('nomean', !on); $('mean').setAttribute('aria-pressed', on); store.set('mean', on); };
let mo = true;
const setMo = () => $('mo').setAttribute('aria-pressed', mo);
const prefs = () => { fs = store.get('fs', 19); $('art').style.setProperty('--fs', fs + 'px'); mo = store.get('mo', true); setMo(); $('speed').value = store.get('speed', 4); mean(store.get('mean', true)); count(); };

$('pplay').onclick = () => { if (rd) { if (rd.on) { hush(); show(); } else if (rd.voice) resume(); } else if (!au.paused) au.pause(); else if (au.error) part(now.k, now.want ?? now.ps[now.k][1]); else au.play().catch(() => {}); };
$('pseek').oninput = e => { if (rd) { rd.drag = true; $('ptime').textContent = `Câu ${+e.target.value + 1}/${rd.list.length}`; return; } now.drag = true; $('ptime').textContent = `${clock(+e.target.value)} / ${clock(total(now.ps))}`; };
$('pseek').onchange = e => { if (rd) { rd.drag = false; const on = rd.on; hush(); rd.i = +e.target.value; if (on) resume(); else { mark(rd.list[rd.i].b); show(); } return; } now.drag = false; seek(+e.target.value, !au.paused); };
$('pshut').onclick = shut;
addEventListener('pagehide', () => { if (TTS) speechSynthesis.cancel(); });
addEventListener('beforeunload', e => { if (getting.size) e.preventDefault(); });
$('less').onclick = () => size(-2); $('more').onclick = () => size(2);
$('mean').onclick = () => mean($('mean').getAttribute('aria-pressed') !== 'true');
$('auto').onclick = () => raf ? stop() : start();
$('speed').oninput = e => store.set('speed', +e.target.value);
$('bead').onclick = () => { const n = store.get('bead', 0) + 1; store.set('bead', n); count(); if (n % 108 === 0) bell(); else if (mo) wood(); };
$('undo').onclick = () => { store.set('bead', Math.max(0, store.get('bead', 0) - 1)); count(); };
$('zero').onclick = () => { store.set('bead', 0); count(); };
$('mo').onclick = () => { mo = !mo; store.set('mo', mo); setMo(); };
$('q').oninput = list;
$('art').addEventListener('click', e => {
  if (e.target.closest('.bell')) bell();
  const p = e.target.closest('[data-play]'); if (p?.dataset.play === 'may') return void recite(p.dataset.id, +p.dataset.n, p.closest('section') || $('art'));
  if (p) return play(p.dataset.id, +p.dataset.n, p.dataset.play);
  const l = e.target.closest('.listen'), id = l?.dataset.id, n = +l?.dataset.n;
  if (e.target.closest('[data-get]')) get(id, n);
  if (e.target.closest('[data-drop]')) drop(mine1(id, n)).then(() => redraw(id, n, 'Đã bỏ tệp.'), () => redraw(id, n, 'Chưa bỏ được tệp. Xin thử lại.'));
  const to = e.target.closest('[data-to]');
  if (to) { e.preventDefault(); ($(to.dataset.to) || at(to.dataset.to)).scrollIntoView(); }
});
$('art').addEventListener('change', e => {
  if (e.target.type === 'file') {
    const { id, n } = e.target.closest('.listen').dataset, f = e.target.files[0]; if (!f) return;
    redraw(id, +n, 'Đang lưu tệp…'); pick(id, +n, f).then(m => redraw(id, +n, m)); return;
  }
  const id = e.target.dataset.turn; if (!id) return;
  const sel = e.target.id; setTurn(id, +e.target.value); read(target(location.hash)); $(sel).focus({ preventScroll: true }); $(sel).scrollIntoView({ block: 'center' });
});
$('home').addEventListener('click', e => {
  const a = e.target.closest('a[data-b]'); if (a) jump = a.dataset.b;
  const d = e.target.closest('[data-d]'); if (d) { picked = new Date(month.getFullYear(), month.getMonth(), +d.dataset.d); calendar(); $('cal').querySelector(`[data-d="${d.dataset.d}"]`).focus(); }
});
for (const [id, n] of [['prev', -1], ['next', 1]]) $(id).onclick = () => { month = new Date(month.getFullYear(), month.getMonth() + n, 1); calendar(); };

$('files').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Bấm lần nữa để xóa'; return; }
  drop(b.dataset.key).then(shelf, () => { $('disksum').textContent = 'Chưa xóa được. Xin thử lại.'; });
};
$('own').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ed) { edit(own().find(r => r.id === b.dataset.ed)); $('edname').focus(); }
  else if (b.dataset.sure) { store.set('own', store.get('own', []).filter(r => r.id !== b.dataset.rm)); if (ed.id === b.dataset.rm) edit(); mine(); }
  else { b.dataset.sure = 1; b.textContent = 'Bấm lần nữa để xóa'; }
};
$('editems').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = +b.dataset.k, a = ed.items, j = b.dataset.op === 'up' ? k - 1 : k + 1;
  if (b.dataset.op === 'del') a.splice(k, 1); else [a[k], a[j]] = [a[j], a[k]];
  items();
  (b.dataset.op === 'del' ? $('edadd') : $('editems').querySelector(`[data-k="${j}"][data-op="${b.dataset.op}"]:not(:disabled)`) || $('editems').querySelector(`[data-k="${j}"]:not(:disabled)`)).focus();
};
$('edcopy').onchange = e => { ed.items = [...(R[e.target.value]?.items || [])]; items(); };
$('edplus').onclick = () => { ed.items.push($('edadd').value); items(); $('edmsg').textContent = `Đã thêm ${T[$('edadd').value].title}.`; };
$('ednew').onclick = () => { edit(); $('edcopy').value = ''; $('edname').focus(); };
$('ed').onsubmit = e => {
  e.preventDefault();
  const name = $('edname').value.trim();
  if (!name || !ed.items.length) { $('edmsg').textContent = name ? 'Xin thêm ít nhất một bài.' : 'Xin đặt tên cho nghi thức.'; return; }
  const all = store.get('own', []), r = { id: ed.id || 'r' + Date.now().toString(36), title: name, items: ed.items }, i = all.findIndex(x => x.id === r.id);
  if (i < 0) all.push(r); else all[i] = r;
  store.set('own', all); ed.id = r.id; mine(); $('edmsg').textContent = `Đã lưu “${name}”. Nghi thức này có ở trang chủ.`;
};
$('myweek').onchange = () => { const w = [...WEEK]; for (const s of $('myweek').querySelectorAll('select')) w[+s.dataset.w] = s.value; store.set('week', w); };
$('weekreset').onclick = () => { store.set('week', WEEK); mine(); };
$('time').onchange = () => { if ($('time').value) store.set('time', $('time').value); remind(); };
$('ics').onclick = () => {
  const u = URL.createObjectURL(new Blob([ics()], { type: 'text/calendar' })), a = Object.assign(document.createElement('a'), { href: u, download: 'tung-kinh.ics' });
  a.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4);
};
$('bakcopy').onclick = async () => {
  $('bak').select();
  try { await navigator.clipboard.writeText($('bak').value); $('bakmsg').textContent = 'Đã chép.'; }
  catch { $('bakmsg').textContent = document.execCommand('copy') ? 'Đã chép.' : 'Đã chọn sẵn đoạn chữ, xin tự chép.'; }
};
$('bakload').onclick = () => { $('bakmsg').textContent = restore($('bak').value); };

Promise.all([fetch('data.json').then(r => r.json()), openDisk()]).then(([d]) => {
  ({ texts, rites, audio } = d);
  T = Object.fromEntries(texts.map(t => [t.id, t])); index();
  prefs(); list(); route();
  addEventListener('hashchange', route);
  // Mở lại vào ngày hôm sau thì cập nhật ngày mới
  addEventListener('visibilitychange', () => { if (!document.hidden && !$('home').hidden) home(); });
}).catch(() => { $('why').textContent = 'Không tải được dữ liệu kinh. Xin tải lại trang.'; });

if ('serviceWorker' in navigator && !ART) navigator.serviceWorker.register('sw.js').catch(() => {});
}
