# Thuyết trình kết quả Sprint 2 và tiến độ Sprint 3

Cập nhật ngày 10/12/2026. Trình bày dựa trên bản demo local của nhánh `feat/57-provider-onboarding-demo` và trạng thái issue GitHub tại thời điểm kiểm tra.

## 1. Mở đầu

Sprint 2 tập trung vào hành trình Traveler: tìm địa điểm, hiểu dữ liệu đang có, xem chi tiết và đưa điểm đã chọn vào chuyến đi. Sprint 3 mở rộng sang cộng tác nhóm, đánh giá, Provider và Admin.

## 2. Những gì đã làm được trong Sprint 2

| Hạng mục | Có thể trình diễn trên demo | Giới hạn hiện tại |
| --- | --- | --- |
| Bản đồ Explore | Bản đồ Goong, tìm địa điểm theo từ khóa, xem kết quả và hành động **Add to Trip**. Demo đã kiểm tra tải tile và API tìm kiếm. | Cần Goong Map Tiles key và REST key khi chạy ở máy mới. |
| Danh mục, lọc thủ công và chi tiết | Lọc loại địa điểm, khu vực và giá tối đa. Có phân trang, mở **Details**, quay lại vẫn giữ lựa chọn. Đã import 9.888 bản ghi có nguồn. | Một số địa điểm chưa có giá, ảnh riêng, đánh giá hoặc thông tin về nguyên liệu. Bộ lọc dị ứng không xếp các địa điểm thiếu bằng chứng vào kết quả phù hợp. |
| Chi tiết mẫu và UI | Sáu địa điểm mẫu xuất hiện trước kết quả Goong nếu khớp từ khóa. Trang mẫu có ảnh, giá tham khảo, thông tin dị ứng, thực đơn khi có, và phần đánh giá minh họa theo PR #65. | Đánh giá, tóm tắt và liên hệ ở các mẫu phục vụ trình diễn. Người dùng chưa có API đánh giá hoạt động trên demo. |
| Chuyển sang lập lịch | Từ thẻ địa điểm, **Add to Trip** mở quy trình lập lịch cho chuyến hiện tại hoặc mở biểu mẫu tạo chuyến nếu chưa có chuyến. Luồng đã được thử trên giao diện. | Đề xuất lịch nhóm và phê duyệt giữa các thành viên là phần việc tiếp theo. |

Các issue Sprint 2 vẫn mở trên GitHub. Khi thuyết trình, dùng cụm **đã chạy được trên demo** và dành phần nghiệm thu đầy đủ cho [#36](https://github.com/VuxLaan156/ViVu/issues/36) và [#37](https://github.com/VuxLaan156/ViVu/issues/37). Phần danh mục và chi tiết thuộc [#33](https://github.com/VuxLaan156/ViVu/issues/33).

## 3. Phần đã có logic cơ bản và chưa đưa vào hoạt động

**Lọc bằng ngôn ngữ tự nhiên** đã có logic cơ bản trên nhánh tính năng: đọc câu truy vấn và chuyển thành bộ lọc có cấu trúc. Chưa tích hợp luồng này vào bản demo đang chạy. Ô tìm kiếm hiện tại nhận từ khóa, còn loại địa điểm, khu vực, giá và dị ứng được chọn thủ công. Trước khi bật luồng ngôn ngữ tự nhiên, cần kiểm tra cùng nhóm về câu truy vấn mơ hồ, xử lý khi dịch vụ mô hình gián đoạn và cách giữ điều kiện dị ứng. [Issue #34](https://github.com/VuxLaan156/ViVu/issues/34)

**Gợi ý thứ tự lịch trình** cần được nghiệm thu riêng theo luồng chọn hoạt động, xem trước và xác nhận. Phần **Add to Trip** được demo ở trên chỉ minh họa việc chuyển một địa điểm đã chọn sang lập lịch. [Issue #35](https://github.com/VuxLaan156/ViVu/issues/35)

## 4. Sprint 3 đang làm gì và còn gì chưa xong

| Hạng mục | Đang có | Còn phải làm |
| --- | --- | --- |
| Dữ liệu địa điểm | Đang thu thập dữ liệu có nguồn cho điểm tham quan, quán ăn và khách sạn. Snapshot Sprint 2 là dữ liệu nền để chạy demo. | Bổ sung, kiểm tra và ghi nguồn cho địa chỉ, giá vé, thực đơn, giá phòng, ảnh được phép dùng và ngày kiểm tra. [#58](https://github.com/VuxLaan156/ViVu/issues/58) |
| Provider onboarding | Bản demo đã lưu hồ sơ theo tài khoản thật, hỗ trợ nháp, gửi duyệt và hiển thị trạng thái hoặc lý do từ chối. | Tích hợp hàng đợi và quyết định của Admin, quyền Provider và vòng đời danh mục dịch vụ. [#57](https://github.com/VuxLaan156/ViVu/issues/57) · [#59](https://github.com/VuxLaan156/ViVu/issues/59) · [#60](https://github.com/VuxLaan156/ViVu/issues/60) |
| Cộng tác và ngân sách | PR frontend đã có màn hình mời thành viên, chi tiêu VND và đề xuất lịch nhóm để xem trước. | Nối API, kiểm tra quyền, lưu đề xuất và lượt đồng ý theo thành viên, rồi cho chủ chuyến thêm điểm đã chọn vào lịch. [#53](https://github.com/VuxLaan156/ViVu/issues/53) · [#54](https://github.com/VuxLaan156/ViVu/issues/54) · [#62](https://github.com/VuxLaan156/ViVu/issues/62) |
| Đánh giá và tóm tắt | UI mẫu thể hiện đánh giá tùy chọn, danh sách công khai và dẫn chứng từ tóm tắt. | Lưu đánh giá, phân quyền ảnh minh chứng, kiểm duyệt, tính lại số liệu công khai và làm mới tóm tắt khi nguồn thay đổi. [#55](https://github.com/VuxLaan156/ViVu/issues/55) · [#56](https://github.com/VuxLaan156/ViVu/issues/56) · [#61](https://github.com/VuxLaan156/ViVu/issues/61) |
| Tích hợp và nghiệm thu | Đã có bản demo để trình bày và PR frontend để review. | Chốt UX, ma trận quyền, ERD và hợp đồng API. Sau đó kiểm tra end-to-end các luồng Traveler, Provider và Admin. [#52](https://github.com/VuxLaan156/ViVu/issues/52) · [PR #65](https://github.com/VuxLaan156/ViVu/pull/65) |

## 5. Kịch bản demo khoảng 5 phút

1. **Mở Explore.** Bấm mũi tên lần đầu và tìm `Hoi An`. Chỉ vào địa điểm mẫu, nhãn nguồn Goong và hai nút **Details** / **Add to Trip**.
2. **Mở Chi tiết.** Chọn Quán Cơm Nhà Hội An. Chuyển sang tiếng Việt, cuộn qua thông tin cơ bản, thực đơn, liên hệ và đánh giá mẫu. Bấm **Xem dẫn chứng** để chuyển tới đánh giá tương ứng.
3. **Minh họa bộ lọc.** Quay về kết quả. Bấm mũi tên để mở panel rộng, chọn loại địa điểm hoặc khu vực. Giải thích rằng giá chưa biết và thông tin dị ứng chưa xác minh được hiển thị rõ.
4. **Nối với chuyến đi.** Từ một kết quả, bấm **Add to Trip** và cho thấy bước tiếp theo trong lập lịch hoặc tạo chuyến.
5. **Chốt Sprint 3.** Mở **Profile** để chỉ luồng nộp hồ sơ Provider. Nêu rõ các mảng đang làm tiếp gồm dữ liệu, tích hợp API, cộng tác, đánh giá và xét duyệt Admin. Kết thúc bằng việc xác nhận lọc ngôn ngữ tự nhiên đã có logic cơ bản và đang chờ tích hợp.

Xem [hướng dẫn chạy demo](demo-setup-vi.md) và [backlog Sprint 3 ở PR #51](https://github.com/VuxLaan156/ViVu/blob/73accdd32169e9fc14561e9de3bb0e7f0c8238c5/docs/planning/sprint-3-backlog.md).
