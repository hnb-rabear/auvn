"use client";
import { useMemo } from "react";
import type { BearAsOfBand, Timeline } from "@/lib/types";
import {
  ddAsOfPct, actualWorstDipPct, pUpTenths, coverageStats,
  ewmaSigma, stormRatio, stormAt, stormEvidenceRows, stormEvidenceAt, STORM_RATIO, type BdoHealth,
} from "@/lib/bear-downside-view";

const HSHORT: Record<string, string> = { "21": "1 tháng", "63": "3 tháng", "126": "6 tháng" };
const HS = ["21", "63", "126"] as const;
const fmt1 = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const signed = (n: number) => `${n >= 0 ? "+" : ""}${fmt1(n)}%`;
const usd = (n: number) => `$${Math.round(n).toLocaleString("vi-VN")}`;
/** Làm tròn ~$100 → "~$4,3k" (chống ảo giác giả-chính-xác). */
const usdK = (n: number) => `~$${(Math.round(n / 100) / 10).toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}k`;
/** làm tròn về 0 thì không dấu, không màu */
const signedInt = (n: number) => `${Math.round(n) > 0 ? "+" : ""}${Math.round(n) || 0}%`;
const dir = (n: number) => (Math.round(n) > 0 ? "up" : Math.round(n) < 0 ? "down" : "muted");
const fmtDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

/**
 * Một hàng kỳ hạn — đáy điển hình (đỏ, rủi ro) · kết cục điển hình (xanh/đỏ) ·
 * THỰC TẾ (đáy + kết cục thực tế khi xem ngày quá khứ đã đáo hạn) · khả năng (bậc 1/10).
 */
function Row({ H, band, price, actualDip, actualTerm, showActual }: {
  H: (typeof HS)[number];
  band: BearAsOfBand | null;
  price: number;
  actualDip: number | null;
  actualTerm: number | null;
  showActual: boolean;
}) {
  const label = HSHORT[H];
  if (!band) {
    return (
      <tr>
        <th scope="row">{label}</th>
        <td className="muted" colSpan={showActual ? 4 : 3}>chưa đủ dữ liệu</td>
      </tr>
    );
  }
  const px = (pct: number) => price * (1 + pct / 100);
  const t = pUpTenths(band.pUp); // bậc 1/10 — chi tiết hơn là giả-chính-xác (ít cửa sổ độc lập)
  const matured = actualDip != null && actualTerm != null;
  return (
    <tr>
      <th scope="row">{label}</th>
      <td data-label="Đáy điển hình">
        <div>
          {usdK(px(band.median))} <span className={`small ${dir(band.median)}`}>({signedInt(band.median)})</span>
        </div>
      </td>
      <td data-label="Kết cục điển hình">
        <div>
          {usdK(px(band.endP25))} đến {usdK(px(band.endP75))}
          <div className="small muted">{signedInt(band.endP25)} đến {signedInt(band.endP75)}</div>
        </div>
      </td>
      {showActual && (
        <td data-label="Thực tế">
          <div>
            {matured ? (
              <>
                <div>đáy {usdK(px(actualDip!))} <span className={`small ${dir(actualDip!)}`}>({signedInt(actualDip!)})</span></div>
                <div>kết {usdK(px(actualTerm!))} <span className={`small ${dir(actualTerm!)}`}>({signedInt(actualTerm!)})</span></div>
              </>
            ) : (
              <span className="muted">chưa đáo hạn</span>
            )}
          </div>
        </td>
      )}
      <td data-label="Khả năng">
        <div>
          <span className="up">≈{t}/10 tăng</span>, <span className="down">{10 - t}/10 giảm</span>
        </div>
      </td>
    </tr>
  );
}

export default function BearDownsideCard({
  timeline,
  asOfIdx,
  health,
}: {
  timeline: Timeline;
  /** ngày đang chọn trên biểu đồ của trang; null = mới nhất */
  asOfIdx: number | null;
  health?: BdoHealth | null;
}) {
  const points = timeline.points;
  const X = asOfIdx ?? points.length - 1;
  const p = points[X];
  const isLatest = asOfIdx === null;
  const prices = useMemo(() => points.map((q) => q.price), [points]);
  const sigma = useMemo(() => ewmaSigma(prices), [prices]);
  const stormRows = useMemo(() => stormEvidenceRows(points, sigma), [points, sigma]);
  const ddPct = ddAsOfPct(prices, X);
  // calibration đo được của dải trên toàn lịch sử đã đáo hạn (walk-forward)
  const coverage = useMemo(
    () => HS.map((H) => ({ H, c: coverageStats(points, H) })).filter((x) => x.c !== null),
    [points]
  );
  const tail = HS.filter((H) => p.bearAsOf?.[H])
    .map((H) => `${HSHORT[H]} ${signed(p.bearAsOf![H]!.p10)}`).join(", ");
  const storm = stormAt(sigma, X);
  const ratio = stormRatio(sigma, X);
  const ev3 = stormEvidenceAt(stormRows, X)["63"]; // as-of X: chỉ outcome đã đáo hạn tới X
  // chỉ hiện khi bằng chứng 3T có ≥6 đợt độc lập (cùng ngưỡng monitor)
  const stormEvOk = ev3 != null && ev3.onClusters >= 6;
  const stormShown = storm && stormEvOk;
  const drifting = isLatest ? (health?.items ?? []).filter((h) => h.status === "degraded") : [];

  const rows = HS.map((H) => ({ H, dip: actualWorstDipPct(prices, X, Number(H)), term: p.returns[H] }));
  // hôm nay chưa kỳ nào tới hạn: cột "Thực tế" chỉ hiện khi có gì để đối chiếu
  const anyMatured = rows.some((r) => r.dip != null && r.term != null);

  return (
    <section className="card">
      <p className="muted small">
        Tính từ giá thế giới {fmtDate(p.date)}: {usd(p.price)}, thấp hơn đỉnh {fmt1(ddPct)}%.
      </p>
      {stormShown && (
        <div className="banner warn small">
          ⚠ Giá đang dao động mạnh, khoảng {fmt1(ratio!)} lần mức thường của 2 năm trước. Những lần như vậy, trong 3 tháng
          giá rơi sâu hơn cả mức hiếm gặp <b>{ev3!.onDip10}%</b> số lần (bình thường {ev3!.offDip10}%), nên đáy có thể sâu
          hơn bảng.
        </div>
      )}
      {drifting.length > 0 && (
        <div className="banner warn small">
          ⚠ Hai năm gần đây bảng này khớp kém với thực tế:{" "}
          {drifting
            .map((h) => `kỳ ${HSHORT[h.H]}, giá cuối kỳ nằm trong khoảng điển hình ${h.endIn50}% số lần (đúng ra khoảng 50%), rơi quá mức hiếm gặp ${h.dipBeyond10}% (đúng ra khoảng 10%)`)
            .join("; ")}
          .
        </div>
      )}
              <table className="bdo-table">
          <thead>
            <tr>
              <th scope="col">Sau</th>
              <th scope="col">Đáy điển hình</th>
              <th scope="col">Kết cục điển hình</th>
              {anyMatured && <th scope="col">Thực tế</th>}
              <th scope="col">Khả năng</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ H, dip, term }) => (
              <Row
                key={H}
                H={H}
                band={p.bearAsOf?.[H] ?? null}
                price={p.price}
                actualDip={dip}
                actualTerm={term}
                showActual={anyMatured}
              />
            ))}
          </tbody>
        </table>
      <p className="muted small">
        Đây là những gì từng xảy ra, <b>không phải dự đoán</b>, và nghiêng về 2 năm gần đây khi giá chủ yếu đi lên. Khoảng
        càng rộng thì càng khó nói trước.
      </p>
      <details className="answer-more">
        <summary>Cách đọc bảng</summary>
        <ul className="plain-list">
          <li>Đáy điển hình: giữa kỳ, giá thường rơi tới đâu. Đây là mức lỗ tạm thời bạn phải chịu được.</li>
          <li>Kết cục điển hình: khoảng giá cuối kỳ của một nửa số lần, không phải một mức giá.</li>
          <li>Thực tế: chỉ có khi xem một ngày cũ đã đủ thời gian, là đáy và giá cuối kỳ đã xảy ra.</li>
          <li>Khả năng: bao nhiêu lần trong 10 lần giá cuối kỳ cao hơn hoặc thấp hơn lúc đầu.</li>
        </ul>
        {tail && <p>Khoảng 1 trong 10 lần, giữa kỳ giá rơi ít nhất tới: {tail}.</p>}
        {coverage.length > 0 && (
          <p>
            Đối chiếu với toàn bộ lịch sử: giá cuối kỳ nằm trong khoảng điển hình{" "}
            {coverage.map(({ H, c }) => `${c!.endIn50}% (${HSHORT[H]})`).join(", ")}, đúng ra khoảng 50%; giá rơi quá mức
            hiếm gặp {coverage.map(({ H, c }) => `${c!.dipBeyond10}% (${HSHORT[H]})`).join(", ")}, đúng ra khoảng 10%.
          </p>
        )}
        <p>
          Trang tự cảnh báo khi bảng khớp kém với thực tế 2 năm gần đây
          {stormEvOk ? ` và khi giá dao động từ ${fmt1(STORM_RATIO)} lần mức thường trở lên` : ""}.
        </p>
        <p className="muted">
          Mỗi ngày chỉ tính bằng dữ liệu có tới ngày đó, lấy nhiều hơn từ khoảng 2 năm gần nhất.
        </p>
      </details>
    </section>
  );
}
