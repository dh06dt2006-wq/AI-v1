# Kế hoạch tổng hợp kinh Phật và thư viện tụng niệm

## Mục tiêu

Một thư viện kinh tiếng Việt mở ra là tụng được ngay: biết hôm nay tụng gì, đọc rõ, hiểu nghĩa, và biết mỗi bài lấy từ đâu.

## Nguyên tắc với kinh văn

1. **Có nguồn.** Mỗi bài ghi tên bản dịch gốc và số hiệu Đại Chánh tạng (T) hoặc Tục tạng (X), hoặc bản Pāli.
2. **Nói rõ mức độ đối chiếu.** Bài nào chưa đối chiếu, hoặc chỉ là tóm lược, đều ghi ngay dưới tên bài.
3. **Tôn trọng bản quyền.** Nguyên bản Hán, Pāli và âm Hán Việt cổ truyền dùng tự do. Các bản Việt dịch hiện đại (HT. Thích Trí Tịnh, HT. Thích Minh Châu, HT. Thích Nhất Hạnh...) chỉ đưa vào khi được phép.
4. **Có người thẩm định.** Phần nghĩa là bản dịch mới, cần một vị Tăng Ni hoặc người thông Hán tạng xem lại trước khi phổ biến rộng.

## Hiện trạng

| Bài | Có gì | Đối chiếu |
|---|---|---|
| Kinh A Di Đà | Trọn kinh, Hán Việt và nghĩa | Từng chữ, T366 |
| Kinh Vu Lan Bồn | Trọn kinh, bản dịch nghĩa | T685 |
| Kinh Pháp Hoa | Đủ 28 phẩm, bản dịch nghĩa; kệ Phổ Môn có thêm âm Hán Việt | Dịch từ T262; đã đếm so số câu kệ, tên riêng, con số từng phẩm. Kệ Phổ Môn: từng chữ |
| Kinh Kim Cang | Đủ 32 phần, bản dịch nghĩa | Dịch từ T235 |
| Kinh Dược Sư | Trọn kinh, bản dịch nghĩa. Bản T450 không có bài chú Dược Sư | Dịch từ T450 |
| Hồng Danh Bửu Sám | Trọn nghi thức, Hán Việt và nghĩa | Từng chữ |
| Kinh Địa Tạng | Trọn 13 phẩm, bản dịch nghĩa | Từng đoạn, T412 |
| Kinh Pháp Cú | Đủ 423 kệ, 26 phẩm | Pāli, SuttaCentral |
| Kinh Từ Bi, Kinh Phước Đức | Trọn bài | Pāli, SuttaCentral |
| Bát Nhã Tâm Kinh, Chú Đại Bi | Trọn bài | Từng chữ, T251 và T1060 |
| Sám hối, khai kinh, hồi hướng, tam quy... | Trọn bài | Phần lớn; xem ghi chú từng bài |

## Lịch tụng gợi ý

| Ngày | Thời khóa chính |
|---|---|
| Mỗi sáng | Chú Đại Bi, Bát Nhã Tâm Kinh, niệm Phật |
| Thứ hai, thứ sáu | Kinh A Di Đà |
| Thứ ba | Kệ Phổ Môn, cầu an |
| Thứ tư | Sám hối |
| Thứ năm | Kinh Pháp Cú, mỗi lần một phẩm |
| Thứ bảy | Kinh Địa Tạng, mỗi lần một phẩm |
| Chủ nhật | Vu Lan, nhớ ơn cha mẹ |
| 14 và cuối tháng âm lịch | Sám hối |
| Mùng một và rằm | Kệ Phổ Môn |
| Rằm tháng Bảy | Vu Lan báo hiếu |
| 19/2, 19/6, 19/9 âm lịch | Trọn phẩm Phổ Môn (vía Quán Thế Âm) |
| 30/7 âm lịch | Kinh Địa Tạng (vía Địa Tạng) |
| 30/9 âm lịch | Kinh Dược Sư (vía Phật Dược Sư) |
| 17/11 âm lịch | Kinh A Di Đà (vía Phật A Di Đà) |

Ngày âm lịch được ưu tiên hơn ngày trong tuần. Người dùng đổi lịch tuần ở trang Thời khóa riêng. Lịch gợi ý và ngày vía nằm ở `WEEK`, `FEAST`, `plan()` trong `site/app.js`; ngày vía theo tập quán chùa Việt, mỗi nơi có thể khác.

## Chức năng đã có

- Thời khóa trong ngày, lịch bảy ngày, lịch tháng âm dương với ngày vía và ngày trai
- Kinh dài chia phẩm, có mục lục; nghi thức tự chuyển sang phẩm kế sau khi hoàn mãn
- Đọc tiếp chỗ dang dở, lưu bài, tìm không dấu tới đúng đoạn
- Chuông, mõ, đếm niệm Phật, tự cuộn, cỡ chữ, ẩn hiện nghĩa
- Soạn nghi thức riêng, đổi lịch tuần, nhắc giờ bằng lịch điện thoại, sao lưu và khôi phục
- Máy đọc mọi bài bằng giọng tiếng Việt có trên thiết bị
- Nghe tụng mẫu 20 bài, trong đó Kinh Địa Tạng đủ 13 phẩm (tải về máy để nghe khi mất mạng), gắn tệp tụng của mình vào bất kỳ bài nào
- Đọc khi mất mạng (bản đặt trên web riêng)

## Các bước tiếp theo

1. **Thẩm định** phần dịch nghĩa, nhất là Pháp Hoa, Kim Cang và Dược Sư mới dịch. Đây là việc cần người làm, và nên làm trước khi phổ biến rộng.
2. **Tiếng người tụng cho 10 bài còn lại** (Pháp Hoa, Phổ Môn trọn phẩm và phần kệ, Kim Cang, Dược Sư, Pháp Cú, Từ Bi, Phước Đức, Lời sám hối và phát nguyện, Diệt định nghiệp chân ngôn), khi có bản ghi được phép dùng. Hiện các bài này nghe bằng máy đọc. Đã tìm trên Internet Archive tháng 12/2026: bộ Đàn Dược Sư 2011 của chùa Tầm Nguyên hầu hết là giảng pháp (dò mẫu, không thấy tụng kinh Dược Sư); vài bản tụng Pāli Việt chỉ do người đăng tự gắn nhãn phạm vi công cộng, chưa thấy người tụng cho phép, nên chưa dùng.
