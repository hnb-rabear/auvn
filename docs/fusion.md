# Fusion composite ∧ đáy — tầng "MUA độ tin cao": phương pháp & bằng chứng

Cập nhật: 2026-06-19 (tuyển chọn gốc trên preset v3) · 2026-07-05 (re-validated trên preset 3m **v4**, xem section cuối). Sinh bởi `scripts/fusion-study.ts` (offline trên `public/data/timeline.json`).

## Câu hỏi
Ghép tín hiệu mua composite với lớp Bottom Hunter (vùng đáy) có cải thiện precision/recall/timing
một cách bền vững qua 2 giai đoạn không — hay composite-gốc đã là tốt nhất?

## Phương pháp
Offline trên timeline 4.275 ngày (2009–2026). Chia train <2019 / test ≥2019. "Đúng" = lợi suất H
phiên sau tín hiệu > 0. excess = precision − baseline (mua ngày bất kỳ). CI 95% block-bootstrap
(block=H/3) vì lưới dày (step=1) ⇒ tín hiệu bắn chùm. Ba cơ chế: A=hợp nhất (OR), B=xác nhận chéo
(AND, composite-buy ∧ cycleBin==3), C=gấp oversold vào composite (grid 5D).

## Kết quả — chỉ B ở kỳ 3 tháng GO

| Kỳ | B train | comp train | B test | comp test | n B (tr/te) | Phán quyết |
| --- | --- | --- | --- | --- | --- | --- |
| 1m | 84,5% | 79,9% | 70,4% | 76,0% | 84/108 | LOẠI (test ngược) |
| **3m** | **92,8%** | 81,6% | **100%** | 95,3% | 69/89 | **GIỮ** |
| 6m | 90,5% | 88,0% | 100% | 99,5% | 74/86 | LOẠI (đã chạm trần) |

Ba kiểm chứng robust cho 3m (đều PASS): (1) placebo đồng-n train **+10,1pt** (B vs composite-top-n
cùng cỡ mẫu) ⇒ lớp đáy thêm thông tin trực giao, không chỉ "kén hơn"; (2) chia nhiều giai đoạn:
2009–2013 +6,1pt, 2019–2026 +4,7pt (2014–2018 là sa mạc tín hiệu n=2, bỏ); (3) toàn giai đoạn (gộp
train+test, chọn theo NGÀY): B n=158 96,8% CI block-bootstrap[91,1–100]. (Trước đây dùng lưới-thưa
STEP=3 nhưng số trôi theo canh-pha `i%STEP` khi cron đổi độ dài đầu chuỗi timeline; block-bootstrap
trên toàn tập đã xử lý autocorrelation của tín hiệu bắn chùm, ổn định và là thước trung thực hơn.)

## Cảnh báo (đọc trước khi tin số)
Con số test 100% (CI[100–100]) là **ảo do tín hiệu bắn chùm** trong một chu kỳ nới lỏng 2019–2026 —
KHÔNG đọc là "chắc thắng". Bằng chứng ràng buộc là lợi thế **train +10,1pt** (giai đoạn chứa bear) và
CI block-bootstrap toàn giai đoạn. B là tầng **ít tín hiệu hơn nhưng tin cậy hơn** (~136→69 tín hiệu train).

## Biến thể đã LOẠI (không tái thử mù khi chưa chạy lại fusion-study.ts)
- **A — hợp nhất (OR):** recall↑ nhưng precision loãng ở 3m/6m (composite đã gần trần). Chức năng "gom
  rải" đã do Bottom Hunter gauge đảm nhiệm ⇒ thêm A là trùng lặp.
- **B ở 1m/6m:** không robust (1m placebo-test âm & thưa thua composite; 6m 2009–2013 âm).
- **C — gấp oversold vào composite:** oversold sống sót grid (trọng số >0) nhưng cấu hình thắng có n
  sát sàn 25 còn cấu hình n lớn để oversold=0 ⇒ mùi overfit (như đã loại real-yield+GSR).

## Tích hợp & giám sát
Cờ dẫn xuất `highConfidenceBuy3m` (`src/lib/fusion.ts`) — KHÔNG sửa composite/engine đáy. Bồi evidence
vào cấp guidance "strong" sẵn có, chỉ khi 3m + vùng mua + cycleBin==3 + verified. Cùng cờ này hiển thị
trong **Time Machine** cho NGÀY ĐANG XEM, dùng `cycleBin` past-only của ngày đó (KHÔNG dùng prob —
prob là base-rate look-ahead) — lật tới ngày high-conf lịch sử (vd 18/06/2020, 29/12/2025) sẽ thấy tag
"đã kiểm chứng". `scripts/monitor-fusion.ts`
mỗi cron tính lại → `fusion-health.json`; degraded khi B THUA composite ở bất kỳ giai đoạn nào (hòa
tại trần không tính, fix 2026-07-05 — xem section v4) hoặc placebo train ≤ 0 ⇒ UI ẩn evidence. `public/data/fusion-health.json` là file seed đã commit, cần cho static build (Next.js import tĩnh trong `page.tsx`); mỗi cron `monitor-fusion.ts` tạo lại — tương tự `preset-health.json`.

## Re-validated trên preset 3m v4 (2026-07-05)

Preset 3m đổi sang v4 (macroSub — trọng số sub-signal vĩ mô riêng, bỏ Fed; xem docs/presets.md
"Preset v4") ⇒ tập composite-buy đổi ⇒ B phải kiểm chứng lại. Kết quả `fusion-study.ts` trên
timeline mới (số evidence tính bởi `scripts/calc-fusion-evidence.ts`, khóa bằng test):

| B train | comp train | B test | comp test | n B (tr/te) | placebo train | toàn giai đoạn |
| --- | --- | --- | --- | --- | --- | --- |
| **95,6%** | 89,5% | 100% | **100% (trần)** | 45/52 | **+11,1pt** | n=97 97,9% CI[93,8–100] |

Vẫn GIỮ: train thắng composite rõ + placebo đồng-n train dương mạnh (đáy vẫn thêm thông tin trực
giao). Điểm mới cần hiểu: **composite 3m v4 đã 100% ở test** nên B không thể "vượt" tại trần —
`monitor-fusion.ts` vì vậy sửa luật degraded (2026-07-05): degraded khi B **THUA** composite ở bất
kỳ giai đoạn nào hoặc placebo ≤ 0; **HÒA tại trần không tính** (cùng họ bug monitorBearDca đã vá
2026-07-03 — luật "phải thắng chặt" bất khả thi khi đối chứng chạm trần sẽ báo degraded giả).

## Re-validated trên preset 3m v4.1 phủ-max (2026-07-05, cùng ngày, reopen)

Preset 3m đổi tiếp sang v4.1 (Fed nhỏ >0 thay ép 0, phủ tín hiệu rộng hơn — xem docs/presets.md
"3 preset ĐANG PHÁT HÀNH (v4/v4.1)") ⇒ tập composite-buy đổi lần 2 ⇒ B kiểm chứng lại lần 2:

| B train | comp train | B test | comp test | n B (tr/te) | placebo train | toàn giai đoạn |
| --- | --- | --- | --- | --- | --- | --- |
| **93,3%** | 89,0% | 100% | **99,1% (gần trần)** | 45/66 ngày = **9/6 đợt** | **+2,2pt** | n=111 97,3% CI[91,3–100] |

Vẫn GIỮ: train thắng composite (+4,4pt), placebo đồng-n train vẫn dương (mỏng hơn v4: +2,2pt vs
+11,1pt cũ — do tập composite-buy giờ rộng hơn nên "đỉnh" của nó gần lõi đáy hơn, ít khác biệt để
đáy phân biệt). `monitor-fusion.ts` báo `status=ok` (không degraded) trên số mới.

**Cập nhật 2026-09-14 — sau khi sửa look-ahead FEDFUNDS** (docs/presets.md "Sửa look-ahead
FEDFUNDS"). Fusion 3m phái sinh từ preset 3m nên nhãn Fed dời 1 tháng đổi tập ngày trúng; 8 hằng
tính lại bằng `scripts/calc-fusion-evidence.ts`: **trainN 60→45, testN 75→71, fullN 135→116**,
fullFav 97,0→97,4, CI [91,1;100]→[92,2;100]. `trainFav` 93,3% và `testFav` 100% KHÔNG đổi.

**Cập nhật 2026-09-25 — Yahoo sửa lịch sử GC=F + CI theo cụm độc lập.** (a) Yahoo đổi quy ước roll
hợp đồng ngày 2026-09-15 (1510 bar từ 2020-05 dịch trung vị 0,33%, tối đa 1,96%) ⇒ tập ngày trúng đổi: **testN 71→66,
fullN 116→111**, fullFav 97,4→97,3. `fusion.evidence.test.ts` khóa các số này đã FAIL âm thầm 10
ngày vì workflow chưa chạy `npm test` — nay đã thêm bước test sau deploy. (b) CI chuyển sang
`clusterBootstrapCiWeighted` (bootstrap theo CỤM ĐỘC LẬP — cùng hàm `monitor-presets` dùng từ
2026-09-14; bản cũ `blockBootstrapCi` nhận mảng ĐÃ LỌC nên mất khoảng cách lịch ⇒ CI hẹp giả):
[92,2;100] → **[91,3;100]**. Thêm `trainClusters`/`testClusters` = **9/6** — đây mới là cỡ mẫu thật,
không phải 45/66 ngày; UI hiện số đợt thay cho số ngày.

Điểm cần đọc kỹ: **`orthogonalTrainPt` 3,3 → 2,2pt**. Biên "thông tin trực giao" so placebo đồng-n
vốn đã là phần yếu nhất của khối fusion, giờ mỏng thêm, trong khi n train giảm 25% (60→45) nên CI
quanh nó rộng hơn. Chưa phải NO-GO, nhưng nếu lần đo sau xuống dưới 0 thì khối evidence
"MUA độ tin cao" phải gỡ chứ không phải chỉnh tham số. Không tuyển lại gì ở đây để bù — cùng lý do
đã ghi ở `PRESETS` (tuyển lại trên test đã khai thác nhiều lần là đúng thứ "Giới hạn #2" cảnh báo).

## Nợ ĐÃ ĐÓNG: placebo train trôi theo cửa sổ Yahoo (mở 2026-09-04, đóng cùng ngày)

`orthogonalTrainPt` từng trôi **1,7 → 3,3** mà 7 hằng kia vẫn khớp. Nguyên nhân: bug **look-ahead**
ở `scripts/backtest.ts` — `seasonalityTable` tính MỘT LẦN trên toàn chuỗi rồi dùng cho mọi điểm
lịch sử. Yahoo phục vụ cửa sổ trượt ~20 năm, nên khi bar đầu chuỗi rụng (2009-07-06 → 2009-09-03)
trung bình tháng đổi: **T5 2,30→1,96 và T8 2,07→1,12 tụt qua ngưỡng ±2** ⇒ 109 điểm train lệch
`stats` ±0,25 ⇒ `2010-11-04` (một ngày SAI) chen vào top-60 placebo ⇒ `favTop` 91,7→90,0. Chỉ test
placebo (xếp hạng trong cụm điểm sát nhau) đủ nhạy để bắt.

**Đã sửa gốc** (bug #10, `docs/audit-and-improvement-proposals-2026.md` P1-1): backtest gọi
`statsCriterion(closesUpTo, datesUpTo)` walk-forward — mỗi điểm tự dựng bảng mùa vụ từ tiền tố của
nó, y hệt đường live. Khóa bằng test `walk-forward: cắt bớt bar tương lai KHÔNG đổi điểm quá khứ`
(`tests/engine.test.ts`): chạy `runBacktest` trên `bars` vs `bars.slice(0,1100)`, `scores`/`composite`
các ngày chung phải bằng nhau. Đã kiểm test có tác dụng — revert call site làm test đỏ với
`stats 0,75 vs 0,5` tại `2021-01-26`.

Sau khi regenerate timeline walk-forward, `calc-fusion-evidence.ts` cho lại **đúng cả 8 số** ở trên
(kể cả 3,3) ⇒ bug chỉ đổi thứ tự xếp hạng trong cụm điểm sát nhau, không đổi tín hiệu. Preset 3m
`trainFav` 88,5→88,1 nên biên train của B nhích +4,8→+5,2pt. Số giờ tái lập ổn định.

## Tái lập
```bash
npx tsx scripts/fusion-study.ts        # A/B/C + 3 kiểm chứng robust cho B
npx tsx scripts/monitor-fusion.ts      # sức khỏe B-3m hiện tại + đúng các số trang đang hiển thị
```

Từ 2026-12-24 số hiển thị trên trang do `fusionEvidence()` (`src/lib/evidence.ts`) tính từ timeline mỗi lần build, không còn hằng `HIGH_CONF_3M_EVIDENCE` chép tay. Các bảng ở trên là ảnh chụp theo ngày ghi trong đó: mỗi phiên có thêm một ngày đủ kỳ hạn nên số hiện tại lệch dần là bình thường (2026-12-24: 93,3% / 97,1%, 45/68 ngày = 9/7 đợt, toàn giai đoạn 95,6%). Bản cũ khóa hằng số bằng `toBe` nên CI đỏ 178 lượt liên tiếp từ 2026-11-16 mà không có lỗi code nào.
