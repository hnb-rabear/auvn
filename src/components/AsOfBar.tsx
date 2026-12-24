"use client";

import { useState } from "react";
import type { TimelinePoint } from "@/lib/types";
import { HORIZON_LABEL } from "@/lib/settings";
import { indexOnOrBefore } from "@/lib/timeline";

const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;

/**
 * Thanh duy nhất khi xem một ngày đã qua, ghim ở đáy màn hình: đổi ngày không phải cuộn, và chèn
 * nó vào không đẩy biểu đồ khỏi ngón tay vừa chạm.
 */
export default function AsOfBar({
  points,
  idx,
  onSelect,
  onBack,
}: {
  points: TimelinePoint[];
  idx: number;
  onSelect: (idx: number) => void;
  onBack: () => void;
}) {
  const { date, returns } = points[idx];
  const snap = (v: string) => points[indexOnOrBefore(points.map((p) => p.date), v)].date;
  // Gõ năm từng chữ số cho ra "0002-…": giữ chữ đang gõ riêng, chỉ nhảy khi ngày nằm trong lịch sử.
  const [seen, setSeen] = useState(date);
  const [draft, setDraft] = useState(date);
  if (seen !== date) {
    setSeen(date);
    if (snap(draft) !== date) setDraft(date); // đang gõ ngày nghỉ thì giữ nguyên chữ, rời ô mới sửa
  }
  // kỳ chưa tới hạn thì bỏ hẳn, không in "chưa có" ba lần
  const known = (["21", "63", "126"] as const)
    .map((h) => [HORIZON_LABEL[Number(h) as 21 | 63 | 126], returns[h]] as const)
    .filter((x): x is readonly [string, number] => x[1] !== null);
  const min = points[0].date;
  const max = points[points.length - 1].date;
  return (
    <div className="asof-bar" role="region" aria-label="Đang xem một ngày đã qua">
      <div className="asof-nav">
        <button className="iconbtn" disabled={idx === 0} onClick={() => onSelect(idx - 1)} aria-label="Phiên trước">
          ‹
        </button>
        <input
          type="date"
          aria-label="Ngày đang xem"
          value={draft}
          min={min}
          max={max}
          onChange={(e) => {
            const v = e.target.value;
            setDraft(v);
            // ngày nghỉ ⇒ phiên gần nhất trước đó
            if (v >= min && v <= max) onSelect(indexOnOrBefore(points.map((p) => p.date), v));
          }}
          onBlur={() => setDraft(date)}
        />
        <button className="iconbtn" onClick={() => onSelect(idx + 1)} aria-label="Phiên sau">
          ›
        </button>
        <button className="iconbtn asof-back" onClick={onBack}>
          Hôm nay
        </button>
      </div>
      <p className="asof-rets">
        {known.length === 0 ? (
          <span className="muted">Chưa đủ 1 tháng để biết giá đi về đâu.</span>
        ) : (
          <>
            <span className="muted">
              Sau đó<span className="asof-long"> giá thế giới</span>:
            </span>
            {known.map(([label, r]) => (
              <span key={label}>
                {label} <b className={r >= 0 ? "buy" : "sell"}>{pct(r)}</b>
              </span>
            ))}
          </>
        )}
      </p>
    </div>
  );
}
