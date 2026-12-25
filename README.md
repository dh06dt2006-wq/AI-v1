# Thư viện kinh tụng

Thư viện kinh Phật tiếng Việt và thời khóa tụng niệm hằng ngày. Trang web tĩnh, không cần cài thư viện nào.

- Kế hoạch, nguồn và hiện trạng: [KE-HOACH.md](KE-HOACH.md)
- Kinh văn: `content/kinh/`, `content/nghi-thuc/`
- Thứ tự các bài trong từng nghi thức: `content/nghi-thuc.json`
- Ứng dụng: `site/`

## Chạy

```sh
node scripts/build.mjs            # gom content/ thành site/data.json
python3 -m http.server -d site    # mở http://localhost:8000
```

Đưa thư mục `site/` lên bất kỳ nơi chứa web tĩnh nào (HTTPS) là dùng được, sau lần mở đầu đọc được cả khi mất mạng.

## Đưa lên GitHub Pages

Vào Settings → Pages, mục Source chọn **GitHub Actions** (làm một lần). Sau đó mỗi lần nhánh `main` thay đổi, `.github/workflows/pages.yml` tự dựng và đưa `site/` lên. Trang GitHub Pages ai có địa chỉ cũng xem được, kể cả khi kho riêng tư.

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
