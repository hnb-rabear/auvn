"use client";

import { useEffect, useRef } from "react";
import {
  PRESETS,
  type Preset,
  type Zone,
  type CriterionKey,
  type CriterionResult,
  type PresetHealthFile,
} from "@/lib/types";
import { zoneClass } from "@/lib/settings";
import type { Evidence } from "@/lib/evidence";

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  criteria: CriterionResult[];
  weights: Record<CriterionKey, number>;
  preset: Preset | null;
  customized: boolean;
  health: PresetHealthFile;
  evidence: Evidence;
  composite: number;
  zone: Zone;
  verdictLabel: string;
  applyPreset: (id: string | null) => void;
  setWeight: (k: CriterionKey, v: number) => void;
}

const pct = (v: number | null) => (v === null ? "—" : `${v.toLocaleString("vi-VN")}%`);
const fmt = (n: number) =>
  (n > 0 ? "+" : "") + n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

export default function SettingsSheet({
  open,
  onClose,
  criteria,
  weights,
  preset,
  customized,
  health,
  evidence,
  composite,
  zone,
  verdictLabel,
  applyPreset,
  setWeight,
}: SettingsSheetProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // Mở: đưa tiêu điểm bàn phím vào sheet; đóng: trả về nút đã mở. Effect riêng chỉ theo `open`,
  // vì `onClose` đổi mỗi lần trang vẽ lại và sẽ giật tiêu điểm khỏi slider.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, [open]);

  // Khóa cuộn body + đóng bằng Esc khi sheet mở.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <>
      <div
        className={`sheet-overlay ${open ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`sheet ${open ? "open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Thiết lập preset và trọng số"
        aria-hidden={!open}
        // Đóng = ẩn hẳn khỏi luồng Tab: aria-hidden + dịch ra ngoài màn hình vẫn để
        // slider/nút nhận focus, người dùng bàn phím lạc vào panel vô hình.
        inert={!open}
      >
        <div className="sheet-handle" />
        <div className="sheet-head">
          <strong>Thiết lập</strong>
          <button ref={closeRef} className="sheet-close" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </div>

        {/* Dải verdict ghim — cập nhật realtime theo prop từ Dashboard */}
        <div className="sheet-verdict">
          <span className={`v-zone ${zoneClass(zone)}`}>{verdictLabel}</span>
          <span className="muted">điểm {fmt(composite)}</span>
        </div>

        {/* Chip preset */}
        <div className="preset-row">
          <button
            className={`iconbtn ${!preset && !customized ? "active" : ""}`}
            onClick={() => applyPreset(null)}
          >
            Toàn cảnh
          </button>
          {PRESETS.map((p) => {
            const ev = evidence.presets[p.id];
            const hStatus = health.items.find((i) => i.presetId === p.id)?.status;
            return (
              <button
                key={p.id}
                className={`iconbtn ${preset?.id === p.id ? "active" : ""}`}
                onClick={() => applyPreset(p.id)}
                title={`Đúng ${pct(ev.trainFav)} (2009–2018) / ${pct(ev.testFav)} (2019–nay)`}
              >
                {hStatus === "degraded" ? "⚠ " : ""}
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Slider trọng số */}
        <div className="settings">
          {criteria.map((c) => (
            <label key={c.key} className="slider-row">
              <span>
                {c.label} — {Math.round(weights[c.key] * 100)}%
              </span>
              <input
                type="range"
                min={0}
                max={50}
                value={Math.round(weights[c.key] * 100)}
                onChange={(e) => setWeight(c.key, Number(e.target.value) / 100)}
              />
            </label>
          ))}
        </div>

        {/* Giải thích thu gọn — sheet mặc định ngắn, không cuộn */}
        <details className="acc">
          <summary className="acc-sum">
            <span className="acc-sum-text">
              <span className="acc-sum-title">Giải thích</span>
            </span>
            <span className="acc-chev">▸</span>
          </summary>
          <div className="acc-body">
            <p className="muted small">
              <b>Toàn cảnh</b> đếm xem mấy trong ba kỳ hạn (1, 3, 6 tháng) đang báo mua. Chọn riêng{" "}
              <b>một kỳ hạn</b> thì trang chỉ nhìn kỳ đó. Công thức của ba kỳ hạn được chọn từ 17 năm dữ
              liệu và hơn mức nền ở cả trước lẫn sau 2019. Giới hạn đã đo: khi chọn công thức chỉ bằng dữ
              liệu có trước năm đang chấm, chỉ kỳ 1 tháng còn hơn nền; kỳ 3 và 6 tháng thua nền. Hãy đọc
              các tỉ lệ đó như mô tả quá khứ.
            </p>
            <p className="muted">
              Điểm tổng hợp tính lại ngay theo trọng số bạn chọn. Lưu trên máy bạn. Kéo
              slider sẽ thoát chế độ preset. Lưu ý: bảng % kiểm chứng tính theo trọng số mặc định.
            </p>
          </div>
        </details>
      </div>
    </>
  );
}
