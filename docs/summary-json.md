# AUVN summary JSON

Snapshot công khai cho AI assistant và consumer máy đọc:

`https://hnb-rabear.github.io/auvn/data/summary.json`

File được tạo cuối mỗi lần `npm run collect`. Consumer chỉ đọc kết luận sẵn; không cần cào HTML hay tính lại điểm.

## Phiên bản

`schemaVersion` hiện là `"1.8"`. Consumer nên từ chối hoặc chuyển sang parser tương ứng khi major version không hỗ trợ. Thêm hoặc đổi nghĩa field phải cập nhật tài liệu và version.

- `1.8`: `warnings` **đổi nghĩa (thu hẹp)** — theo tuổi dữ liệu thật thay vì theo từng lần gọi nguồn bị lỗi (trừ tỷ giá USD/VND). Không đổi tên/kiểu field; consumer cũ không cần sửa, chỉ thấy ít câu hơn.
- `1.7`: thêm `dataQuality` (tuổi DỮ LIỆU từng đầu vào: `xau`, `dxy`, `yield10y`, `fed`, `sjc`, `ring`, `usdVnd` — mỗi mục `{asOfDate, source, ageDays, maxAgeDays, status}`, `status` = `ok` / `stale` / `missing`, tuổi tính theo ngày lịch VN của lần chạy (trường nội bộ `runDate` của analysis.json, ≈ ngày VN của `generatedAt`), không phải `dataDate` (ngày bar XAU cuối — nếu dùng nó thì XAU không bao giờ bị báo cũ và tuổi VN âm cuối tuần); ngưỡng `maxAgeDays` lấy từ `MAX_AGE_DAYS` trong `src/lib/data-quality.ts`: xau/dxy/yield10y 5, fed 45, sjc 4, ring 2, usdVnd 4 ngày) và `macro` (`levels`: `dxy`, `us10y` danh nghĩa, `fedFunds`, `fedAsOf`; `signals`: sub-signal vĩ mô y nguyên của engine, điểm −2..+2 + giải thích tiếng Việt). Cùng đợt, `market.vnPremiumPct` / `premiumGate.premiumP80` và lịch sử premium đổi MỘT LẦN vì premium giờ chỉ phụ thuộc ngày (close phiên trước ngày VN, tính lại từ chuỗi Yahoo hiện tại): p20/p50/p80 7,01/12,76/15,55 → 6,92/12,23/14,96 (595/620 dòng đổi). Không phải thị trường đổi. `market.worldVndPerLuong`, `vnPremiumPct`, `vnPremiumVnd` giờ cùng tính từ giá đóng cửa phiên trước ngày của dòng VN hiệu lực; `market.xauUsd` vẫn là bar mới nhất (có thể đang chạy) — đừng tự nhân `xauUsd × usdVnd` để so với `worldVndPerLuong`. Không bỏ field nào.
- `1.6`: thêm `bottomHunter.cycle.tier` / `swing.tier` (`"high"` / `"normal"` / `"low"`) và `tierEvidence` (`{train, test}` mỗi bên `{favPct, basePct, n, clusters}`) — **trục nên đọc**. `prob` giữ nguyên nhưng giờ ghi rõ là số thô bị hiệu chuẩn ngược ở vùng cao (walk-forward: máy nói 60–80% thì đúng ~26%); chỉ thứ hạng bậc là bền ở cả hai giai đoạn. Khi `crashMode = true`, `tier` đã tự hạ `high` → `normal` (nhóm cao lúc sụp nhanh đo được chỉ ngang nền). Không bỏ field nào.
- `1.5`: `bottomHunter.crashMode` **đổi nghĩa (mở rộng)** — bật khi pha `acute` HOẶC giá sụt ≥8% so với đỉnh 42 phiên (trước chỉ `acute`). Không đổi tên/kiểu field; consumer làm đúng hướng dẫn cũ (đọc `probUnweighted` khi `true`) không cần sửa code, chỉ sẽ thấy cờ bật thường hơn. Cùng đợt: lịch sử premium hợp nhất tỷ giá về Vietcombank nên `premiumP80` (và `vnPremiumPct` quá khứ) có một bước nhảy một lần (p80 16,2 → 15,67) — không phải thị trường đổi.
- `1.4`: **BREAKING** — `signals.premiumGate.blocksBuying` đổi tên thành `expensiveVsWorld` và đổi NGHĨA: chênh VN cao giờ là ghi chú chi phí, không còn chặn gợi ý mua. Consumer đang dùng `blocksBuying` để hoãn mua phải bỏ logic đó (bằng chứng: `scripts/premium-gate-study.ts`).
- `1.3`: thêm `changed` (khác biệt so lần sinh trước, để consumer poll nhiều lần/ngày không phải tự giữ state). `bottomHunter.isBottomStart` giờ yêu cầu `signalHistory` cùng ngày với `dataDate`. Số thập phân của `accumulation.bearDca` và `accumulation.pricePercentile2y` làm tròn 4 chữ số.
- `1.2`: thêm `bottomHunter` (kết quả Bottom Hunter hiện tại + cờ khởi đầu vùng đáy) và `market.changes` (biến động so phiên trước). Consumer không cần tải `bottom.json` (769 KB) hay `history/vn-gold.json` nữa.
- `1.1`: thêm `signals.premiumGate`; `modelHealth.overall` thu hẹp về các lớp sinh kết luận và thêm `degradedLayers`/`insufficientLayers`.
- `1.0`: bản đầu.

## Trường chính

- `generatedAt`: thời điểm tạo snapshot, ISO 8601 UTC.
- `dataDate`: ngày phiên giá mới nhất, dạng `YYYY-MM-DD`.
- `stale`, `staleDays`: trạng thái và số ngày dữ liệu cũ theo phân tích AUVN.
- `market`: giá thị trường hiện tại.
  - `xauUsd`: USD/oz.
  - `sjcBuy`, `sjcSell`, `ringBuy`, `ringSell`, `worldVndPerLuong`, `vnPremiumVnd`: VND/lượng (`worldVndPerLuong` = giá thế giới quy đổi từ giá đóng cửa phiên trước ngày của dòng VN hiệu lực, không phải từ `xauUsd` mới nhất).
  - `ringDate`: ngày báo giá nhẫn, hoặc `null`.
  - `usdVnd`: VND/USD.
  - `vnPremiumPct`: premium SJC so với giá thế giới, đơn vị `%`.
  - `changes`: biến động so mốc lịch sử liền trước, hoặc `null` khi lịch sử có dưới hai mốc.
    - `prevDate`: ngày của mốc dùng làm gốc so sánh — entry cuối cùng trong lịch sử VN có ngày nhỏ hơn `dataDate`.
    - `xauUsd`, `sjcSell`, `ringSell`, `vnPremiumPct`: giá trị hôm nay trừ giá trị tại `prevDate`, cùng đơn vị với field gốc. Bên nào thiếu giá thì delta là `null`, không phải `0` — nhẫn thường thiếu, xem `dataQuality.ring`.
    - Lịch sử VN ghi cả ngày không có báo giá mới (cuối tuần, nghỉ lễ) bằng cách chép lại giá hôm trước. Delta bằng `0` vì vậy có thể là "thị trường đứng giá" HOẶC "hôm nay không có báo giá mới" — đối chiếu `dataDate` và `sourceFreshness.vnGold` trước khi kết luận.
- `changed`: khác biệt so snapshot sinh lần trước. Dành cho consumer quét nhiều lần mỗi ngày: đọc field này thay vì tự lưu state cục bộ, tránh cảnh mất file là mất tín hiệu và hai máy báo lệch nhau.
  - `sincePrevRun`: `dataDate` đã đổi. Là `true` khi không có snapshot cũ để so — mặc định thiên về "có thể mới", không ru ngủ.
  - `newBuySignals`, `lostBuySignals`: id preset vừa bật hoặc vừa mất cờ `isBuy`.
  - `bottomStartToday`: bản sao của `bottomHunter.isBottomStart`, để mọi tín hiệu cần cảnh báo nằm chung một chỗ.
  - `phaseChanged`: pha Bear DCA khác lần trước. Là `false` khi không có snapshot cũ (không biết thì không báo động).
- `bottomHunter`: kết quả Bottom Hunter hiện tại, lớp NGỮ CẢNH nằm ngoài trục mua.
  - `cycle`, `swing`: hai tầng đáy, mỗi tầng gồm `bin`, `prob`, `ci`, `probUnweighted`, `n`. Không kèm `drivers` (chỉ web cần).
  - `n` đếm quan sát trên lưới thưa ba phiên, và các cửa sổ lợi suất chồng lên nhau — đây KHÔNG phải số mẫu độc lập. `n` lớn với `ci` hẹp không đồng nghĩa độ chắc chắn cao; xem `docs/bottom.md`.
  - `crashMode`: `true` khi Bear DCA ở pha `acute` **HOẶC** giá sụt ≥8% so với đỉnh 42 phiên (nới 2026-09-25, `isCrashDisplayMode` — cổng cũ chỉ xét độ sâu so với đỉnh mọi thời đại nên bỏ sót 37 ngày prob≥55% đúng 0/37). Từ 1.6, khi cờ bật thì `tier` đã tự hạ `high` → `normal` (nhóm cao lúc sụp nhanh đo được chỉ ngang nền) — consumer đọc `tier` không cần tự xử lý thêm.
  - `cycle.tier` / `swing.tier` (1.6): bậc `"high"` / `"normal"` / `"low"` — **trục nên đọc**. `tierEvidence.train/test` cho tỉ lệ near-bottom lịch sử của CHÍNH bậc đó (`favPct`), tỉ lệ nền của cùng giai đoạn (`basePct`), số ngày lưới (`n`) và số đợt độc lập (`clusters`). Chỉ so `favPct` với `basePct` cùng giai đoạn; đừng gộp hai giai đoạn (nền chênh ~31% vs ~50%).
  - `cycle.prob` / `swing.prob`: số THÔ, hiệu chuẩn ngược ở vùng cao — đừng dùng làm xác suất.
  - `isBottomStart`: `true` khi phiên `dataDate` là cạnh lên vào bin đáy cao nhất (`cycleBin` chuyển từ khác `3` sang `3`). So sánh theo phiên giao dịch liền trước trong lịch sử, không phải theo ngày lịch — cuối tuần không có phiên. Luôn là `false` khi lịch sử tín hiệu chưa chạy tới `dataDate` (Bottom Hunter lỗi trong khi phần còn lại của cron vẫn chạy): thà im lặng còn hơn báo cạnh lên của một ngày cũ như thể hôm nay.
  - `lastBottomStartDate`, `daysSinceBottomStart`: cạnh lên gần nhất (kể cả hôm nay) và số ngày dương lịch từ đó tới `dataDate`. Bằng `0` khi `isBottomStart` là `true`; cả hai là `null` khi lịch sử chưa từng vào bin `3`.
- `signals.presets`: ba preset `1m`, `3m`, `6m`. Mỗi mục có điểm hiện tại, ngưỡng mua, cờ `isBuy`, và `pointsToThreshold`. Khoảng cách bằng `0` khi đang báo mua, ngược lại là số điểm còn thiếu, làm tròn một chữ số thập phân.
- `signals.consensus`: số preset đang báo mua, tổng số preset, vùng và kết luận tổng hợp.
- `signals.radarContext`: composite mặc định chỉ làm ngữ cảnh; `isHeadwind` báo gió ngược khi vùng radar là `sell` hoặc `strong-sell`.
- `signals.premiumGate.expensiveVsWorld`: `true` khi chênh VN ≥ p80 lịch sử tự thu thập — nghĩa là **đang mua đắt hơn giá thế giới quy đổi**. Đây là CHI PHÍ, không phải tín hiệu đợi: đừng dịch thành "hoãn mua". `premiumP80` là `null` khi chưa đủ lịch sử (< 90 ngày) để xếp hạng, khi đó cờ luôn `false`. **Đổi tên từ `blocksBuying` ở 1.4** — tên cũ mô tả một cổng chặn không còn tồn tại.
- `accumulation.effectiveBuyMultiplier`: hệ số mua hiệu lực từ Bear DCA.
- `accumulation.bearDca`: toàn bộ pha và lý do Bear DCA hiện tại.
- `accumulation.pricePercentile2y`: percentile giá trong dải hai năm, từ `0` đến `1`, hoặc `null`.
- `accumulation.twoYearBrake`: phanh chống FOMO riêng, gồm hệ số, trạng thái, lý do và cờ provisional. Phanh này không được nhân vào `effectiveBuyMultiplier`.
- `modelHealth.overall`: `ok`, `degraded`, hoặc `insufficient`.
  - `degraded` khi một lớp SINH KẾT LUẬN (preset `1m`/`3m`/`6m`, fusion 3m, Bear DCA) mất phong độ trên dữ liệu mới — đúng điều kiện web hiện cảnh báo.
  - `insufficient` chỉ khi thiếu bằng chứng preset (không đủ ba preset).
  - Lớp ở trạng thái `insufficient` KHÔNG ghim `overall`. `insufficient` nghĩa là chưa đủ chu kỳ để chấm điểm, không phải kết luận sai: Bear DCA nằm ở trạng thái này liên tục từ 2026-07 vì mới có 3 chu kỳ gấu trong khi cần 6. Bottom Hunter và phanh 2 năm là ngữ cảnh nên cũng không ghim `overall`.
- `modelHealth.degradedLayers`, `modelHealth.insufficientLayers`: tên mọi lớp đang có vấn đề, kể cả lớp ngữ cảnh và lớp chưa đủ dữ liệu. Các health object gốc nằm cùng nhóm để consumer đọc chi tiết.
- `warnings`: câu tiếng Việt cho người đọc, chỉ xuất hiện khi một đầu vào thật sự quá hạn hoặc mất (cùng ngưỡng với `dataQuality`), khi lợi suất phải dùng nguồn dự phòng khác loại, hoặc khi Yahoo sửa giá quá khứ. Một lần gọi nguồn hỏng mà số đã lưu còn trong hạn KHÔNG tạo cảnh báo (từ 2026-12-24). SJC cũ báo ở `stale`/`staleDays`.
- `sourceFreshness`: thời điểm từng nguồn, hoặc `null` khi analysis cũ chưa có thông tin này.

- `dataQuality` (1.7): chất lượng từng đầu vào; `null` khi analysis cũ chưa ghi. Giá cũ KHÔNG bị null hóa — `market.ringSell` vẫn là giá nhẫn biết được gần nhất, `dataQuality.ring.status = "stale"` cho biết nó cũ bao nhiêu ngày.
- `macro.levels`, `macro.signals` (1.7): bối cảnh vĩ mô để đối chiếu tin tức. `us10y` là `null` khi engine đang dùng lợi suất THỰC dự phòng.

Giá chưa có dùng `null`, không dùng `0`.

## Quy tắc consumer

1. Chỉ `signals.presets[*].isBuy` là tín hiệu mua thật.
2. `signals.consensus` chỉ đếm tín hiệu từ preset đã kiểm chứng riêng. Mức đồng thuận không chứng minh độ chính xác cao hơn.
3. Không dùng `signals.radarContext.composite` hoặc `zone` làm cò súng mua. Radar chỉ cho ngữ cảnh và gió ngược.
4. Dùng `accumulation.effectiveBuyMultiplier` cho quy mô mua. Không tự nhân thêm `twoYearBrake.multiplier`.
5. `signals.premiumGate.expensiveVsWorld = true` là ghi chú CHI PHÍ (đang trả cao hơn giá thế giới quy đổi), KHÔNG phải lệnh hoãn mua và không phủ quyết `isBuy`. Lời khuyên "đợi chênh hạ" đã bị gỡ ở 1.4 vì đo ra sai dấu ở kỳ hạn của chính nó (H=5 phiên, 40 cụm độc lập, −5,2pt). Không tự so lại `vnPremiumPct` với ngưỡng nào khác.
6. `bottomHunter` là ngữ cảnh, không phải tín hiệu mua — quy tắc 1 vẫn giữ nguyên. `prob` cao không thay cho `isBuy`.
7. Đọc `bottomHunter.*.tier`, không đọc `prob`/`probUnweighted` như xác suất. `tier` đã tính sẵn cổng sụp nhanh (`crashMode`).
8. `bottomHunter.isBottomStart` chỉ báo điểm khởi đầu gom rải, không bảo đảm đã tới đáy. Chất lượng tín hiệu phụ thuộc chế độ thị trường: win 6 tháng 92–93% giai đoạn từ 2019, nhưng chỉ 61–69% trong giai đoạn gấu trước 2019 (`docs/bottom.md`). Đừng phát biểu như một xác suất chạm đáy.
9. Dùng `changed` để biết có gì mới, đừng tự lưu state cục bộ. `changed.sincePrevRun = false` và mọi mảng rỗng nghĩa là lần quét này không có gì đáng báo.
10. Kiểm tra `stale`, `warnings`, `modelHealth.overall`, và `sourceFreshness` trước khi đưa kết luận. `modelHealth.degradedLayers` chứa lớp ngữ cảnh thì chỉ chiết khấu phần ngữ cảnh, không chiết khấu tín hiệu preset. `insufficientLayers` không phải lý do để chiết khấu kết luận — đó là lớp chưa đủ chu kỳ để chấm điểm.
11. Đây là hỗ trợ quyết định, không phải dự báo hay cam kết lợi nhuận.
12. Đọc `dataQuality` TRƯỚC: trường nào `stale`/`missing` thì nói ra đầu tiên, kèm `ageDays`, rồi mới kết luận.
13. Tin tức kinh tế/chính trị được dùng để GIẢI THÍCH trạng thái và nêu rủi ro (ví dụ map tin Fed / USD / lợi suất vào `macro.signals` tương ứng). Tin tức KHÔNG ghi đè `isBuy`, không đổi `effectiveBuyMultiplier`, không sinh xác suất mới.
14. VIX, chỉ số rủi ro địa chính trị (GPR), dầu, lạm phát kỳ vọng (breakeven), M2 và vị thế COT đã được kiểm định và LOẠI làm tín hiệu cho vàng trong dự án này — chỉ dùng làm màu bối cảnh, không cộng vào kết luận.
15. Ngày họp FOMC không phải tín hiệu canh thời điểm: biến động giá vàng ngày FOMC đo được NHỎ hơn ngày thường (136 cuộc họp 2009–2026, `docs/sell-zone.md`).
