# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added
- Giao diện sáng theo cài đặt của máy, để đọc được ngoài trời; giao diện tối giữ nguyên màu (`src/app/globals.css`, `src/app/layout.tsx`, `src/components/PanZoomChart.tsx`, `src/components/PremiumChart.tsx`).
- Một câu "So với số liệu ngày … bạn đã xem" trong thẻ trả lời: giá SJC đổi bao nhiêu, lời khuyên có đổi không. Lưu trên máy người dùng, so với lần xem của ngày trước nên mở lại trong ngày không mất tin (`src/lib/last-visit.ts`, `src/components/Dashboard.tsx`).
- Card Mức mua tháng này: ô "mức thường" (chỉ/tháng, lưu tại thiết bị trong `au-settings-v2`) và dòng quy đổi hệ số ra số chỉ cụ thể, làm tròn 0,05 chỉ — "×0.75" không còn bị đọc nhầm thành 0,75 chỉ (`src/components/BearDcaCard.tsx`, `src/lib/settings.ts`).
- Card Triển vọng: cờ "thị trường dữ" (σ ≥ 1.3× mức 2 năm, past-only) cảnh báo đáy có thể sâu hơn bảng, và chuông báo khi dải 2 năm gần trượt khỏi thực tế (`bear-downside-health.json` + Telegram) (`src/lib/bear-downside-view.ts`, `src/components/BearDownsideCard.tsx`, `scripts/notify.ts`). Study 6 cách dựng dải thay thế — không cách nào thắng card (`scripts/bear-downside-forecast-study.ts`, `docs/bear-downside.md`).
- Dự phòng lãi suất Fed từ NY Fed EFFR (trung bình tháng) khi FRED không phản hồi từ runner Actions (`scripts/fetch.ts`, `scripts/run.ts`).
- Giá nhẫn trơn 9999 theo thương hiệu (BTMC / BTMH) trên Dashboard và Time Machine (`src/components/Dashboard.tsx`, `src/app/page.tsx`).
- Bộ chọn thương hiệu nhẫn (BTMC / BTMH) lưu tại thiết bị (`au-settings-v2`), bảo toàn lựa chọn hãng khi đổi trọng số hoặc preset (`src/lib/settings.ts`).
- Lưu trữ lịch sử giá nhẫn theo thương hiệu độc lập tại `public/data/history/ring-gold.json`.
- `summary.json` lên `1.7`: `dataQuality` (tuổi dữ liệu từng đầu vào) và `macro` (DXY, lợi suất 10 năm, lãi suất Fed + sub-signal vĩ mô) để AI consumer đối chiếu tin tức (`src/lib/summary.ts`, `src/lib/data-quality.ts`, `docs/summary-json.md`).
- Telegram báo khi một đầu vào chuyển sang cũ/mất và khi có lại — một tin mỗi lần chuyển, không spam mỗi giờ (`scripts/notify.ts`).
- Cảnh báo khi Yahoo sửa ≥5 phiên GC=F quá khứ; cảnh báo Fed ghi tuổi cache (`scripts/run.ts`).

### Fixed
- Câu "So với số liệu ngày … bạn đã xem" và ngày của giá SJC lấy theo ngày trong nước, không theo phiên thế giới cuối: cuối tuần và ngày lễ câu này từng biến mất dù giá đã đổi (`src/lib/last-visit.ts`, `src/components/Dashboard.tsx`).
- Bằng chứng cạnh mức mua theo giai đoạn tính từ timeline mỗi lần build và luôn kèm tài sản: số chép tay cũ ghi nhầm "đợt 2013–2019" trong khi đo trên cả 17 năm, và không cho thấy lúc sụp nhanh tài sản ít hơn mua đều (`src/lib/evidence.ts`, `src/components/BearDcaCard.tsx`).
- Ngày chưa lấy được tỷ giá, biểu đồ theo ₫ vẫn vẽ giá SJC vì giá đó không cần tỷ giá (`src/lib/price-chart.ts`).
- README không còn khuyên bán khi chênh lệch SJC cao, trái với kết luận đã đo (`README.md`).
- Lỗi React #418 trên trang công khai khi xem ở múi giờ Việt Nam: giờ build luôn in theo giờ VN (`src/lib/version.ts`).
- Khi không lấy được tỷ giá USD/VND, tỷ giá hôm trước không còn bị ghi cứng thành số của hôm nay: dòng để trống, premium tính bằng tỷ giá gần nhất, lần chạy sau trong ngày ghi số thật. Trang và `summary.json` báo tỷ giá cũ theo tuổi thật (`src/lib/premium.ts`, `scripts/run.ts`).
- Khai báo icon của trang nên trình duyệt không còn tìm `favicon.ico` không tồn tại (`src/app/layout.tsx`).
- Số kiểm chứng cạnh preset và "MUA độ tin cao" tính từ timeline mỗi lần build thay cho hằng số chép tay: preset 3 tháng hiện 97,2% đúng với dữ liệu (trước in 99,1%), và CI hết đỏ giả — 178 lượt chạy liên tiếp từ 16/11 đỏ chỉ vì dữ liệu dài thêm (`src/lib/evidence.ts`, `src/lib/evidence.test.ts`; bỏ `scripts/calc-fusion-evidence.ts`, `scripts/verify-preset-evidence.ts`).
- Cảnh báo trên trang và trong `summary.json` (lên `1.8`) chỉ hiện khi dữ liệu thật sự quá hạn hoặc mất, theo đúng ngưỡng `dataQuality`: hết cảnh báo "không lấy được giá nhẫn hôm nay" nằm ngay trên giá nhẫn hôm nay, và "Fed cũ 23 ngày" suốt tháng (`src/lib/data-quality.ts`, `scripts/run.ts`, `docs/summary-json.md`).
- Cron dừng thay vì ghi đè `vn-gold.json` còn 1 dòng khi file lịch sử hỏng (`scripts/run.ts`).
- Cache lợi suất 10 năm gộp theo ngày thay vì so độ dài — cửa sổ Yahoo 20 năm trượt từng làm cache đóng băng (`scripts/run.ts`, `scripts/fetch.ts`).
- Thêm cache DXY (`public/data/history/dxy.json`): một lần Yahoo lỗi không còn xóa tín hiệu vĩ mô khỏi toàn bộ timeline (`scripts/run.ts`).
- Điểm Fed: làm tròn hiệu số lãi suất, mức tăng 0,25 không còn bị chấm −1 do sai số dấu phẩy động (08–09/2017) (`src/lib/criteria.ts`).
- Local sync dừng nếu không ở nhánh `main` và tự `git rebase --abort` khi conflict (`scripts/sync-vn-gold.ts`).
- Chuỗi giá Yahoo lấy từ mốc cố định 2006-09-25 thay cho cửa sổ 20 năm trượt — lịch sử quá khứ (xác suất săn đáy, mùa vụ, biến động) không còn tự đổi mỗi lần cron chạy (`scripts/fetch.ts`).
- Đồng bộ lại số kiểm chứng preset và "MUA độ tin cao" sau khi Yahoo sửa lịch sử GC=F ngày 15/09 (`src/lib/types.ts`, `src/lib/fusion.ts`, `docs/presets.md`, `docs/fusion.md`).
- CI "MUA độ tin cao" tính theo đợt độc lập thay vì mảng ngày đã lọc; hiển thị số đợt độc lập (9/6) thay cho số ngày (`scripts/calc-fusion-evidence.ts`, `scripts/monitor-fusion.ts`).
- Săn đáy: card live và Time Machine cùng dùng tầng chu kỳ để xét "đáy cao"; ô "strong" không còn khuyên "gom dứt khoát hơn" vì kiểm toán lịch sử cho thấy xác suất cao không đúng nhiều hơn (`src/components/Dashboard.tsx`, `src/lib/guidance.ts`).
- Biểu đồ chênh lệch bỏ lời khuyên thời điểm mua (≥p80 "đừng mua", ≤p20 "ít thiệt nhất") trái với quyết định hạ cấp premium 15/09 (`src/components/PremiumChart.tsx`).
- Chế độ trọng số tùy chỉnh không còn in bằng chứng của trọng số mặc định; bảng backtest chỉ tô sáng khi đúng trục đang xem (`src/components/Dashboard.tsx`).
- Service worker chỉ cache phản hồi thành công; bảng thiết lập khi đóng không còn nhận focus bàn phím (`public/sw.js`, `src/components/SettingsSheet.tsx`).
- Workflow chạy `npm test` sau deploy (báo Telegram khi fail) và không còn hủy lượt chạy dở (`.github/workflows/update-and-deploy.yml`).

- Cổng cảnh báo "đang sụp nhanh" của Săn đáy bật cả khi giá sụt ≥8% trong 42 phiên, không chỉ khi sụt ≥15% so với đỉnh mọi thời đại — những ngày cổng cũ bỏ sót mà máy báo ≥55% thì đúng 0/37 (`src/lib/bear-dca.ts`, `src/components/*`, `src/lib/as-of.ts`, `src/lib/summary.ts`).
- Tỷ giá của một ngày chỉ ghi một lần, và cả hai đường ghi đều dùng Vietcombank: premium cùng ngày không còn nhảy qua lại (`scripts/run.ts`, `scripts/backfill-vn.ts`, `scripts/fetch.ts`).
- `summary.json` lên `1.5`: `bottomHunter.crashMode` bật theo cổng mới (acute hoặc sụt ≥8%/42 phiên) và note nói rõ đây là độ tin cậy thấp (`src/lib/summary.ts`, `docs/summary-json.md`).
- Hợp nhất lịch sử tỷ giá USD/VND về Vietcombank: `scripts/migrate-usdvnd-vcb.ts` tính lại 532/593 dòng (chênh premium trung vị −0,57 điểm %, p50 13,35 → 12,88, p80 16,2 → 15,67). Trước đó lịch sử trộn Yahoo `VND=X` với Vietcombank nên các dòng không so được với nhau.
- Premium VN chỉ phụ thuộc ngày: dùng giá đóng cửa phiên trước ngày VN và tính lại từ chuỗi Yahoo hiện tại mỗi lần chạy — trước đây cùng một ngày lệch tới 4,2 điểm % tùy giờ cron (`src/lib/premium.ts`, `scripts/run.ts`, `scripts/backfill-vn.ts`).
- cafef không còn ghi giá SJC của hôm qua thành hôm nay (`scripts/fetch.ts`).
- Ngưỡng nhẫn–miếng lấy từ phân bố đo được: nhẫn đắt hơn miếng 0–2% là bình thường, không còn báo "sốt bất thường" gần như mọi ngày (`src/lib/criteria.ts`).
- Bước commit dữ liệu của workflow rebase bằng `-X ours`: dòng giá nhẫn máy nhà vừa push không còn bị commit của Actions đè (`.github/workflows/update-and-deploy.yml`).

### Changed
- Trang mở đầu bằng một hai câu nói: tháng này mua bao nhiêu, có tín hiệu mua thêm không, kèm giá SJC và nhẫn. Mỗi lý do bên dưới mở ra bằng chứng của chính nó; "Vì sao" tách khỏi "Bối cảnh" vì mức gần đáy và chênh lệch SJC không quyết định mua hay không. Lúc hai lời khuyên khác nhau thì trang nói rõ vì sao (`src/components/Dashboard.tsx`, `src/app/globals.css`).
- Màn hình từ 1000px chia hai cột: câu trả lời và giá bên trái, biểu đồ cao hơn ghim bên phải, nên chọn ngày là thấy ngay câu trả lời đổi (`src/app/globals.css`, `src/components/Dashboard.tsx`).
- Chữ trên trang nói bằng lời thường, mỗi điều một lần: hết "preset", "percentile", "radar", "Bear", "backtest"; câu miễn trừ chỉ còn ở chân trang; người cần bán có mục riêng; ô giải thích ⓘ thành mục "Cách đọc" ngay dưới số liệu. Màu đỏ chỉ dành cho giá giảm và lỗi. Bảng điểm tổng hợp gọi theo khoảng điểm thay cho "vùng bán" (`src/components/*`, `src/lib/guidance.ts`, `src/lib/bear-dca.ts`, `src/lib/criteria.ts`).
- Trang chỉ còn một biểu đồ giá: chọn một ngày thì mọi phần, kể cả Triển vọng, lật sang ngày đó; thanh ghim đáy màn hình đổi từng phiên, nhập ngày, cho biết giá thế giới sau 1, 3, 6 tháng và về hôm nay. Bỏ mục Máy thời gian và biểu đồ riêng của Triển vọng; nút nhảy theo đợt báo mua, dấu vùng điểm thấp và ngưỡng thử nằm ngay dưới biểu đồ; thêm khoảng 5 và 10 năm. Phiên mới nhất dùng đúng số của hôm nay, không còn hai điểm khác nhau cho cùng một ngày (`src/components/PriceChart.tsx`, `src/components/AsOfBar.tsx`, `src/components/BearDownsideCard.tsx`, `src/components/Dashboard.tsx`).
- Biểu đồ: vuốt dọc trên biểu đồ cuộn được trang, lăn chuột chỉ phóng to khi giữ Ctrl/⌘; nhãn ngày và giá nằm ngoài vùng vẽ, không còn đè lên đường giá; đơn vị mặc định là ₫/chỉ khi khoảng thời gian đang chọn có đủ tỷ giá VN (`src/components/PanZoomChart.tsx`, `src/components/PriceChart.tsx`, `src/components/PremiumChart.tsx`, `src/lib/price-chart.ts`).
- Thiết lập hỏi đúng hai điều: định giữ vàng bao lâu và mỗi tháng mua bao nhiêu chỉ; ô "Mua đều tháng này" mở thẳng chỗ nhập số chỉ (nhận cả "1,5"). Trọng số thô nằm trong phần gập, có nút về mặc định, nên không còn chạm nhầm là rời chế độ đã kiểm chứng (`src/components/SettingsSheet.tsx`, `src/components/AnswerCard.tsx`, `src/components/BearDcaCard.tsx`, `src/lib/settings.ts`).
- Màn hình đầu trả lời thẳng hai câu hỏi cạnh nhau: "Canh đợt mua" và "Mua đều tháng này" (số chỉ và số tiền), kèm 3 lý do ngắn; giá SJC, nhẫn và thế giới gộp vào một bảng gọn; nút thiết lập lên đầu trang nên không còn che biểu đồ (`src/components/AnswerCard.tsx`, `src/components/PriceBlock.tsx`, `src/components/Dashboard.tsx`).
- Số kiểm chứng của ba kỳ hạn nằm trong một bảng, có mức nền và số đợt độc lập, thay cho ba chỗ lặp lại (`src/components/EvidenceTable.tsx`).
- Trang bấm được sau 1,3 giây thay vì 3,2 giây trên mạng chậm (đo giả lập 4G chậm, máy yếu): `index.html` từ 4,7 MB còn 0,23 MB, tổng tải lần đầu từ 438 KB còn 339 KB. Lịch sử từng ngày tải sau màn hình đầu, có nút thử lại khi lỗi và lời nhắc khi nó cũ hơn giá đầu trang; bỏ phần dữ liệu phanh tích lũy và lịch sử săn đáy không dùng tới; hai mục nặng chỉ dựng khi mở; đồng hồ vẽ lại mỗi 30 giây thay vì mỗi giây (`src/app/page.tsx`, `src/components/Dashboard.tsx`).
- Chữ để đọc tối thiểu 14px; thanh công cụ biểu đồ xuống dòng thay vì bị cắt trên điện thoại (`src/app/globals.css`, `src/components/PriceChart.tsx`).
- Săn đáy hiển thị theo bậc ("Cao hơn / Ngang / Thấp hơn bình thường") kèm tỉ lệ nền từng giai đoạn thay cho số %: % bị hiệu chuẩn ngược ở vùng cao (máy nói 60–80% đúng ~26%), còn thứ hạng bậc đúng ở cả hai giai đoạn. Đang sụp nhanh thì bậc cao tự hạ một bậc. Gợi ý hành động, Time Machine và `summary.json` 1.6 (`tier`, `tierEvidence`) dùng chung (`src/lib/bottom-tier.ts`, `src/components/BottomGauges.tsx`, `src/lib/as-of.ts`, `src/lib/summary.ts`).
- Preset 3 và 6 tháng: bỏ câu "cò súng đã kiểm chứng 2 giai đoạn", nói rõ mô phỏng tuyển chọn trung thực chỉ giữ lợi thế ở preset 1 tháng (`src/components/Dashboard.tsx`, `src/components/SettingsSheet.tsx`, `src/lib/as-of.ts`).
- Hero hiện số đợt độc lập thay cho số ngày và kèm cảnh báo selection bias; nhãn n của Săn đáy nói rõ cửa sổ chồng nhau thay cho "hiệu dụng ≈202" (`src/components/Dashboard.tsx`, `src/components/BottomGauges.tsx`).
- Bỏ các câu "gom rải", "tránh mua", "hạn chế mua", "so với 3 năm", "19 tháng" đã lỗi thời (`src/lib/criteria.ts`, `src/lib/summary.ts`, `src/components/*`).
- Thu thập giá nhẫn độc lập từng nguồn: lỗi SJC/CafeF/tỷ giá không làm mất hoặc ghi đè giá nhẫn đã thu thập (`scripts/backfill-vn.ts`).
- Đọc và kiểm tra `vn-gold.json` trước khi ghi bất cứ file nào: lịch sử hỏng không còn để lại `ring-gold.json` dở dang làm kẹt các lần đồng bộ sau (`scripts/backfill-vn.ts`).
- Lỗi lịch sử nhẫn không còn chặn việc thu thập giá SJC — vẫn báo lỗi, nhưng sau khi dữ liệu SJC đã lưu (`scripts/backfill-vn.ts`).
- Báo giá trùng giá không ghi đè bản ghi cũ, giữ nguyên thời điểm nguồn công bố (`src/lib/ring-gold.ts`).
- BTMC chỉ lấy qua API (đã tự thử lại); bỏ đường dự phòng HTML vì trang web niêm yết tên sản phẩm khác, dễ trộn hai sản phẩm vào một chuỗi giá (`scripts/ring-gold.ts`).
- Cập nhật cặp nhẫn nguyên khối (atomic pair), không ghép giá khác thời điểm (`scripts/backfill-vn.ts`, `src/lib/ring-gold.ts`).
- Local sync kiểm tra preflight sạch và giới hạn allowlist chỉ 2 file lịch sử (`scripts/sync-vn-gold.ts`).

### Documentation
- `CLAUDE.md` gọn từ 48 KB còn 17 KB: mỗi quy tắc còn một dòng lý do và đường dẫn, các ý đã đóng gom vào một bảng; phần tường thuật chuyển nguyên văn sang doc chủ đề và `docs/data-sources.md`.
- Study "thị trường êm" (biên độ phiên hẹp từ dữ liệu OHLCV) làm tín hiệu Săn đáy: NO-GO 0/12 — không ô nào vượt placebo ở giai đoạn 2009–2018; tín hiệu mạnh 2019–2026 chỉ là hiệu ứng thời kỳ tăng giá ít biến động (`scripts/calm-bottom-study.ts`, `docs/bottom.md`).
- Hướng dẫn đồng bộ SJC trên Windows và Android: làm rõ giới hạn không thể lấp bù nhẫn khi máy tắt và cơ chế 2 file lịch sử độc lập (`docs/sync-vn-gold-setup.md`, `docs/sync-vn-gold-setup-android.md`).