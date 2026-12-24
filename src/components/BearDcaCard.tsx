"use client";
import { useState } from "react";
import { phaseNote, qtyForPhase } from "@/lib/bear-dca";
import { DCA_PHASE_LABEL } from "@/lib/as-of";
import { dcaChiThisMonth } from "@/lib/settings";
import type { BearDcaAnalysis, BearDcaHealth, BearPhase } from "@/lib/types";

const fmtNum = (x: number) => x.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

const PHASES: BearPhase[] = ["bull", "acute", "grind", "recovery"];
const ACTION: Record<string, string> = {
  "1.5": "Mua nhiều hơn, gấp rưỡi mức thường",
  "1": "Mua đều như mọi tháng",
  "0.75": "Mua ít lại, ba phần tư mức thường",
  "0.5": "Mua rất ít, một nửa mức thường",
};

export default function BearDcaCard({
  bearDca: a,
  health,
  baseChi,
  onEditAmount,
}: {
  bearDca: BearDcaAnalysis;
  health: BearDcaHealth;
  baseChi: number;
  onEditAmount: () => void;
}) {
  const [override, setOverride] = useState<BearPhase | null>(null);

  const phase = override ?? a.phase;
  const mult = qtyForPhase(phase, a.ddFromAth, a.pricePct2y);
  const tone = mult >= 1 ? "buy" : "neutral"; // mua ít không phải lỗi hay lỗ, nên không đỏ
  const byDepth = phase === "acute" || phase === "recovery";
  const barPct = byDepth ? Math.min(a.ddFromAth * 200, 100) : a.pricePct2y !== null ? Math.round(a.pricePct2y * 100) : 50;

  return (
    <section className="card">
      <p className={`dca-action ${tone}`}>{ACTION[String(mult)]}</p>
      <p className="dca-chi">
        <b>≈{fmtNum(dcaChiThisMonth(baseChi, mult))} chỉ</b> = mức thường {fmtNum(baseChi)} chỉ × {fmtNum(mult)}{" "}
        <button className="iconbtn small-btn" onClick={onEditAmount}>
          Đổi mức thường
        </button>
      </p>
      <p>
        {phase === a.phase
          ? phaseNote(phase, a.ddFromAth, a.pricePct2y)
          : `Đây là mức mua nếu bạn coi giá đang ở giai đoạn “${DCA_PHASE_LABEL[phase].toLowerCase()}”. Trang đang chọn “${DCA_PHASE_LABEL[a.phase].toLowerCase()}”.`}
      </p>

      {phase !== "bull" && (
        <>
          <div className="accum-bar-wrap" aria-hidden>
            <div className="bottom-gauge-bar">
              <div className={`bottom-gauge-fill ${tone}`} style={{ width: `${barPct}%` }} />
            </div>
            {(byDepth ? [50, 80] : [75]).map((left) => (
              <span key={left} className="accum-brake-tick" style={{ left: `${left}%` }} />
            ))}
          </div>
          <div className="gauge-scale">
            <span>{byDepth ? "bằng đỉnh" : "rẻ nhất 2 năm"}</span>
            <span>{byDepth ? "thấp hơn đỉnh 50%" : "đắt nhất 2 năm"}</span>
          </div>
        </>
      )}

      {/* chỉ khi đang ở vùng giảm theo gợi ý; đã lọc nhiễu: chỉ nhịp giảm + ngưỡng −0.5% */}
      {a.isBear && health.status === "degraded" && (
        <div className="banner warn">
          ⚠ Khoảng 2 năm gần đây, cách tính này kém hơn mua đều qua {health.recentBearCycles} kỳ mua lúc giá giảm (giá vốn{" "}
          {health.recentImprPct}%, tài sản {health.recentAssetImprPct}%). Bạn có thể bỏ qua nó và mua đúng mức thường.
        </div>
      )}
      {phase === "recovery" && (
        <div className="banner warn">
          ⚠ Mua nhiều khi giá hồi là cược giá còn lên tiếp. Nếu giá hồi giả rồi rơi tiếp, bạn sẽ lỗ. Mới có 11 kỳ mua để
          kiểm chứng.
        </div>
      )}

      <details className="answer-more">
        <summary>Tính theo giai đoạn khác</summary>
        <div className="phase-picker">
          {PHASES.map((p) => (
            <button
              key={p}
              className={`iconbtn small-btn${p === phase ? " active" : ""}`}
              aria-pressed={p === phase}
              onClick={() => setOverride(p === a.phase ? null : p)}
            >
              {DCA_PHASE_LABEL[p]}
              {p === a.phase ? " (trang chọn)" : ""}
            </button>
          ))}
        </div>
        <p className="muted small">Chỉ đổi phần này, không đổi số chỉ ở đầu trang.</p>
      </details>
      <details className="answer-more">
        <summary>Cách tính</summary>
        <ul className="plain-list">
          <li>Đang tăng (giá thấp hơn đỉnh dưới 15%): mua đều.</li>
          <li>Sụp nhanh: giá rơi càng sâu so với đỉnh thì mua càng nhiều. Hai vạch là mốc 25% và 40%.</li>
          <li>Giảm chậm: giá càng rẻ so với 2 năm qua thì mua càng nhiều. Vạch là mốc bắt đầu mua rất ít.</li>
          <li>Đang hồi: mua gấp rưỡi.</li>
        </ul>
        <p>
          Mức mua đi theo những gì giá đã làm, không dự đoán giá sắp tới.{" "}
          {/* scripts/monthday-study.ts: không ngày nào hơn phiên đầu tháng, giữa tháng tệ hơn */}
          Mua vào một ngày cố định đầu tháng, không cần canh ngày.
        </p>
        <p className="muted small">
          Đo trên đợt giảm 2013–2019 so với mua đều: lúc sụp nhanh giá vốn tốt hơn 3,94%; lúc giảm chậm giá vốn tốt hơn
          1,85% và tài sản nhiều hơn 1,35%.
        </p>
      </details>
    </section>
  );
}
