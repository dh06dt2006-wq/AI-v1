# Thư viện kinh tụng

Thư viện kinh Phật tiếng Việt và thời khóa tụng niệm hằng ngày. Trang web tĩnh, không cần cài thư viện nào.

- Kế hoạch, nguồn và hiện trạng: [KE-HOACH.md](KE-HOACH.md)
- Kinh văn: `content/kinh/`, `content/nghi-thuc/`
- Thứ tự các bài trong từng nghi thức: `content/nghi-thuc.json`
- Bản đối chiếu nguyên văn (Hán, Pāli) với bản dịch để thẩm định: `tham-dinh/` (Word; dữ liệu ghép đoạn ở `doi-chieu.json`, dựng lại bằng `node scripts/tham-dinh.cjs`, cần gói `docx`). Khi nhận lại tệp đã ghi, `python3 scripts/doc-y-kien.py tệp.docx` in ra các đoạn có ý kiến hoặc có sửa
- Ứng dụng: `site/`

## Chạy

```sh
node scripts/build.mjs            # gom content/ thành site/data.json
python3 -m http.server -d site    # mở http://localhost:8000
```

Đưa thư mục `site/` lên bất kỳ nơi chứa web tĩnh nào (HTTPS) là dùng được, sau lần mở đầu đọc được cả khi mất mạng.

## Đưa lên GitHub Pages

Vào Settings → Pages, mục Source chọn **GitHub Actions** (làm một lần). Sau đó mỗi lần nhánh `main` thay đổi, `.github/workflows/pages.yml` tự dựng và đưa `site/` lên. Địa chỉ trang: <https://dh06dt2006-wq.github.io/AI-v1/> (chữ `AI` phải viết hoa). Trang GitHub Pages ai có địa chỉ cũng xem được, kể cả khi kho riêng tư.

## Tiếng tụng

Bài nào cũng có nút **Nghe máy đọc**: trình duyệt đọc đúng lời trên trang bằng giọng tiếng Việt cài sẵn trên máy. Riêng tiếng người tụng thì `content/am-thanh.json` ghi bài nào có tiếng tụng, phát từ tệp nào, từ giây nào đến giây nào. App phát thẳng từ Internet Archive; ở mục **Tệp trên máy** của mỗi bài, người dùng tải được bản tụng về để nghe khi mất mạng, hoặc gắn tệp âm thanh của mình. Các tệp này chỉ nằm trong trình duyệt trên máy đó (IndexedDB), không gửi đi đâu.

Bản ghi do Thầy Thích Thông Lai tụng tại chùa Tầm Nguyên (Renton, Hoa Kỳ), [đăng trên Internet Archive](https://archive.org/details/Tung.Kinh) theo giấy phép [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/deed.vi): phải ghi nguồn, không dùng để kinh doanh, bản sửa đổi phải giữ cùng giấy phép. Chỉ thêm bản ghi có giấy phép cho dùng lại.

## Thêm một bài

```
---
id: ten-bai
title: Tên bài
group: Kinh tụng
source: Bản gốc, dịch giả, số hiệu tạng
checked: Đã đối chiếu với ...
kind: hanviet
---
## Tiêu đề đoạn

> Lời hướng dẫn, không tụng.

Câu kinh. (o)
= Nghĩa của câu kinh.
```

`(o)` là tiếng chuông. `kind`: `hanviet`, `chu`, `dich`, `tomluoc`, `soanmoi`. Thêm `chapters: true` cho kinh dài: mỗi `## ` thành một phẩm, dòng `> ` ngay sau là lời tóm lược trong mục lục. Kinh rất dài thì đặt mỗi phẩm một tệp trong `content/kinh/<id>/` (như `phap-hoa/01.md`), lệnh build tự nối vào. Nhiều bài trong một tệp ngăn nhau bằng dòng `===`. Sửa xong thì chạy lại lệnh build.
