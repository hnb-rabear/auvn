"use client";

import { useMemo } from "react";
import type { Analysis } from "@/lib/types";
import { spreadLabels } from "@/lib/price-chart";

const fmtDate = (iso: string) => iso.split("-").reverse().join("/");

const fmtNum = (v: number, d = 1) =>
  v.toLocaleString("vi-VN", { maximumFractionDigits: d });

/** Biểu đồ chênh lệch SJC so với giá thế giới quy đổi, kèm vạch percentile lịch sử. */
export default function PremiumChart({ analysis }: { analysis: Analysis }) {
  const series = analysis.premiumSeries ?? [];
  const pcts = analysis.premiumPercentiles;

  const chart = useMemo(() => {
    if (series.length < 30) return null;
    const W = 700;
    const H = 160;
    const PAD = 4;
    const vals = series.map((s) => s.value);
    const min = Math.min(...vals, 0);
    const max = Math.max(...vals);
    const x = (i: number) => (i / (series.length - 1)) * W;
    const y = (v: number) => H - PAD - ((v - min) / (max - min || 1)) * (H - PAD * 2);
    const path = series
      .map((s, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(s.value).toFixed(1)}`)
      .join("");
    const last = series[series.length - 1];
    return { W, H, path, y, lastY: y(last.value) };
  }, [series]);

  if (!chart || series.length < 30) return null;
  const last = series[series.length - 1];

  // percentile của chênh hiện tại so với toàn bộ lịch sử tự thu thập
  const pctNow =
    (series.filter((s) => s.value < last.value).length / Math.max(1, series.length - 1)) * 100;

  const lines = pcts
    ? ([
        [pcts.p80, "cao", "var(--warn-text)"],
        [pcts.p50, "giữa", "var(--muted)"],
        [pcts.p20, "thấp", "var(--buy)"],
      ] as const)
    : [];
  // SVG cao đúng H px (.premium-spark) ⇒ y của vạch dùng thẳng làm top của nhãn HTML
  const labelTops = spreadLabels(lines.map(([v]) => chart.y(v)), 16, 8, chart.H - 8);

  return (
    <section className="card">
      <div className="card-head">
        <h2>SJC đắt hơn thế giới bao nhiêu</h2>
        <span className="muted small">
          hôm nay <b>{fmtNum(last.value)}%</b>
        </span>
      </div>
      <div className="premium-plot">
        <svg
          className="spark premium-spark"
          viewBox={`0 0 ${chart.W} ${chart.H}`}
          preserveAspectRatio="none"
          aria-label="Biểu đồ chênh lệch SJC so với giá thế giới"
        >
          {lines.map(([v, label, color]) => (
            <line
              key={label}
              x1="0"
              y1={chart.y(v)}
              x2={chart.W}
              y2={chart.y(v)}
              style={{ stroke: color, opacity: "var(--ref-opacity)" }}
              strokeWidth="1"
              strokeDasharray="4 4"
            />
          ))}
          <path d={chart.path} fill="none" style={{ stroke: "var(--gold)" }} strokeWidth="1.6" />
        </svg>
        {/* nhãn + chấm cuối là HTML: trong SVG preserveAspectRatio="none" chữ và hình tròn bị kéo méo */}
        {lines.map(([v, label, color], i) => (
          <span key={label} className="premium-label" style={{ top: labelTops[i], color }}>
            {label} {fmtNum(v)}%
          </span>
        ))}
        <span className="premium-dot" style={{ top: chart.lastY }} aria-hidden />
      </div>
      {/* Hạ cấp 2026-09-15 (scripts/premium-gate-study.ts): chênh cao/thấp là GHI CHÚ
          CHI PHÍ, không phải thời điểm mua. Ở đúng kỳ hạn quyết định của người mua
          (H=5, 40 cụm độc lập — ô nhiều mẫu nhất) lời khuyên "đợi chênh hạ" đo ra SAI
          DẤU (−5,2pt). Đuôi ≤p20 chỉ có 7 cụm ở H21 / 3 cụm ở H63 ⇒ không đủ công suất
          để nói "mua lúc này ít thiệt nhất". Phía BÁN giữ nguyên (tham khảo người bán). */}
      <p>
        Hôm nay chênh lệch cao hơn {fmtNum(pctNow, 0)}% số ngày đã ghi.{" "}
        {pctNow >= 80
          ? "Đây là chi phí bạn trả thêm, không phải lý do để đợi: chưa có bằng chứng là chờ chênh lệch giảm thì mua được rẻ hơn."
          : pctNow <= 20
            ? "Chi phí mua vàng trong nước đang rẻ hơn thường lệ, nhưng đây không phải tín hiệu mua: có quá ít đợt như vậy để kiểm chứng."
            : ""}
      </p>
      <p className="muted small">
        Từ {fmtDate(series[0].date)} đến {fmtDate(last.date)}. Vạch cao: chỉ 20% số ngày đắt hơn. Vạch thấp: chỉ 20% số
        ngày rẻ hơn.
      </p>
    </section>
  );
}
