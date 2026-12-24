"use client";

import { useEffect, useMemo, useState } from "react";
import type { TimelinePoint, VnGoldEntry } from "@/lib/types";
import {
  RANGES,
  POINTS_PER_MONTH,
  windowFor,
  unitSeries,
  buildGeom,
  defaultUnit,
  type PriceUnit,
} from "@/lib/price-chart";
import { centerWindow } from "@/lib/brush";
import { idxRuns, idxsAtOrAbove } from "@/lib/timeline";
import type { AsOfEngine } from "@/lib/as-of";
import PanZoomChart from "./PanZoomChart";

const fmtDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
const UNIT_TOGGLE_ARIA_LABEL = "Đơn vị biểu đồ: $/oz hoặc ₫/chỉ";

/** Biểu đồ duy nhất của trang: chọn ngày ở đây thì mọi phần bên dưới lật sang ngày đó. */
export default function PriceChart({
  points,
  vnRows,
  selectedIdx,
  onSelect,
  engine,
  buyThreshold,
}: {
  points: TimelinePoint[];
  vnRows: VnGoldEntry[];
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
  engine: AsOfEngine;
  buyThreshold: number;
}) {
  const [months, setMonths] = useState<number | null>(1);
  /** null = cửa sổ theo nút khoảng thời gian; khác null = người dùng đã kéo/phóng to */
  const [win, setWin] = useState<{ start: number; span: number } | null>(null);
  /** null = chưa bấm nút đơn vị ⇒ theo nút khoảng thời gian (defaultUnit) */
  const [picked, setPicked] = useState<PriceUnit | null>(null);
  const [showSell, setShowSell] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const [testThr, setTestThr] = useState<number | null>(null);
  const unit = picked ?? defaultUnit(points, vnRows, months);

  const total = points.length;
  const def = windowFor(total, months);
  const span = Math.min(total, win?.span ?? def.span);
  const start = Math.max(0, Math.min(win?.start ?? def.start, total - span));

  // Ngày chọn từ thanh dưới / nút nhảy có thể nằm ngoài khung: đưa nó vào giữa. Về hôm nay thì
  // khung cũng về cuối, để không nhìn một năm cũ bên cạnh kết luận của hôm nay.
  useEffect(() => {
    if (selectedIdx === null) setWin((w) => (w && w.start + w.span < total ? null : w));
    else if (selectedIdx < start || selectedIdx >= start + span)
      setWin({ start: centerWindow(selectedIdx, span, total), span });
  }, [selectedIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const series = useMemo(() => unitSeries(points, vnRows, unit), [points, vnRows, unit]);
  const geom = useMemo(
    () => buildGeom(points, start, span, series.sjc, 700, 160, { xau: series.xau, unit }),
    [points, start, span, series, unit]
  );
  const firstFxDate = vnRows.find((row) => row.usdVnd !== null)?.date;

  // Nhảy theo ĐỢT (các ngày báo mua liền nhau = 1 đợt), không theo từng ngày.
  const buyStarts = useMemo(() => idxRuns(engine.signalIdxs).map(([a]) => a), [engine]);
  const from = selectedIdx ?? total;
  const prevBuy = buyStarts.findLast((i) => i < from);
  const nextBuy = buyStarts.find((i) => i > from);

  const thr = testThr ?? buyThreshold;
  const testIdxs = useMemo(() => (showTest ? idxsAtOrAbove(engine.comps, thr) : []), [showTest, engine, thr]);

  return (
    <section className="card pc" aria-label="Biểu đồ giá">
      <div className="pc-ranges">
        <select
          aria-label="Khoảng thời gian"
          value={win ? "custom" : String(months)}
          onChange={(e) => {
            const m = e.target.value === "null" ? null : Number(e.target.value);
            const next = windowFor(total, m);
            setMonths(m);
            // đang xem ngày cũ thì khung mới vẫn phải chứa ngày đó
            setWin(
              selectedIdx === null || selectedIdx >= next.start
                ? null
                : { start: centerWindow(selectedIdx, next.span, total), span: next.span }
            );
          }}
        >
          {win && (
            <option value="custom" disabled>
              Tùy chỉnh
            </option>
          )}
          {RANGES.map((r) => (
            <option key={r.label} value={String(r.months)}>
              {r.label}
            </option>
          ))}
        </select>
        <button
          className="iconbtn small-btn"
          onClick={() => setPicked(unit === "oz" ? "chi" : "oz")}
          aria-pressed={unit === "chi"}
          aria-label={UNIT_TOGGLE_ARIA_LABEL}
        >
          {unit === "oz" ? "$/oz" : "₫/chỉ"}
        </button>
        <span className="pc-legend muted small">
          <span>
            <i className="pc-line xau" /> Thế giới
          </span>
          <span>
            <i className="pc-line sjc" /> SJC
          </span>
        </span>
      </div>

      <PanZoomChart
        points={points}
        geom={geom}
        window={{ start, span }}
        onWindowChange={(next) => setWin(next)}
        onSelect={onSelect}
        selectedIdx={selectedIdx}
        markers={[
          { key: "x", className: "exp", idxs: testIdxs },
          { key: "v", className: "low", idxs: showSell ? engine.sellIdxs : [] },
          { key: "s", className: "start", idxs: engine.bottomStarts },
          { key: "b", className: "buy", idxs: engine.signalIdxs },
        ]}
        denseDots={span > 24 * POINTS_PER_MONTH}
        showAxis
        ariaLabel="Biểu đồ giá — chạm để chọn ngày, kéo để trượt, chụm 2 ngón hoặc Ctrl + lăn chuột để zoom"
      />

      <p className="muted small pc-note">
        <i className="pc-key buy" /> ngày báo mua, <i className="pc-key start" /> bắt đầu vùng đáy. Chạm một ngày để xem
        cả trang theo ngày đó.
        <span className="pc-wheel-hint"> Ctrl + lăn chuột để phóng to.</span>
        {unit === "chi" && geom.xauPath === null && firstFxDate
          ? ` Giá thế giới theo ₫ có từ ${fmtDate(firstFxDate)}.`
          : ""}
        {unit === "chi" && geom.xauFrom ? ` Giá thế giới theo ₫ có từ ${fmtDate(geom.xauFrom)}.` : ""}
        {geom.sjcPath === null && geom.sjcTailPath === null && vnRows.length > 0
          ? ` Giá SJC có từ ${fmtDate(vnRows[0].date)}.`
          : ""}
        {geom.sjcFrom ? ` Giá SJC có từ ${fmtDate(geom.sjcFrom)}.` : ""}
        {geom.sjcAsOf ? ` SJC giữ giá ngày ${fmtDate(geom.sjcAsOf)}, nguồn chưa cập nhật.` : ""}
      </p>

      <div className="pc-jump">
        <button className="iconbtn small-btn" disabled={prevBuy === undefined} onClick={() => onSelect(prevBuy!)}>
          ‹ Đợt báo mua trước
        </button>
        {selectedIdx !== null && (
          <button className="iconbtn small-btn" disabled={nextBuy === undefined} onClick={() => onSelect(nextBuy!)}>
            Đợt sau ›
          </button>
        )}
      </div>

      <details className="answer-more pc-more">
        <summary>Thêm dấu trên biểu đồ</summary>
        <label className="pc-check">
          <input type="checkbox" checked={showSell} onChange={(e) => setShowSell(e.target.checked)} />
          <span>
            Ngày điểm rất thấp <i className="pc-key low" />, chỉ tham khảo cho người bán: trong những năm giá tăng, dấu
            này gần như luôn sai.
          </span>
        </label>
        <label className="pc-check">
          <input type="checkbox" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} />
          <span>
            Ngày điểm tổng hợp đạt một ngưỡng bạn thử <i className="pc-key exp" />, chưa kiểm chứng.
          </span>
        </label>
        {showTest && (
          <label className="slider-row">
            <span>
              Ngưỡng +{thr}: <b>{testIdxs.length}</b> trên {total} ngày
            </span>
            <input type="range" min={0} max={100} step={1} value={thr} onChange={(e) => setTestThr(Number(e.target.value))} />
          </label>
        )}
      </details>
    </section>
  );
}
