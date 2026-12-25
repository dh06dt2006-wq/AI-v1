"""Đọc các tệp Word đối chiếu mà người thẩm định đã ghi, in ra những đoạn có ý kiến hoặc có sửa.
Dùng: python3 scripts/doc-y-kien.py tệp.docx [tệp khác...]
Không tự sửa kinh văn: người giữ kho xem từng chỗ rồi sửa trong content/."""
import json, re, sys, zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
goc = {r['ma']: r for ph in json.loads((Path(__file__).parent.parent / 'tham-dinh/doi-chieu.json').read_text('utf8')).values()
       for s in ph for r in s['rows'] if 'ma' in r}

def chu(e):
    """Chữ trong một ô, tính như đã nhận mọi thay đổi (bỏ phần gạch xóa, giữ phần thêm)."""
    if e.tag in (W + 'del', W + 'moveFrom'): return ''
    if e.tag == W + 't': return e.text or ''
    if e.tag in (W + 'br', W + 'cr'): return '\n'
    if e.tag == W + 'tab' : return ' '
    s = ''.join(chu(c) for c in e)
    return s + '\n' if e.tag == W + 'p' else s

gon = lambda s: re.sub(r'\s+', ' ', s).strip()
def ngoai(z):
    """Các đoạn chữ và ghi chú lề nằm ngoài bảng."""
    for e in ET.fromstring(z.read('word/document.xml')).find(W + 'body'):
        if e.tag == W + 'p': yield gon(chu(e)), [c.get(W + 'id') for c in e.iter(W + 'commentReference')]

san = {t for f in (Path(__file__).parent.parent / 'tham-dinh').glob('*.docx') for t, _ in ngoai(zipfile.ZipFile(f))}
tong = 0
for ten in sys.argv[1:]:
    z = zipfile.ZipFile(ten)
    goi = {}
    if 'word/comments.xml' in z.namelist():
        goi = {c.get(W + 'id'): gon(chu(c)) for c in ET.fromstring(z.read('word/comments.xml'))}
    thay = set(); la = []
    print(f'# {ten}')
    for tr in ET.fromstring(z.read('word/document.xml')).iter(W + 'tr'):
        o = tr.findall(W + 'tc')
        if len(o) < 4: continue
        ma = gon(chu(o[0]))
        if ma == 'Mã': continue
        if ma not in goc:
            la.append(ma or '(trống)'); continue
        thay.add(ma); r = goc[ma]; ra = []
        cot = [('Pāli', 'pali', 1), ('tiếng Anh', 'anh', 2), ('bản dịch', 'viet', 3)] if 'pali' in r else \
              [('phiên âm', 'viet', 2), ('nghĩa', 'nghia', 3)] if 'nghia' in r else [('bản dịch', 'viet', 2)]
        for nhan, khoa, i in cot:
            goc_o = r[khoa] + ('\n' + r['ghi'] if khoa == 'pali' and r.get('ghi') else '')
            if gon(chu(o[i])) != gon(goc_o): ra.append(f'  {nhan} cũ:  {gon(r[khoa])}\n  {nhan} mới: {gon(chu(o[i]))}')
        if 'han' in r and gon(r['han']) not in gon(chu(o[1])): ra.append('  chữ Hán có sửa: ' + gon(chu(o[1])))
        if gon(chu(o[-1])): ra.append('  ý kiến: ' + gon(chu(o[-1])))
        for c in tr.iter(W + 'commentReference'): ra.append('  ghi chú lề: ' + goi.get(c.get(W + 'id'), '?'))
        if ra: tong += 1; print(ma + '\n' + '\n'.join(ra))
    for t, c in ngoai(z):
        if t and t not in san: print('NGOÀI BẢNG: ' + t)
        for i in c: print('NGOÀI BẢNG, ghi chú lề: ' + goi.get(i, '?'))
    if la: print('  Hàng không nhận ra mã:', ', '.join(la[:20]))
    print(f'  đã đọc {len(thay)} đoạn')
print(f'Tổng cộng {tong} đoạn có ý kiến hoặc sửa.')
