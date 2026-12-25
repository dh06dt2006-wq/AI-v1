// Dựng các tệp Word đối chiếu chữ Hán với bản dịch: node scripts/tham-dinh.cjs
// Cần gói "docx" (npm install docx). Dữ liệu ghép đoạn nằm trong tham-dinh/doi-chieu.json.
const fs = require('fs'), path = require('path');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, PageOrientation,
  HeadingLevel, Footer, PageNumber, TableLayoutType, VerticalAlign } = require('docx');
const dir = path.join(__dirname, '..', 'tham-dinh');
const data = JSON.parse(fs.readFileSync(path.join(dir, 'doi-chieu.json'), 'utf8'));
const VN = 'Times New Roman', FONT = { ascii: VN, hAnsi: VN, cs: VN, eastAsia: 'PMingLiU' };
const W = 14838;
const NGHIA = 'Bản dịch nghĩa do máy (AI) soạn từ chữ Hán, chưa có người thẩm định.';
const AM = 'Phiên âm Hán Việt đã được máy so từng chữ với CBETA. Phần nghĩa do máy (AI) soạn, chưa có người thẩm định.';
const PH = 'Diệu Pháp Liên Hoa Kinh 妙法蓮華經, Cưu Ma La Thập dịch, Đại Chánh tạng T262 (CBETA)';
const quyen = [[1, 2], [3, 4], [5, 7], [8, 13], [14, 17], [18, 23], [24, 28]];
const files = [
  ...quyen.map(([a, b], i) => ({ f: `phap-hoa-quyen-${i + 1}`, t: `Kinh Pháp Hoa, quyển ${i + 1}`, sub: `Phẩm ${a} đến phẩm ${b}`, src: PH, st: NGHIA, s: data['phap-hoa'].slice(a - 1, b) })),
  { f: 'dia-tang', t: 'Kinh Địa Tạng', src: 'Địa Tạng Bồ-tát Bổn Nguyện Kinh 地藏菩薩本願經, tương truyền Thật Xoa Nan Đà dịch, Đại Chánh tạng T412 (CBETA)', st: NGHIA },
  { f: 'kim-cang', t: 'Kinh Kim Cang', src: 'Kim Cang Bát Nhã Ba La Mật Kinh 金剛般若波羅蜜經, Cưu Ma La Thập dịch, Đại Chánh tạng T235 (CBETA)', st: NGHIA + ' Tên 32 phần không có trong nguyên bản T235.' },
  { f: 'duoc-su', t: 'Kinh Dược Sư', src: 'Dược Sư Lưu Ly Quang Như Lai Bổn Nguyện Công Đức Kinh 藥師琉璃光如來本願功德經, Huyền Trang dịch, Đại Chánh tạng T450 (CBETA)', st: NGHIA + ' Tên các phần do thư viện đặt.' },
  { f: 'vu-lan', t: 'Kinh Vu Lan', src: 'Phật Thuyết Vu Lan Bồn Kinh 佛說盂蘭盆經, tương truyền Trúc Pháp Hộ dịch, Đại Chánh tạng T685 (CBETA)', st: NGHIA + ' Tên các phần do thư viện đặt.' },
  { f: 'a-di-da', t: 'Kinh A Di Đà', src: 'Phật Thuyết A Di Đà Kinh 佛說阿彌陀經, Cưu Ma La Thập dịch, Đại Chánh tạng T366 (CBETA)', st: AM + ' Phiên âm theo bản lưu hành khi tụng nên khác T366 vài chữ, ví dụ “công đức chi lợi”, “vô tam ác đạo”. Tên các phần do thư viện đặt.' },
  { f: 'hong-danh', t: 'Hồng Danh Bửu Sám', src: 'Nghi thức lễ 88 đức Phật, Bất Động soạn, theo Chư Kinh Nhật Tụng Tập Yếu 諸經日誦集要, Gia Hưng tạng J.B044 (CBETA)', st: AM + ' Tên các phần do thư viện đặt.' },
  { f: 'bat-nha-va-ke-pho-mon', t: 'Bát Nhã Tâm Kinh và kệ Phổ Môn', src: 'Bát Nhã Ba La Mật Đa Tâm Kinh 般若波羅蜜多心經, Huyền Trang dịch, T251; kệ trùng tụng phẩm Phổ Môn, kinh Pháp Hoa, T262 (CBETA)', st: AM,
    s: [{ ...data['bat-nha'][0], h: 'Bát Nhã Tâm Kinh', han: '般若波羅蜜多心經' }, { ...data['pho-mon-ke'][0], h: 'Kệ Phổ Môn', han: '觀世音菩薩普門品' }] },
  { f: 'ke-chu-ngan', t: 'Các bài kệ, chú và văn ngắn', src: 'CBETA, ghi riêng ở từng bài', st: 'Phiên âm và nghĩa chưa có người thẩm định; phần nghĩa do máy (AI) soạn. Chỗ bản tụng khác bản khắc được ghi dưới chữ Hán. Chữ âm của các bài chú có thể khác đôi chút giữa các chùa.', s: data['bai-ngan'] },
  { f: 'phap-cu-tu-bi-phuoc-duc', t: 'Pháp Cú, kinh Từ Bi, kinh Phước Đức', goc: 'Pāli', src: 'Dhammapada; Sutta Nipāta 1.8 (Mettasutta) và 2.4 (Maṅgalasutta), bản Mahāsaṅgīti. Bản tiếng Anh của Bhikkhu Sujato (CC0). Cả hai lấy từ SuttaCentral', st: 'Bản dịch tiếng Việt do máy (AI) soạn từ bản Pāli, có xem bản tiếng Anh, chưa có người thẩm định.', s: data.pali },
];
const run = (text, o = {}) => new TextRun({ text, font: FONT, ...o });
const hanRun = (text, size = 26) => run(text, { size, language: { value: 'vi-VN', eastAsia: 'zh-TW' } });
const p = (kids, o = {}) => new Paragraph({ children: Array.isArray(kids) ? kids : [run(kids)], ...o });
const cell = (kids, w, o = {}) => new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { top: 70, bottom: 70, left: 110, right: 110 }, verticalAlign: VerticalAlign.TOP, children: kids, ...o });
const text = s => s.split('\n').map(l => p(l));
const border = { style: 'single', size: 4, color: '8C8C8C' };
const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
function tablePali(rows) {
  const cols = [900, 3900, 3500, 4000, 2538], names = ['Mã', 'Pāli', 'Tiếng Anh (Sujato)', 'Bản dịch', 'Ý kiến, sửa'];
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cols, layout: TableLayoutType.FIXED, borders, rows: [
    new TableRow({ tableHeader: true, cantSplit: true, children: names.map((n, i) => cell([p([run(n, { bold: true })])], cols[i], { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'EFE6D6' } })) }),
    ...rows.map(r => new TableRow({ cantSplit: r.viet.length < 900, children: [cell([p([run(r.ma, { size: 19, color: '444444' })])], cols[0]), cell([...text(r.pali), ...(r.ghi ? [p([run(r.ghi, { italics: true, size: 19, color: '444444' })])] : [])], cols[1]), cell(text(r.anh), cols[2]), cell(text(r.viet), cols[3]), cell([p('')], cols[4])] }))] });
}
function table(rows, am) {
  if ('pali' in rows[0]) return tablePali(rows);
  const cols = am ? [1000, 3300, 3950, 3950, 2638] : [1050, 4500, 5750, 3538];
  const names = am ? ['Mã', 'Chữ Hán', 'Phiên âm', 'Nghĩa', 'Ý kiến, sửa'] : ['Mã', 'Chữ Hán', 'Bản dịch', 'Ý kiến, sửa'];
  const head = new TableRow({ tableHeader: true, cantSplit: true, children: names.map((n, i) => cell([p([run(n, { bold: true })])], cols[i], { shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'EFE6D6' } })) });
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cols, layout: TableLayoutType.FIXED, borders,
    rows: [head, ...rows.map(r => {
      const c = [cell([p([run(r.ma, { size: 19, color: '444444' })])], cols[0]),
        cell(r.han ? [...r.han.split('\n').map(l => p([hanRun(l)])), ...(r.ghi ? [p([run(r.ghi, { italics: true, size: 19, color: '444444' })])] : [])] : [p([run('ghi' in r ? '' : '(câu niệm thêm, không có trong bản chữ Hán)', { italics: true, size: 20 })])], cols[1]),
        cell(text(r.viet), cols[2])];
      if (am) c.push(cell(r.nghia ? text(r.nghia) : [p('')], cols[3]));
      c.push(cell([p('')], cols.at(-1)));
      return new TableRow({ cantSplit: r.viet.length < 900, children: c });
    })] });
}
const hs = size => ({ run: { font: VN, size, bold: true, color: '5A2E0C' }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true } });
const li = s => p(s, { numbering: { reference: 'so', level: 0 }, spacing: { after: 60 } });
(async () => {
  for (const x of files) {
    const secs = x.s || data[x.f], am = secs.some(s => s.rows.some(r => 'nghia' in r));
    const first = secs.flatMap(s => s.rows).find(r => r.ma).ma;
    const kids = [
      new Paragraph({ heading: HeadingLevel.TITLE, children: [run(x.t)] }),
      p([run(`Bản đối chiếu ${x.goc || 'chữ Hán'} với bản dịch, dùng để thẩm định` + (x.sub ? '. ' + x.sub + '.' : '.'))], { spacing: { after: 160 } }),
      p([run(`Nguồn ${x.goc || 'chữ Hán'}: `, { bold: true }), run(x.src + '.')], { spacing: { after: 80 } }),
      p([run('Tình trạng: ', { bold: true }), run(x.st)], { spacing: { after: 160 } }),
      p([run('Cách ghi ý kiến', { bold: true })], { spacing: { after: 60 }, keepNext: true }),
      li('Ghi vào cột cuối, bằng tay trên bản in hoặc gõ thẳng vào tệp. Đoạn nào đã đúng thì để trống.'),
      li('Có thể sửa thẳng trong cột bản dịch, nếu bật Theo dõi thay đổi (Review, Track Changes) để thấy được chỗ sửa.'),
      li(`Khi trao đổi riêng, xin nhắc mã đoạn ở cột đầu, ví dụ ${first}.`),
      ...(x.goc ? [] : [li('Chữ Hán được máy cắt cho khớp từng đoạn dịch. Nếu ranh giới lệch một câu, phần còn lại nằm ở đoạn liền trước hoặc liền sau. Trong kệ, thứ tự câu có thể đảo theo tiếng Việt.')]),
      p([run('Người thẩm định: ', { bold: true }), run('.'.repeat(70) + '   '), run('Ngày: ', { bold: true }), run('.'.repeat(30))], { spacing: { before: 240, after: 200 } }),
    ];
    for (const s of secs) {
      if (s.h) kids.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(s.h), ...(s.han ? [run('   ' + s.han, { bold: false })] : [])] }));
      let buf = [];
      const flush = () => { if (buf.length) kids.push(table(buf, am)); buf = []; };
      for (const r of s.rows) {
        if (r.n) { flush(); kids.push(p([run((secs === data['bai-ngan'] ? '' : 'Lời dẫn của thư viện, không có trong kinh: ') + r.n, { italics: true })], { spacing: { before: 100, after: 120 }, keepNext: true })); } else buf.push(r);
      }
      flush();
    }
    kids.push(p(''));
    const doc = new Document({
      title: x.t + ' – bản đối chiếu', creator: 'Thư viện kinh tụng',
      styles: { default: { document: { run: { font: FONT, size: 23, language: { value: 'vi-VN', eastAsia: 'zh-TW' } } }, title: { run: { font: VN, size: 40, bold: true, color: '5A2E0C' }, paragraph: { spacing: { before: 0, after: 80 }, keepNext: true } }, heading1: hs(28) } },
      numbering: { config: [{ reference: 'so', levels: [{ level: 0, format: 'decimal', text: '%1.', alignment: 'left', style: { paragraph: { indent: { left: 420, hanging: 420 } } } }] }] },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
        footers: { default: new Footer({ children: [p([run(x.t + ', trang ', { size: 18 }), new TextRun({ font: FONT, size: 18, children: [PageNumber.CURRENT] }), run('/', { size: 18 }), new TextRun({ font: FONT, size: 18, children: [PageNumber.TOTAL_PAGES] })], { alignment: 'right' })] }) }, children: kids }],
    });
    fs.writeFileSync(path.join(dir, x.f + '.docx'), await Packer.toBuffer(doc));
  }
  console.log(files.length + ' tệp');
})();
