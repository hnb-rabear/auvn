"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  CRITERION_LABELS,
  PRESETS,
  type Preset,
  type CriterionKey,
  type CriterionResult,
  type PresetHealthFile,
} from "@/lib/types";
import { HORIZON_LABEL, parseChi } from "@/lib/settings";

/** mở để làm gì: "chi" = thẳng tới ô số chỉ mỗi tháng */
export type SheetTarget = "all" | "chi";

const fmtChi = (v: number) => v.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/**
 * Hai điều chỉ người dùng biết: định giữ bao lâu và mỗi tháng mua bao nhiêu. Trọng số thô nằm
 * trong phần gập, vì chạm nhầm một thanh trượt là rời khỏi mọi chế độ đã kiểm chứng.
 * <dialog> gốc lo sẵn: khóa tiêu điểm trong hộp, Esc, lớp phủ, trả tiêu điểm về nút đã mở.
 */
export default function SettingsSheet({
  target,
  onClose,
  criteria,
  weights,
  preset,
  customized,
  health,
  applyPreset,
  setWeight,
  baseChi,
  onBaseChiChange,
}: {
  /** null = đang đóng */
  target: SheetTarget | null;
  onClose: () => void;
  criteria: CriterionResult[];
  weights: Record<CriterionKey, number>;
  preset: Preset | null;
  customized: boolean;
  health: PresetHealthFile;
  applyPreset: (id: string | null) => void;
  setWeight: (k: CriterionKey, v: number) => void;
  baseChi: number;
  onBaseChiChange: (chi: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const chiRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  // Chữ đang gõ chỉ lấy lại từ số đã lưu lúc MỞ hộp: đồng bộ theo baseChi thì "2,5" xóa thành
  // "2," bị viết lại thành "2", gõ tiếp 7 ra 27 chỉ.
  const [chiText, setChiText] = useState(fmtChi(baseChi));
  useEffect(() => setChiText(fmtChi(baseChi)), [target]); // eslint-disable-line react-hooks/exhaustive-deps
  /** bấm giữ trong hộp rồi nhả ra ngoài (bôi đen số) không được đóng hộp */
  const pressedBackdrop = useRef(false);
  const chiBad = parseChi(chiText) === null;

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (target === null) {
      if (d.open) d.close();
      return;
    }
    if (!d.open) d.showModal();
    if (target === "chi") {
      chiRef.current?.focus();
      chiRef.current?.select();
    }
  }, [target]);

  const holds: { id: string | null; label: string; hint: string }[] = [
    { id: null, label: "Chưa biết", hint: "(xem cả ba kỳ hạn)" },
    ...PRESETS.map((p) => ({
      id: p.id,
      label: `Khoảng ${HORIZON_LABEL[p.horizonDays]}`,
      hint: health.items.find((i) => i.presetId === p.id)?.status === "degraded" ? "⚠ đang kém trên dữ liệu mới" : "",
    })),
  ];

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={`${uid}-title`}
      onClose={onClose}
      onPointerDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => e.target === e.currentTarget && pressedBackdrop.current && onClose()}
    >
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id={`${uid}-title`}>Thiết lập</h2>
          <button className="sheet-close" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </div>

        <fieldset className="hold">
          <legend>Bạn định giữ vàng bao lâu?</legend>
          {holds.map((h) => (
            <label key={h.label}>
              <input
                type="radio"
                name={`${uid}-hold`}
                checked={!customized && (preset?.id ?? null) === h.id}
                onChange={() => applyPreset(h.id)}
              />
              <span>
                {h.label}
                {h.hint && <span className="muted"> {h.hint}</span>}
              </span>
            </label>
          ))}
          {customized && (
            <p className="hold-custom">
              Đang dùng trọng số bạn tự chỉnh, chưa kiểm chứng.{" "}
              <button className="iconbtn small-btn" onClick={() => applyPreset(null)}>
                Về mặc định
              </button>
            </p>
          )}
          <p className="muted">
            Thử lại trên những năm chưa dùng để chọn công thức, chỉ kỳ 1 tháng còn hơn mua vào ngày bất kỳ; kỳ 3 và
            6 tháng thì không.
          </p>
        </fieldset>

        <div className="chi-field">
          <label htmlFor={`${uid}-chi`}>Mỗi tháng bạn thường mua bao nhiêu chỉ?</label>
          <input
            ref={chiRef}
            id={`${uid}-chi`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={chiText}
            aria-invalid={chiBad}
            aria-describedby={`${uid}-chi-note`}
            onChange={(e) => {
              setChiText(e.target.value);
              const n = parseChi(e.target.value);
              if (n !== null && n !== baseChi) onBaseChiChange(n);
            }}
            onKeyDown={(e) => e.key === "Enter" && !chiBad && onClose()}
          />
          <p id={`${uid}-chi-note`} className={chiBad ? "field-error" : "muted"} role={chiBad ? "alert" : undefined}>
            {chiBad
              ? `Nhập số từ 0,1 đến 100. Trang vẫn tính theo ${fmtChi(baseChi)} chỉ.`
              : "Trang nhân số này với mức mua gợi ý của tháng. Chỉ lưu trên máy bạn."}
          </p>
        </div>

        <details className="answer-more sheet-weights">
          <summary>Tự chỉnh trọng số (chưa kiểm chứng)</summary>
          <p className="muted">Kéo một thanh là trang chấm theo trọng số của bạn, không theo kỳ hạn đã chọn ở trên.</p>
          {criteria.map((c) => (
            <label key={c.key} className="slider-row">
              <span>
                {CRITERION_LABELS[c.key]}: {Math.round(weights[c.key] * 100)}%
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
        </details>
      </div>
    </dialog>
  );
}
