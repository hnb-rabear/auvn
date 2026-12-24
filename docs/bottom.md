# Bottom Hunter — săn vùng gần đáy XAU/USD: phương pháp & bằng chứng test

Cập nhật: 2026-07-06 (thêm mục "Cờ 'Gom rải' — LOẠI" v2, và "Tín hiệu Gom rải v3 — premium SJC / USD-VND — LOẠI" gồm 6 tín hiệu: premium-window, usdVnd-window, premium-brake, vol-squeeze, ring-vs-bar [chặn bởi thiếu data], cross-asset divergence). Sinh bởi `scripts/bottom-study.ts` + `scripts/bottom-ml-study.ts` + `scripts/monitor-bottom.ts` + `scripts/bottom-calibration-study.ts` + `scripts/bottom-recency-deep-study.ts` + `scripts/bottom-recency-guard-study.ts` + `scripts/gomrai-study.ts` + `scripts/premium-accum-study.ts` + `scripts/premium-brake-study.ts` + `scripts/volsqueeze-study.ts` + `scripts/divergence-study.ts` trên dữ liệu thật.

Đây là một **lớp độc lập**, KHÔNG đụng tới điểm tổng hợp mua/bán. Composite trả lời "vùng này nên gom hay không"; Bottom Hunter trả lời một câu khác hẹp hơn: **"hôm nay xác suất gần đáy là bao nhiêu?"** — một xác suất kèm khoảng tin cậy, không bao giờ là lời khẳng định "đây là đáy".

## Câu hỏi cần trả lời

Với từng tầm nhìn (chu kỳ dài / sóng ngắn), tổ hợp tín hiệu nào nhận diện được những ngày mà **giá sắp không còn rơi sâu thêm** — một cách bền vững qua các chế độ thị trường khác nhau, không phải khớp đẹp quá khứ rồi sụp với dữ liệu mới?

## Định nghĩa nhãn "gần đáy"

Một ngày `t` được gắn nhãn **near-bottom** nếu:

```
min(close[t+1 .. t+H]) >= close[t] * (1 - ε/100)
```

Tức là trong `H` phiên tới, giá sẽ **không rơi quá ε%** dưới mức đóng cửa hôm nay. Đây là nhãn **nhìn về tương lai** — chỉ dùng để gán nhãn khi backtest/tuyển chọn. Khi chạy live, engine **chỉ dùng dữ liệu quá khứ** (RSI, vĩ mô đến hôm nay) để chấm điểm, không hề biết tương lai.

## Xác suất as-of-ngày (walk-forward) — cho Time Machine

Gauge live hôm nay là base-rate near-bottom trên mọi ngày lịch sử có nhãn đã hoàn tất (`i+H < hiện tại`), cùng bin với hôm nay. `runBottom` tổng quát hoá thành chuỗi `bottomHistory` (lưới thưa STEP=3): với MỖI nút ngày D, base-rate chỉ tính trên các ngày `e` đã **đáo hạn nhãn trước D** (`e+H ≤ idx_D`) và cùng bin với D. `n<10` ⇒ "chưa đủ dữ liệu".

- **Bất biến:** điểm cuối chuỗi == prob/n của gauge live hiện tại (cùng tập ngày). Không đổi gauge hôm nay. Khoá bằng test `bottom.test.ts`.
- **Không look-ahead:** prob tại D chỉ phụ thuộc ngày đã đáo hạn trước D; thêm dữ liệu sau D không đổi prob_D.
- **Hiển thị:** Time Machine forward-fill nút thưa gần nhất ≤ ngày được chọn (lệch ≤2 phiên; ngày cuối luôn được ghim nên hôm nay chính xác). Gợi ý "Gom rải" (cờ level `dca`, ngưỡng cycle prob ≥ 60, live gộp max(cycle,swing)) đã bị **gỡ khỏi UI 2026-07** sau NO-GO — xem mục "Cờ 'Gom rải' — LOẠI" bên dưới.
- **Tam giác "đáy đã xác nhận"** (cần ±9 phiên tương lai) KHÔNG còn hiển thị trên Time Machine — chỉ giữ trong `confirmedBottoms` cho `scripts/bottom-vs-buy-study.ts`.

## Đánh dấu "khởi đầu vùng đáy" trên Time Machine + các hướng ĐÃ LOẠI (thực nghiệm 2026-06)

Lớp "lọc đáy" trên Time Machine (toggle ⚙ "Đánh dấu khởi đầu vùng đáy") đánh dấu **cạnh lên của `cycleBin==3`**: ngày `cycleBin[i]===3 && cycleBin[i-1]!==3` (oversold + vĩ mô lần đầu bật). Hàm thuần `bottomStartIdxs` (`src/lib/timeline.ts`). Walk-forward thuần (chỉ bin hôm nay vs hôm qua), tham-số-0, marker hình thoi hổ phách; panel ngày báo "◆ Điểm BẮT ĐẦU vùng đáy".

Trước khi chốt, đo nhiều hướng trên dữ liệu commit (`scripts/bottom-approach-compare.ts` + `…-compare2.ts`, ground truth = `confirmedBottoms` chu kỳ). Cột chính: phủ năm + win 6 tháng + trung vị + độ gần đáy thật.

| Hướng (cờ walk-forward) | Phủ năm | Win 6T | Trung vị 6T | Phán quyết |
| --- | --- | --- | --- | --- |
| Nền (mọi ngày) | 17 | 65% | +4,1% | tham chiếu |
| `cycleProb≥60` (ngưỡng tuyệt đối) | **4** (2010–13) | 54% | +1,5% | **LOẠI** — base-rate toàn cục bị gấu 2011–15 đầu độc, tắt từ 2014 |
| `cycleProb` top-X% percentile (cửa sổ trượt) | 17 | 77% | +8,8% | LOẠI — lập bập (cycleProb thưa-giá-trị), chỉ "Top 0%" dùng được |
| Chiết khấu (drawdown) ≥15% / percentile | 9–13 | 64–65% | +2,2…2,6% | **LOẠI** — ngang nền, "rẻ" ≠ đáy trong sóng tăng |
| Hội tụ rẻ + bin | 13 | 56% | +0,9% | **LOẠI** — dưới nền |
| `cycleBin==3` (oversold+vĩ mô) | 15 | **75%** | **+11,4%** | gốc tín hiệu — tốt nhất, bắn mọi năm |
| **Cạnh lên `cycleBin==3` (CHỐT)** | 15 | **78%** | +9,2% | báo sớm đáy thật ~3 phiên; thưa (~6/năm) |

**Bài học:** tín hiệu chưa bao giờ là vấn đề — `cycleBin==3` đã tốt; hỏng nằm ở lớp **calibration** (`cycleProb` base-rate toàn cục) và ở việc cố "gọi đáy tuyệt đối" trong xu hướng tăng. Cheapness/confluence/percentile/ngưỡng-tuyệt-đối **không được tái thêm** nếu chưa chạy lại `bottom-approach-compare*.ts`.

**Giới hạn (trung thực):** tín hiệu phụ thuộc chế độ — mạnh trong xu hướng tăng (test ≥2019: win 6T 92–93%), yếu trong gấu (train <2019: ~61–69%; dương nhưng khiêm tốn). Đây là **điểm dò đáy sớm để bắt đầu gom rải**, KHÔNG phải lời hứa đáy.

## Phương pháp tuyển chọn (`scripts/bottom-study.ts`)

1. **Grid search:** 126 hồ sơ trọng số × 3 bộ ranh giới bin của bottomScore.
2. **Gate 2 giai đoạn nghiêm:** train < 2019, test ≥ 2019. Cấu hình chỉ được nhận nếu **vượt baseline (base-rate vô điều kiện) ở CẢ HAI giai đoạn**.
3. **Xếp hạng theo min-excess** — lợi thế tệ nhất trong 2 giai đoạn — ưu tiên ổn định, phạt cấu hình chỉ rực rỡ một thời kỳ (cùng triết lý preset trong `docs/presets.md`).

"Đúng" ở đây nghĩa là: ngày rơi vào bin điểm cao (gần đáy) → nhãn near-bottom thực sự bật.

## Cấu hình được chốt

| Tầng | H (phiên) | ε | binEdges | Trọng số | Lift train | Lift test | Baseline (train/test) | min-excess |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Chu kỳ (cycle)** | 126 | 3% | [-40, 0, 40] | {rsi: 0.5, macro: 0.5} | +19,5pt (n=81) | +26,5pt (n=57) | 32,3% / 52,4% | **+19,5pt** |
| **Sóng (swing)** | 30 | 2% | [-40, 0, 40] | {rsi: 0.5, macro: 0.5} | +13,9pt (n=81) | +12,5pt (n=63) | 40,4% / 51,0% | **+12,5pt** |

**Phát hiện chính:** lưới tìm kiếm đã **đưa về 0** các feature drawdown / tốc độ rơi / MACD / momentum. Tín hiệu đáy gần như nằm trọn ở **RSI quá bán + vĩ mô đảo chiều** (USD yếu / lợi suất 10 năm rơi / Fed nới). Cả 6 feature vẫn được tính (và hiển thị làm driver để giải thích), nhưng chỉ rsi + macro mang trọng số trong cấu hình đã kiểm chứng.

Điều đáng chú ý: **cả hai tầng, độc lập nhau, đều hội tụ về cùng tổ hợp rsi+macro** dù H và ε khác hẳn — đây là tín hiệu robust, không phải may rủi của một lần chạy.

## Cổng kiểm chứng ML (`scripts/bottom-ml-study.ts`)

Để chắc rule-based không bỏ lỡ tín hiệu, chạy hồi quy logistic walk-forward, so Brier score trên test (thấp hơn = tốt hơn), ngưỡng cải thiện đáng kể đặt ở 0,005:

| Tầng | Brier rule-based | Brier ML | Kết luận |
| --- | --- | --- | --- |
| Chu kỳ | 0,2876 | 0,2827 | ML **không** vượt ngưỡng 0,005 → giữ rule-based |
| Sóng | 0,2620 | 0,2567 | ML hơn 0,0053 — vừa qua ngưỡng nhưng trong nhiễu của một lần chia; hệ số ML phân bổ trọng số lộn xộn (tốc độ rơi vượt cả rsi/macro), không sạch hơn về kinh tế |

**Quyết định: GIỮ rule-based** — đơn giản, giải thích được. Việc dùng ML hoãn lại cho tới khi có một thắng lợi bền vững, tái lập được.

## Giám sát thoái hóa (`scripts/monitor-bottom.ts` → `bottom-health.json`)

Mỗi cron chạy lại cấu hình trên ~2 năm gần nhất, so bin điểm cao với baseline cùng kỳ:

| Tầng | Bin cao | Baseline | n | Trạng thái |
| --- | --- | --- | --- | --- |
| Chu kỳ | 100% | 78,6% | 15 | ok |
| Sóng | 71,4% | 60,8% | 21 | ok |

## Giới hạn — đọc kỹ trước khi tin con số

1. **Tổ hợp rsi+macro đúng cho cả hai tầm nhìn một cách độc lập** — đây là dấu hiệu bền (robustness), không phải cherry-pick một cấu hình đẹp.
2. **Baseline giai đoạn test cao (52% / 51%)** vì XAU tăng suốt 2019–2026; lift được đo so với baseline cao đó (so sánh đúng), nên **xác suất tuyệt đối phụ thuộc chế độ thị trường** — đừng đọc con số như hằng số.
3. **Mẫu bin cao chỉ vài chục (57–81)** nên khoảng tin cậy rộng; chân test của tầng sóng (+12,5pt tại n=63) là **mỏng nhất** (~2σ) — thật và qua được cổng, nhưng kém chắc chắn nhất. Tầng chu kỳ vững hơn nhiều.
4. **Chỉ kiểm chứng trên XAU/USD**; chiều chênh lệch VN KHÔNG nằm trong mô hình này — đây là **đáy XAU, không phải đáy SJC**. Premium vẫn là tín hiệu riêng (xem `docs/presets.md`).
5. **Đầu ra là xác suất kèm CI, không bao giờ là "đây là đáy".** Quá khứ không bảo đảm tương lai.

## Săn đáy vs Điểm mua — chúng bật ở HAI chế độ khác nhau (thực nghiệm)

Câu hỏi tự nhiên: "đáy xuất hiện trước hay điểm mua xuất hiện trước, và chúng có trùng nhau không?". Đo trên dữ liệu đã commit (`scripts/bottom-vs-buy-study.ts`, 2009–2026) cho kết quả **đảo ngược trực giác "rẻ thì composite báo mua"**:

| Quan sát | Số liệu |
| --- | --- |
| Zone composite **tại** 24 đáy chu kỳ | MUA 1 · **TRUNG TÍNH 22** · BÁN 1 |
| Composite trung bình tại đáy | **≈ −1** (gần giữa thang) |
| Tỷ lệ điểm-lưới ở vùng MUA (composite ≥ +40) | **46/1425 ≈ 3%** |
| 46 ngày MUA so với đáy gần nhất | SAU 22 · TRƯỚC 23 · offset median 0, trải −714..+715 ngày |
| Composite thế giới lịch sử | min −73 · median −10 · **max chỉ 55** |

**Kết luận:** săn đáy và điểm mua **không xếp hàng trước–sau**, mà bật ở **hai chế độ thị trường khác nhau**. Tại đáy giá nhọn (săn đáy sáng) composite ~trung tính, vì tín hiệu "rẻ" (percentile thấp) bị triệt tiêu bởi kỹ thuật xấu (giá dưới MA50/200) + động lượng âm. Vùng MUA của composite hiếm (3%), rải rác, **không bám đáy** — nó nghiêng về "kỹ thuật/xu hướng đang thuận" chứ không phải "đã chạm đáy". Hai lớp **bổ sung** đúng nghĩa: săn đáy bắt điểm rơi cạn, composite xác nhận xu hướng/định giá — hiếm khi cùng sáng.

**Giới hạn:** (1) composite trong `timeline.json` là composite **thế giới**, không gồm premium VN (chưa đủ lịch sử backtest) — so với săn đáy thuần XAU là cùng vũ trụ, công bằng, nhưng không phải composite *live* đầy đủ; (2) không tính lại được gauge săn đáy theo ngày offline (fetch XAU daily bị chặn), nên dùng `confirmedBottoms` làm đại diện cho "nơi gauge đạt đỉnh" — hợp lệ vì gauge được validate quanh chính các đáy đó.

## Tái lập kết quả

```bash
npm run collect                      # sinh dữ liệu thật cho study
npx tsx scripts/bottom-study.ts      # tuyển ε/H + trọng số (grid search, gate 2 giai đoạn)
npx tsx scripts/bottom-ml-study.ts   # cổng kiểm chứng ML (Brier vs rule-based)
npx tsx scripts/bottom-vs-buy-study.ts  # quan hệ thời điểm săn đáy vs điểm mua (dùng data đã commit)
npx tsx scripts/bottom-approach-compare.ts   # so các hướng phát hiện đáy (cheapness/confluence/percentile/bin) — data commit
npx tsx scripts/bottom-approach-compare2.ts  # đào sâu cycleBin==3: bền 2 giai đoạn + cạnh lên ("bắt đầu đáy")
```

`BOTTOM_CONFIG` khai báo tại `src/lib/types.ts` — số liệu evidence trong code phải khớp doc này (cùng quy ước presets.md ↔ PRESETS); đổi cấu hình thì cập nhật cả hai.

## Recency-504 (2026-07): base-rate bin có trọng số ~2 năm gần — GO kèm cổng hiển thị acute-crash

**Vấn đề (Giới hạn #2 bên dưới, đo được):** base-rate bin toàn cục không trọng số bị chế độ thị trường cũ "đầu độc" — bin cao base 32% train vs 52% test; walk-forward Brier/bias cho thấy gauge **undershoot hệ thống trong bull** (cycle test bias +19,8đ: máy nói 40% khi thực ~60%). Đúng bệnh regime-drift mà lớp Bear Downside đã sửa bằng recency-weight.

**Thay đổi:** `prob` của cả 2 tầng (live + `bottomHistory` walk-forward, cùng công thức để giữ bất biến "điểm cuối == gauge") = base-rate cùng bin có trọng số `0.5^(tuổi/504)` (`BOTTOM_CONFIG.recencyHalflife`). CI tính **cùng scheme trọng số** (bài học reliability patch Bear Downside: estimate phải ∈ CI của chính nó, khoá bằng test). Giữ `probUnweighted` (số cũ) + `ess` (cỡ mẫu hiệu dụng, hôm nay ~190/tầng).

**Sửa CI 2026-09-14 — bootstrap theo CỤM thay vì theo mảng đã lọc.** `weightedBlockBootstrapCi` nhận `favArr` — mảng CHỈ gồm các ngày cùng bin — nên khoảng cách lịch giữa chúng biến mất: hai ngày cùng bin cách nhau nhiều năm bị coi là liền kề, còn một chùm quá bán vài tuần bị đếm thành ngần ấy quan sát độc lập ⇒ CI hẹp giả. Nay dùng `clusterBootstrapCiWeighted` với vị trí thật `r.i` của từng quan sát và khối = H phiên (`src/lib/bottom.ts`, cả gauge live lẫn mọi nút `bottomHistory`). Kết quả: cycle 33,2–66,6% → **38,8–65,8%**, swing 39,2–62,8% → **39,4–63,1%** (prob không đổi: 54,8 / 51,7). Chi tiết phương pháp + cảnh báo "đừng gộp-theo-gap vì hiệu ứng dây chuyền" ghi trong CLAUDE.md và `docs/presets.md` Giới hạn #1; khóa bằng `tests/calendar-bootstrap.test.ts`.

**Bằng chứng (3 study, offline trên data commit, walk-forward as-of, cổng train<2019/test≥2019, seed cố định):**

| Kiểm tra | unweighted | recency-504 | Phán quyết |
| --- | --- | --- | --- |
| Brier cycle (train/test) | 0,2316 / 0,2897 | 0,2272 / 0,2676 | no-harm cả hai, cải thiện cả hai |
| Brier swing (train/test) | 0,2454 / 0,2618 | 0,2463 / 0,2619 | no-harm (băng 0,002) |
| Bias test cycle / swing | +19,8đ / +7,8đ | +10,7đ / +2,9đ | sửa undershoot rõ |
| Placebo anti-recency (ưu tiên ngày CŨ) | — | tệ hơn hẳn (cycle test Brier 0,3385, bias +29,5đ) | tín hiệu thật |
| Sweep hl 126–1008 (cycle test) | — | **mọi** hl đều thắng unweighted | hướng robust, không phải may grid |
| ΔBrier CI (paired block-bootstrap) | — | CI vắt 0 cả 2 tầng/2 giai đoạn | **KHÔNG significant** |
| recency-252 | — | hại Brier swing (Δtest +0,0064) | LOẠI — 504 duy nhất qua cổng cả 2 tầng |

**TRUNG THỰC — đây là hiệu chỉnh BIAS theo chế độ, không phải "tăng độ chính xác"** (gain variance-dominated, cùng khung với recency của Bear Downside). 504 trùng half-life đã validate ở Bear Downside.

**Failure mode đo được (footgun sập nhanh):** bias theo năm cho thấy recency **overshoot khi giá đang sụp cấp tính** — 2020 cycle −19,0đ (uw −3,2đ), swing 2026 −37,3đ (uw −25,4đ). Con số sinh tử: khi máy tự tin ≥55% mà thị trường **đang sập** (drawdown42 ≥8%), tỷ lệ near-bottom thực = **0/2** (cycle test), 33% (swing test), 0/13 (gấu 2011–15) — so với 71% khi thị trường êm. Regime-guard dạng thống kê (blend theo drawdown) chỉ vá một nửa + thêm tham số ⇒ **NO-GO**; unweighted CŨNG overshoot 2026 (−25đ) nên một phần lỗi là cố hữu của lớp bin-base-rate.

**⇒ Cổng hiển thị acute-crash (chính sách đã chốt):** khi phase Bear DCA == `"acute"` (drawdown≥15% từ ATH + đang sâu thêm — lớp đã validate riêng, không thêm tham số mới), MỌI nơi đọc prob (gauge, guidance, hero, Time Machine — Time Machine dùng `bearDcaAt` as-of nên "quá khứ = hiện tại") **rớt về `probUnweighted` + cờ cảnh báo**. Bình thường hiện prob recency.

**Nới cổng 2026-09-25 — `acute` HOẶC dd42 ≥ 8% (`isCrashDisplayMode`, `src/lib/bear-dca.ts`).** Cổng cũ đo độ sâu so với ĐỈNH MỌI THỜI ĐẠI, trong khi chế độ hỏng ghi ở trên là sụt NHANH trong 42 phiên. Đo lại trên timeline hiện tại (nhãn near-bottom cycle H=126 ε=3%, cụm = khối 126 phiên):

| Nhóm ngày prob ≥ 55% | Ngày | Đợt | Đúng |
| --- | --- | --- | --- |
| cổng cũ bật (`acute`) | 45 | 4 | 8,9% |
| cổng cũ TẮT nhưng dd42 ≥ 8% | 37 | 4 | **0,0%** |
| cổng cũ tắt, dd42 < 8% | 300 | 14 | 36,3% |
| **cổng mới bật** (acute ∨ dd42≥8) | 82 | 5 | 4,9% |

Nhóm cổng cũ bỏ sót rơi vào 2011-09..2012-01, 2013-10, 2020-11, 2026-02..03. **Giới hạn trung thực:** chuyển sang `probUnweighted` KHÔNG cứu được nhóm này (32/37 ngày bản không trọng số vẫn ≥55%, trung vị 63,2%) — nên cổng là CẢNH BÁO "số này kém tin cậy lúc đang sập", không phải bản sửa số; UI nói thẳng điều đó. Đây là nới một cổng hiển thị sẵn có theo đúng họ bằng chứng đã ghi, không phải tín hiệu dự báo mới (không thêm vào engine, không đổi `prob`). Ngưỡng 8% lấy từ chính định nghĩa "ELEVATED" của `bottom-recency-guard-study.ts`, không tuyển lại.

**Cờ "Gom rải" prob≥60 sống lại (grid ngưỡng, guard-study E2):** với recency-504 cờ ≥60 bắn 7 đợt độc lập/6 năm, win 6T 85% vs nền 63% (median +8,9% vs +3,5%), plateau vững 55–65; với unweighted nó bắn đúng **1 ngày trong 17 năm** (đúng lý do nó từng bị LOẠI ở bảng trên). Caveat: 7 đợt = mẫu hiệu dụng mỏng, và cờ thừa kế cổng acute-crash. ⇒ **ĐÃ LOẠI 2026-07**, xem mục "Cờ 'Gom rải' — LOẠI" bên dưới: một grid trigger/TTL/cooldown đầy đủ (không chỉ ngưỡng đơn) không qua được cổng 2 giai đoạn + placebo.

**A2 — calibration đo được (surface trong `bottom.json.calibration` + banner ⓘ):** reliability walk-forward theo bucket dự đoán (máy nói X% → thực Y%, chỉ đọc bucket n≥20). Đo thêm: **không CI nào** (weighted hay không) phủ nổi rate thực hiện 504 phiên tới (coverage 14–61% vs kỳ vọng 95) — drift áp đảo nhiễu lấy mẫu ⇒ UI ghi rõ "CI chỉ phản ánh nhiễu lấy mẫu, không bao được đổi chế độ".

Tái lập: `npx tsx scripts/bottom-calibration-study.ts` (A1/A2 + phán quyết GO/NO-GO) · `npx tsx scripts/bottom-recency-deep-study.ts` (D1 plateau+significance · D2 bias theo năm · D3 CI/ESS · D4 cờ ≥60) · `npx tsx scripts/bottom-recency-guard-study.ts` (E1 chẩn đoán hôm nay · E2 grid ngưỡng · E3 guard NO-GO · E4 tự-tin-sai theo chế độ).

## Cờ "Gom rải" — LOẠI (NO-GO 2026-07, `scripts/gomrai-study.ts`)

Guard-study E2 (mục Recency-504 phía trên) cho thấy một ngưỡng đơn `cycleProb≥60` "sống lại" dưới recency-504 (7 đợt/6 năm, win6T 85% vs nền 63%) — nhưng đó là một cấu hình chưa được tuyển chọn nghiêm (không TTL, không cooldown, không so placebo). `scripts/gomrai-study.ts` mở rộng thành một **grid tuyển chọn đầy đủ** để trả lời dứt điểm: có cách nào biến "prob≥60" thành một cờ hành động (level `dca`) qua được cổng như mọi tín hiệu khác trong repo không?

**Phương pháp:**

- **Grid:** 23 ứng viên trigger (cạnh lên `cycleBin==3` / `swingBin==3` / hợp bin; cạnh prob cycle/swing/max ≥ {55,60,65,70,75}; lai bin∪prob) × TTL {0,2,3,5,8,10} (số phiên cờ còn hiệu lực sau khi bật) × cooldown {0,10,21,42} (số phiên khóa không cho bật lại) = **552 cấu hình**, 528 có ít nhất 1 lần trigger trong dữ liệu.
- **4 cổng pre-registered** (phải qua CẢ 4 mới được coi là GO):
  - **G1:** win6T per-đợt > baseline cả train (<2019) VÀ test (≥2019).
  - **G2:** vượt p90 của placebo đồng-n (500 seed ngẫu nhiên cùng số ngày active).
  - **G3:** coverage đáy ≥35% VÀ ≤25 ngày active/năm VÀ bắn ở ≥60% số năm.
  - **n≥5 đợt** mỗi era (train và test).
  - WARMUP=756 phiên, STEP=3 cho baseline (chống pseudo-replication, cùng quy ước backtest/bottom), đáy tham chiếu = `confirmedBottoms` ±7 phiên.

**Kết quả (`npx tsx scripts/gomrai-study.ts`, dữ liệu 2026-07-05):**

| Chỉ số | Giá trị |
| --- | --- |
| Cấu hình có trigger | 528 / 552 |
| Baseline win6T (train n=538 / test n=504) | 45% / 82% |
| Qua G1 (win>base cả 2 era) | 132 / 528 |
| Qua G1+G3 (bin/coverage/active/năm/n) | 1 / 528 |
| Qua cả 4 cổng (kể cả G2 placebo) | **0 / 528** |

**⇒ PHÁN QUYẾT: NO-GO.** Không có biến thể trigger/TTL/cooldown nào của "Gom rải" qua được cổng 2 giai đoạn + placebo. Cờ đã bị **gỡ khỏi UI 2026-07** (level `dca` không còn bắn, giữ lại trong union type cho tương thích code; dải "gom rải" bỏ khỏi Time Machine). Gauge xác suất đáy + toggle "khởi đầu vùng đáy" (`bottomStartIdxs`) và mọi số liệu `bottom.json` GIỮ NGUYÊN — đây chỉ là cờ hành động phái sinh, không phải bản thân Bottom Hunter.

**Near-miss gần cổng nhất (qua G1+G3, rớt G2):** `hybrid-60/ttl3/cd0` — 106 đợt, coverage 35%, 23.1 ngày/năm, win6T 46.8/84.8 — rớt vì placebo p90 test = 91.3% > 84.8% thực đo (đồng thuận ngẫu nhiên cùng-n dễ dàng vượt qua trong thị trường tăng nền).

**Cấu hình đơn tốt nhất theo min-excess (BẤT KỂ cổng):** `bin-cycle/ttl0/cd0` — 85 đợt, 5.7 ngày/năm, win6T 52.6/89.7 (median test +16,4%) — vẫn dưới p90 placebo test 92.3%, coverage chỉ 29%.

**Hiện trạng đo được (cờ cũ, tham chiếu — lý do mở study):** với `cycleProb≥60` tuyệt đối và WARMUP=756 dùng trong study này (universe cổng của study): 207 ngày bật, coverage gộp 15%, precision 39%. (Đo trên toàn lịch sử KHÔNG warmup và KHÔNG cổng acute, loại ngày headwind — đúng phép đo mở study ở đầu mục này: 430 ngày bật/48 đợt 2009–2026 — 54 ngày riêng trong 2026 — chỉ 35/194 đáy xác nhận có cờ trong ±7 phiên = 18%, precision 40%. Dòng "KHÔNG warmup/acute" này được `scripts/gomrai-study.ts` in ra riêng, ngay dưới dòng WARMUP=756/acute — tái lập bằng `npx tsx scripts/gomrai-study.ts`.)

**3 phát hiện cấu trúc:**

1. **bin-cycle ≡ bin-swing ≡ bin-union** cho kết quả giống hệt nhau (cùng 85 đợt, cùng win6T) — hai tầng Bottom Hunter dùng CHUNG trọng số `{rsi:.5, macro:.5}` và cùng `binEdges`, nên "hợp 2 tầng" là no-op (đã ghi ở `docs/bottom.md` mục bottom-detection-compare "confluence 2 tầng = no-op").
2. **Trần coverage ≈41%**, và chỉ đạt được ở mức ~55 ngày active/năm (hybrid-55/ttl10/cd0) — tức ~60% số đáy xác nhận **không có** tín hiệu oversold+macro đi kèm, dù nới ngưỡng/TTL/cooldown thế nào.
3. **Test-era 2019–2026 là trần bull**: placebo p90 rơi vào khoảng 91–92% win6T, gần sát hoặc vượt mọi win6T thực đo (84.8–92.3%) — không cấu hình nào chứng minh được giá trị cộng thêm bằng win-rate trong giai đoạn này (cùng họ "ties-at-ceiling" đã gặp ở `monitor-fusion`).

**Caveat trung thực:**

- n đợt (85–106) không nhỏ nhưng **coverage đáy được đo trên ground-truth nhìn-tương-lai** (`confirmedBottoms` cần ±7 phiên tương lai để xác nhận) — chỉ dùng để TUYỂN CHỌN offline, không phải một con số live có thể tái tạo real-time.
- Placebo đồng-n dùng seed cố định (500 seed) nhưng p90 vẫn là ước lượng — biên với win6T thực đo ở near-miss chỉ ~6,5pt (91.3 vs 84.8).
- Evidence khớp `GOMRAI_CONFIG`/grid trong `scripts/gomrai-study.ts`; đổi grid (thêm trigger, đổi TTL/cooldown) thì phải chạy lại và cập nhật mục này.

**Tái lập:** `npx tsx scripts/gomrai-study.ts` (~2s, dùng data đã commit, không cần fetch).

## Tín hiệu Gom rải v3 — premium SJC / USD-VND — LOẠI (NO-GO 2026-07-06)

Cờ "Gom rải" v2 (trên) canh ĐÁY GIÁ XAU. Sau NO-GO, thử 3 tín hiệu MỚI hoàn toàn — chưa
từng test trong repo — dựa trên dữ liệu VN premium (`public/data/history/vn-gold.json`,
backfill CafeF, nay 493 phiên ≈ 2025-02-08 → 2026-07-05, ~23 tháng, qua ngưỡng ≥6 tháng
CLAUDE.md đặt cho tiêu chí premium; trước đây `docs/bear-dca.md`/`docs/dca-zone-v2.md` ghi
"Premium VN — không backtest được, data quá ngắn").

**Giả thuyết:** premium SJC thấp (SJC rẻ hơn thế giới) hoặc USD/VND đang tương đối mạnh có
thể báo trước giá SJC (VND) rẻ hơn — độc lập với TA giá XAU đã LOẠI ở `docs/dca-zone-v2.md`.

**Test 1+2 — canh ngày trong cửa sổ ngắn (`scripts/premium-accum-study.ts`):** mirror đúng
phương pháp `rangePos` đã validate ở `docs/dca-zone-v2.md` (neo mỗi H=10/21 phiên không
chồng lấp, `rangePos=(giá mua − min cửa sổ)/(max−min)`, so mua-ngay + placebo, 4 cổng:
Δmua-ngay<0 cả train/test, CI95 loại trừ 0, Δplacebo<0, meanPos≤0.40). Grid 48 cấu hình
(premiumPct percentile/MA × usdVnd percentile/MA, W={30,60,90}). Split lịch cố định
`2025-11-08` (không đủ nhiều năm để chia theo năm dương lịch).

- **Kết quả: 0/48 qua cả 4 cổng** (mở rộng thêm cổng KẾT HỢP premium+usdVnd cùng lúc,
  9 cấu hình joint × H → 0/66 tổng, joint không vào nổi top 10 theo min-excess — hẹp hơn
  từng cổng riêng không giúp gì). Nguyên nhân đo được: `train mua-ngay meanPos=0.235`
  (H=10) — mua-ngay ĐÃ nằm rất gần đáy cửa sổ vì SJC/XAU tăng mạnh liên tục suốt giai đoạn
  (cùng cơ chế "xu hướng xóa khoảng trống canh giờ" mà `docs/dca-zone-v2.md` đã ghi cho
  XAU/USD — nay xác nhận NHÂN RỘNG sang giá SJC quy đổi VND). Ứng viên gần cổng nhất
  (`usdvnd-pctile-W30-p40/H21`) qua test riêng lẻ (Δ=−0.151 ✓) nhưng rớt train (Δ=+0.185 ✗).

**Test 3 — cổng ghìm khối lượng dài hạn (`scripts/premium-brake-study.ts`):** mirror đúng
cơ chế Accumulation brake đã SHIP (`docs/accumulation.md` — ghìm mult<1 khi percentile ĐẮT,
không boost), nhưng dùng percentile của `premiumPct` (không phải giá) làm cổng, đo giá vốn
realized (ΣVND/Σlượng) DCA-phanh vs phẳng trên chuỗi `sjcSell` thật. Grid 48 cấu hình
(win={90,126,180,252} × ngưỡng phanh={0.6,0.67,0.75,0.8} × hệ số={0.25,0.5,0.75}), nhịp
tháng STEP=21, split lịch `2025-11-08` (train n=13 tháng / test n=11 tháng).

- 9/48 cấu hình có cải thiện>0 cả 2 giai đoạn (thắng nhất: `win=90 premium>p60→x0.25`,
  train +2.28%, test +1.12%). **Nhưng CI95% (block-bootstrap) chứa 0 ở CẢ HAI** (train
  [−0.34%, 4.69%], test [−0.63%, 2.25%]) và placebo (phanh ngẫu nhiên cùng số tháng) cho
  biên độ ngang ngửa tín hiệu thực (5 seed test: −1.52%, −1.26%, **+2.36%**, **+1.54%**,
  −1.26%) — không phân biệt được với ghìm-ngẫu-nhiên.
- **⇒ NO-GO** — chỉ 4 tháng bị phanh mỗi giai đoạn (23 tháng dữ liệu ⇒ ít nhịp DCA), quá
  mỏng để CI hẹp lại; không đủ chứng cứ tách tín hiệu khỏi nhiễu.

**Test 4 — nén biên độ ("vol squeeze", `scripts/volsqueeze-study.ts`):** cơ chế HOÀN TOÀN
khác 3 test trên — không dùng premium/usdVnd, không canh VỊ TRÍ giá (họ đó đã LOẠI ở
`docs/dca-zone-v2.md`: relpos/zscore/bollinger/stoch/rsi/drawWin/pullback). Giả thuyết: biên
độ (vol30) đang THẤP so với lịch sử gần (nén) thường đi trước một cú bung mạnh — mua ngay
lúc nén có thể rẻ hơn chờ bung. Rule mới `volsqueeze` thêm vào `src/lib/dca-window.ts`
(percentile của vol30 trong cửa sổ trailing, đơn vị test riêng: `dca-window.test.ts`). Đo
trên ĐẦY ĐỦ 15 năm XAU/USD (không mỏng như VN) — 227 neo (train 138/test 89), cùng khung
`rangePos`/mua-ngay/placebo/CI95 của `dca-zone-study-v2.ts`, split năm 2019 chuẩn (không
phải split lịch tạm như 3 test trên). Grid: window {21,42,63,126} × pct {10,15,20,25,30}.

- **0/20 cấu hình qua cổng.** Ứng viên gần nhất (`window=21,pct=20`): train Δmua-ngay
  = +0.019 (CI [−0.036, 0.071], chứa 0), test Δmua-ngay = **+0.049** (CI [0.002, 0.100],
  lệch khỏi 0 nhưng SAI HƯỚNG — mua lúc nén biên độ RA ĐẮT HƠN mua-ngay, không rẻ hơn).
  Đây là NO-GO có sức mạnh thống kê (mẫu 227 neo đủ lớn, CI hẹp), không phải "mẫu mỏng nên
  chưa rõ" như 3 test premium — nén biên độ thực sự không mang thông tin về giá rẻ/đắt
  trong 30 ngày tới.

**Test 5 — chênh nhẫn/miếng ("ring-vs-bar"), CHẶN bởi thiếu data (không chạy được):**
`ringDiscountPct = (sjcSell − ringSell)/sjcSell × 100` đã có sẵn trong tiêu chí premium SỐNG
(`src/lib/criteria.ts:256-267`, dùng ngưỡng cố định >8%/​<0% cho điểm ±1) — tức "ring-vs-bar
anomaly" mà `CLAUDE.md` mô tả trong sub-signal premium ĐÃ được implement, chỉ chưa từng được
backtest như một tín hiệu canh giờ Gom Rải (rangePos/brake). Khi thử build tín hiệu đó: check
`public/data/history/vn-gold.json` (493 phiên) chỉ có **7 phiên** có `ringSell` khác null
(2026-06-11, 06-12, 06-13, 06-14, 06-16, 07-03, 07-05 — quote nhẫn mới bắt đầu được ghi gần
đây, có khoảng trống). 7 điểm dữ liệu không đủ để chia train/test hay tính CI ở BẤT KỲ khung
đo nào trong repo (ngưỡng ≥6 tháng của CLAUDE.md cho premium cần hàng trăm phiên). **Không
phải NO-GO cơ chế — là NO-GO dữ liệu**: đáng thử lại khi `ringSell`/`ringBuy` được ghi đều đặn
đủ lâu (cùng nhịp tự tích lũy đã cho phép premium/usdVnd qua ngưỡng ≥6 tháng ở test 1-3).

**Cập nhật 2026-09-05 (P2-1) — nhẫn đã tích lũy 50 phiên, và một lỗ hổng thu số đã bị bịt:**
tới 2026-09-05, `vn-gold.json` có **50 phiên** `ringSell` khác null (2026-06-11..09-05), vẫn
dưới ngưỡng ≥6 tháng nên ring-vs-bar VẪN CHẶN — nhưng nguyên nhân mất ngày đã tìm ra và sửa:
BTMC là nguồn DUY NHẤT còn báo giá nhẫn (SJC bị Cloudflare 403, cafef chỉ có SJC) và
`scripts/fetch.ts` gọi nó bằng `http://api.btmc.vn/...`, trong khi host đã ngừng nghe port 80
(đo từ IP nhà: `http://` timeout ~10,5s cả 3 lần, `https://` trả 200 trong ~150ms cả 3 lần).
Mỗi lần BTMC hỏng, fetch rơi xuống cafef và ghi `ringSell = null` cho ngày đó — mất vĩnh viễn
(hôm sau `vnToday` đã đổi). Đã đổi sang `https://`; kiểm lại `fetchVnGold()` trả
`source: "btmc"` kèm `ringBuy/ringSell`. Vẫn còn 8 phiên trống trước bản sửa (2026-07-11, 07-12,
07-24, 07-30, 07-31, 08-01, 08-04, 09-04) — CafeF không có giá nhẫn nên không backfill được.
Mốc đủ dữ liệu để chạy ring-vs-bar: ~2027-04 (đồng hồ 6 tháng tính lại: nhẫn null 2026-09-28..10-22 do máy sync nhà ngừng, không backfill được).

**Test 6 — lệch tương quan liên thị trường ("cross-asset divergence", `scripts/divergence-study.ts`):**
cơ chế khác hẳn 5 test trên — không dùng VN premium, không dùng vị trí giá hay biến động, mà
dùng TƯƠNG QUAN trượt giữa log-return XAU/USD và DXY (`corr30`, Pearson trên cửa sổ trailing
{10,21,42,63} phiên, past-only). Phân phối thực đo: p10=−0.71 p50=−0.46 p90=−0.06 (thiên âm
như kỳ vọng — vàng/đô la thường nghịch chiều). Giả thuyết: khi tương quan "decouple" (lệch dương
bất thường, gate `corr30 ≥ thr` với thr∈{0, 0.1, 0.2, 0.3, 0.4}) là bất ổn tạm, thường đảo
ngược — mua lúc đó rẻ hơn chờ tương quan âm "bình thường" trở lại. Đo trên ĐẦY ĐỦ 15 năm
XAU/DXY (không mỏng như VN), cùng khung `rangePos`/mua-ngay/placebo/CI95/split-2019 của
`dca-zone-study-v2.ts`/test 4 — 227 neo (train 138/test 89), grid 20 cấu hình.

- **0/20 cấu hình qua cổng.** Ứng viên gần nhất (`window=10,thr=0`): train Δmua-ngay = +0.054
  (CI [−0.033, 0.141], chứa 0), test Δmua-ngay = **+0.098** (CI [0.003, 0.196], lệch khỏi 0
  nhưng SAI HƯỚNG — mua lúc decoupling RA ĐẮT HƠN mua-ngay). Cùng dạng NO-GO có sức mạnh thống
  kê như test 4 (mẫu 227 neo, CI hẹp) — decoupling tương quan không mang thông tin về giá
  rẻ/đắt trong 30 ngày tới.

**⇒ PHÁN QUYẾT CHUNG: NO-GO cho 5 tín hiệu đã chạy được (premium-window, usdVnd-window, joint
premium+usdVnd, premium-brake, vol-squeeze, cross-asset divergence); 1 tín hiệu (ring-vs-bar)
CHẶN bởi thiếu data, chưa chạy được.** Không wiring vào UI. Nguyên nhân khác nhau theo nhóm:
test 1+2+joint (xu hướng tăng mạnh xóa khoảng trống canh giờ/tháng, đo trên VN 17-23 tháng),
test 3 (mẫu quá mỏng — 23 tháng, không phải thiếu tín hiệu, brake là họ ĐÃ thành công trong
repo cho tín hiệu giá — đáng thử lại khi data VN dài hơn), test 4+6 (mẫu khỏe 15 năm XAU,
tín hiệu thực sự không tồn tại — không đáng thử lại trừ khi đổi cơ chế đo), test 5 (chưa đủ
data để test, không phải cơ chế sai). Không tái mở test 1-3 mà không chạy lại 2 script trên
với data VN mới; test 4+6 coi như đã đóng (đủ mẫu để kết luận chắc); test 5 mở lại khi
`ringSell`/`ringBuy` tích lũy đủ ≥6 tháng liên tục.

**Caveat trung thực:** test 1-3 dùng 1 giai đoạn thị trường VN (tăng mạnh liên tục,
2025-02→2026-07), split theo lịch không theo năm (không có nhiều chu kỳ để kiểm tra),
mẫu neo/tháng mỏng (13–28 neo test 1+2; 11–13 tháng test 3). Test 4+6 dùng đủ 15 năm XAU nên
không có caveat mẫu mỏng — kết luận NO-GO đáng tin hơn. Test 5 không có caveat mẫu mỏng —
CHƯA CÓ mẫu (7 điểm), khác hẳn "mỏng nhưng đo được". Không đủ để khẳng định "premium/ring VN
không có giá trị" — chỉ khẳng định "chưa đủ chứng cứ (hoặc chưa đủ data) với các cách đo này".

**Tái lập:** `npx tsx scripts/premium-accum-study.ts`, `npx tsx scripts/premium-brake-study.ts`
(dùng data đã commit, không cần fetch), `npx tsx scripts/volsqueeze-study.ts` (fetch XAU),
`npx tsx scripts/divergence-study.ts` (fetch XAU + DXY). Test 5 (ring-vs-bar) không có script
tái lập — chặn ở bước kiểm tra cỡ mẫu, xem số phiên `ringSell` khác null trong
`public/data/history/vn-gold.json`.

## Thử feature 2026-06: lợi suất thực (DFII10) + Vàng/Bạc — kết quả

`scripts/bottom-feature-study.ts` (grid {rsi,macro,ryield,gsr} bước .25 × 3 bộ bin, gate train<2019/test≥2019, tối ưu precision bin-cao chu kỳ H=126/ε3%, recall sàn n≥40, CI 95% block-bootstrap). Đối chiếu mốc `scripts/bottom-detection-compare.ts`: confluence 2 tầng = no-op (chung điểm số); cycle=3 hiện tại đã 76% win 6 tháng.

**Độ phủ:** ryield 1425/1425, gsr 1425/1425 ngày lưới (2009-06→2026-06).

| Cấu hình | train prec (n, base 33%) | test prec (n, base 52%) | CI test |
| --- | --- | --- | --- |
| Mốc {rsi:.5, macro:.5} | 40% (n=86) | 72% (n=57) | [54.4–89.5] |
| {rsi:.5, ryield:.25, gsr:.25} | **39%** (n=99) | **82%** (n=72) | [72.2–91.7] |
| {rsi:.25, macro:.25, ryield:.25, gsr:.25} | 38% (n=64) | 76% (n=101) | [66.3–84.2] |

**Phán quyết: NO-GO (GO theo chữ, nhưng overfit giai đoạn test).** Script in "GO" vì CI-lo test (72,2%) > mốc (72,0%) — nhưng biên chỉ **0,2 điểm**, và quan trọng hơn: cấu hình thắng **bỏ macro về 0** và có **train precision 39% — THẤP HƠN mốc (40%)** và sát base-rate train (33%). Tức 2 feature mới **không giúp gì ở giai đoạn train (2009–2018)**; toàn bộ "cải thiện" nằm ở test (2019–2026). Đây đúng dấu hiệu **overfit theo chế độ thị trường**: thắng test, thua train, vứt feature đã kiểm chứng (macro), vượt mốc 0,2đ.

→ **Giữ cấu hình hiện tại `{rsi:.5, macro:.5}`.** Không wire live ryield/gsr (Pha 2 hoãn). Theo chính tiêu chí spec, kết quả biên giới ⇒ cần ML cross-check + một held-out thật trước khi tin; bằng chứng hiện tại KHÔNG đủ để đổi config. Ghi nhận như đã loại GPR/VIX: feature hợp lý về lý thuyết nhưng không sống sót kiểm chứng 2 giai đoạn.

## Hiển thị theo BẬC thay cho % (2026-09-25) — spec `docs/superpowers/specs/2026-09-25-bottom-tier-display-design.md`

**Vì sao bỏ %.** Kiểm toán walk-forward (`bottom.json.calibration`) cho thấy `prob` tầng chu kỳ
bị **hiệu chuẩn ngược** ở vùng cao: máy nói 60–80% thì thực tế đúng 26%, 80–100% đúng 47%,
trong khi 40–60% đúng 45%. 84 nút walk-forward prob ≥60% chỉ đúng 25, dồn vào hai chế độ:
2011–2013 đúng 4/49, 2023–2025 đúng 18/22 ⇒ con số % phản ánh CHẾ ĐỘ THỊ TRƯỜNG, không phải độ
chắc chắn. So Brier walk-forward sòng phẳng: prob hiện tại 0,236 / **0,271**; chỉ dùng tỉ lệ
nền **0,211** / 0,284; co 50% về nền 0,221 / 0,272 (train / test) — **không phương án % nào
thắng ở cả hai giai đoạn**.

**Cái vẫn bền: thứ hạng bin.** Đo qua CHÍNH hàm hiển thị `bottomTierOf` (đã gồm cổng sụp nhanh),
lưới 3 phiên, cụm = khối H phiên cố định (`computeTierEvidence`, tính lại mỗi lần cron vào `bottom.json.tierEvidence`):

| Bậc | Chu kỳ train | Chu kỳ test | Sóng train | Sóng test |
| --- | --- | --- | --- | --- |
| **high** (bin 3, không sụp nhanh) | 48,1% (14 đợt) | 69,8% (9 đợt) | 53,8% (22) | 64,8% (16) |
| normal | 30,8% | 53,2% | 39,9% | 53,9% |
| low (bin 0–1) | 27,8% | 42,2% | 38,0% | 41,5% |
| *nền* | *30,6%* | *49,8%* | *40,0%* | *49,5%* |

high > nền > low ở **cả hai tầng × cả hai giai đoạn** — khóa bằng test
(`bottom-tier.evidence.test.ts`, kiểm THỨ HẠNG trên timeline hiện tại chứ không khóa số: mỗi ngày
cron gắn nhãn thêm một ngày cũ nên n/nền đổi nhẹ — khóa số cứng sẽ fail định kỳ). Gauge, gợi ý hành động (live + Time Machine) và
`summary.json` 1.6 (`tier` / `tierEvidence`) giờ đọc BẬC; `prob`/`ci`/`calibration` vẫn tính và
ghi như cũ nhưng không còn quyết định gì. Mức gợi ý `strong` bật theo bậc chu kỳ `high`.

**Cổng sụp nhanh hạ bậc.** bin 3 lúc êm 48,1% vs nền 31,3% (train) / 69,8% vs 50,1% (test);
lúc sụp nhanh (`isCrashDisplayMode`) chỉ 33,3% vs nền 27,5% (5 đợt) ⇒ `high` hạ xuống `normal`.
Thay cho việc đổi sang `probUnweighted` (bản đó cũng sai như nhau).

**Giới hạn:** chỉ THỨ HẠNG bền — khoảng cách tới nền thay đổi theo thời kỳ (+17,5 vs +20pt chu
kỳ); bậc high tầng chu kỳ ở test chỉ 9 đợt độc lập. Engine, nhãn, trọng số KHÔNG đổi.

## "Thị trường êm" (OHLCV biên độ phiên hẹp) — LOẠI (NO-GO 2026-09-25, `scripts/calm-bottom-study.ts`)

Spec pre-registered: `docs/superpowers/specs/2026-09-25-calm-market-bottom-study-design.md`.
Yahoo `GC=F` có sẵn high/low/volume 20 năm mà engine chưa từng dùng; khảo sát sơ bộ 5 feature
OHLCV (biên độ nở, bóng nến dưới, CLV, khối lượng đột biến, tỉ trọng khối lượng phiên giảm) chỉ
có một ứng viên đúng chiều ở cả hai giai đoạn: **biên độ phiên HẸP** `rangeExp(w)` = trung bình
(high−low)/close w phiên / trung vị 60 phiên trước đó (≤p20: +3,3pt train, +21,2pt test).
Khối lượng bán tháo cao đổi dấu giữa hai giai đoạn (−7,7 / +26,7pt, 4 đợt), bóng nến dưới sai
chiều (−9,9pt test) — loại ngay ở vòng sơ bộ.

Cổng đầy đủ (4 cổng, grid p {10,20,30} × w {5,10} × tầng {chu kỳ, sóng} = 12 ô):

| Cổng | Kết quả |
| --- | --- |
| G1 lift > 0 VÀ CI95 theo cụm trên nền, cả hai giai đoạn | **0/12** — CI train luôn chứa nền |
| G2 vượt p95 placebo khối liền kề cùng số ngày | **0/12** — lift train 0,3–7,8pt vs placebo p95 8–30pt |
| G3 vẫn lift trong nhóm momentum-12m > 0 (không phải chỉ báo bull) | 6/12 |
| G4 ≥ 8 đợt độc lập mỗi giai đoạn | 9/12 |
| **Qua cả 4** | **0/12** |

Ô sơ bộ tốt nhất (chu kỳ, w=5, p20): train +3,3pt (19 đợt, CI 16,1–50,9% chứa nền 30,6%,
placebo p95 +10,4pt) / test +21,2pt (13 đợt, placebo p95 +27,7pt) — **thua placebo ở cả hai
giai đoạn**. Test mạnh chỉ phản ánh chế độ tăng giá ít biến động 2019–2026, cùng họ thất bại
với vol-squeeze. **Đóng họ OHLCV biên độ/khối lượng** — không mở lại khi chưa có cơ chế mới.

## Ghi chép chuyển từ CLAUDE.md (2026-12-24)

Giữ nguyên văn. CLAUDE.md chỉ còn quy tắc và lý do ngắn; chi tiết nằm ở đây.

An independent **Bottom Hunter** layer (2-tier cycle/swing near-bottom probability, driven by RSI oversold + macro reversal, validated out-of-sample, see `docs/bottom.md`) does NOT touch the buy/sell composite. **Display = TIER, not % (2026-09-25, `src/lib/bottom-tier.ts` — do not silently revert to showing `prob`):** walk-forward calibration showed `prob` is REVERSE-calibrated at the top (said 60–80% ⇒ 26% right; 2011–13 4/49, 2023–25 18/22 — it tracks regime, not certainty) and no %-variant (recency, unweighted, shrink-to-base) beats Brier in BOTH eras; but bin RANK holds in both tiers × both eras (high > base > low, test-locked). Gauge, guidance `strong` (live + Time Machine, same `bottomTierOf`), hero and `summary.json` 1.6 (`tier`/`tierEvidence`) read the tier; `prob`/`ci`/`calibration` are still computed and published but decide nothing. Crash gate demotes `high` → `normal` (bin 3 while crashing: 33.3% vs base 27.5%). Tier evidence is computed EACH CRON by `computeTierEvidence` into `bottom.json.tierEvidence` (NOT a hardcoded constant: each run labels one more old day, so n/base drift slightly and a locked constant would fail every few days and spam Telegram); `bottom-tier.evidence.test.ts` locks the RANK (high > base > low, both tiers × both eras) instead of the numbers. **Recency-504 (2026-07):** `prob` is the same-bin base-rate **recency-weighted** `0.5^(age/504)` (`BOTTOM_CONFIG.recencyHalflife`, same halflife Bear Downside validated) — fixes the measured bull-era undershoot (cycle test bias +19.8pt→+10.7pt); CI is computed in the SAME weighting scheme (`weightedBlockBootstrapCi`, estimate∈own-CI test-locked); `probUnweighted` + `ess` kept alongside. HONEST framing: a bias/regime correction, NOT a significant accuracy gain (ΔBrier CI straddles 0) — evidence in `docs/bottom.md` "Recency-504" (scripts `bottom-calibration-study`, `bottom-recency-deep-study`, `bottom-recency-guard-study`; keep tables synced). **Measured failure mode:** recency over-shoots during fast crashes (2020 −19pt; days where it was ≥55%-confident while drawdown42≥8% were 0/2 right in cycle test) ⇒ **acute-crash display gate**: when Bear DCA phase=="acute" **OR drawdown-from-42-session-peak ≥ 8%** (`isCrashDisplayMode`, widened 2026-09-25 — the phase-only gate measures depth from the ALL-TIME high and missed 37 prob≥55% days in 4 episodes that were **0/37 right**), every prob reader (gauges, guidance, hero, Time Machine via as-of `bearDcaAt` + `trailingDrawdownPct`, summary.json `crashMode`) falls back to `probUnweighted` + warning. Honest limit: unweighted does NOT rescue those days (32/37 still ≥55%), so the gate is a "don't trust this number while crashing" warning, not a fix — the UI says so. A statistical guard (drawdown blend toward unweighted) was tested and REJECTED (half-fix, adds a knee param, fails the 2-phase gate). The "Gom rải" prob≥60 flag (level `dca`) looked viable under recency-504 (7 episodes/6 years, win6T 85% vs base 63%) but a full trigger/TTL/cooldown grid (`scripts/gomrai-study.ts`, 2026-07) found **0/528 configs pass the 2-phase gate + same-n placebo** — REJECTED and removed from the UI 2026-07 (level `dca` no longer fires; kept in the union type). Do not re-add without re-running that study. `bottom.json.calibration` surfaces walk-forward reliability buckets (A2); never present the CI as covering regime drift (measured coverage of forward-504-session rates is only 14–61%). **Gom rải v3 — premium SJC / USD-VND / vol-squeeze / cross-asset divergence (2026-07-06, NO-GO, `scripts/premium-accum-study.ts` + `scripts/premium-brake-study.ts` + `scripts/volsqueeze-study.ts` + `scripts/divergence-study.ts`):** the VN-premium backfill now covers ~23 months (past the ≥6-month threshold), so several genuinely new signal families were tested — premium/usdVnd per-window timing incl. a joint AND-gate (rangePos methodology, 0/66 pass), premium-as-long-term-DCA-brake (mirrors the shipped Accumulation brake, 9/48 show improvement>0 both eras but CI95 contains 0 in both and placebo scatter matches signal magnitude — sample too thin, only 11-13 months/era), volatility-squeeze timing (new `volsqueeze` rule in `src/lib/dca-window.ts`, tested on the FULL 15yr XAU/USD history via the dca-zone-v2 rangePos framework — 0/20 pass, test-era CI excludes 0 but in the WRONG direction), and cross-asset divergence (rolling XAU/DXY return correlation `corr30` breaking from its typical negative baseline toward decoupling, same full-15yr rangePos framework — 0/20 pass, same well-powered-wrong-direction failure as vol-squeeze). A sixth candidate, **ring-vs-bar spread** (`ringDiscountPct` already live in `src/lib/criteria.ts`'s premium criterion as a fixed-threshold heuristic, never backtested as a timing signal) is BLOCKED, not rejected: `vn-gold.json`'s `ringSell`/`ringBuy` fields had only 7 non-null rows when the study ran (quotes started 2026-06-11, with gaps) — nowhere near enough to split train/test or compute a CI. **Ring collection fixed 2026-09-05 (P2-1):** BTMC is the ONLY source that still quotes ring gold (SJC 403s behind Cloudflare even from a residential IP; cafef carries SJC only), and `scripts/fetch.ts` called it over `http://api.btmc.vn/…` after that host stopped listening on port 80 — measured from the home IP, `http://` timed out ~10.5s on all 3 attempts while `https://` returned 200 in ~150ms with the `NHẪN TRÒN TRƠN` row present. Every BTMC failure silently fell through to cafef and wrote `ringSell: null` for that day, unrecoverable afterwards. Now on HTTPS; 50 non-null rows as of 2026-09-05 with 8 pre-fix gaps that cannot be backfilled. Ring-vs-bar unblocks around 2027-04 (≥6 continuous months; ring was null 2026-09-28..10-22 because the home sync device stopped — unrecoverable, the clock restarts). REJECTED for now (except ring-vs-bar, which is untested); evidence + caveats in `docs/bottom.md` "Tín hiệu Gom rải v3". Worth re-running premium-brake-study specifically once more VN history accumulates (mechanism family matches the one that already succeeded for Accumulation brake — that one was a sample-size NO-GO, not a signal NO-GO); vol-squeeze and cross-asset divergence are closed (well-powered negatives, don't re-open without a new mechanism); ring-vs-bar should be revisited once ring quotes accumulate ≥6 months of continuous history.
