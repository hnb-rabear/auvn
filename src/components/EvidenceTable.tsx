import type { PresetSignal } from "@/lib/consensus";
import type { Evidence } from "@/lib/evidence";
import type { PresetHealthFile } from "@/lib/types";
import { HORIZON_LABEL as HORIZON } from "@/lib/settings";
import { VN_ROUND_TRIP } from "@/lib/vn-gold";

const num = (v: number | null, d = 1) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: d });
/** "2025-02" → "02/2025" */
const month = (ym: string) => ym.split("-").reverse().join("/");
const signed = (v: number) => (v > 0 ? "+" : "") + num(v);

/**
 * Điểm hôm nay và lịch sử của từng preset, mỗi preset một hàng. Mỗi % đi kèm "nền" (mua vào
 * ngày bất kỳ) và số đợt độc lập, vì đứng một mình nó trông chắc chắn hơn thật nhiều.
 * Hai câu cảnh báo dưới bảng luôn hiện; chi tiết và khoảng tin cậy nằm trong phần gập.
 */
export default function EvidenceTable({
  signals,
  evidence,
  health,
}: {
  signals: PresetSignal[];
  evidence: Evidence;
  health: PresetHealthFile;
}) {
  const rows = signals.map((s) => ({
    ...s,
    ev: evidence.presets[s.preset.id],
    health: health.items.find((i) => i.presetId === s.preset.id),
  }));
  return (
    <div className="evidence">
      <div className="ev-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Kỳ hạn</th>
              <th scope="col">Điểm / cần</th>
              <th scope="col">Đúng 2009–18</th>
              <th scope="col">Đúng 2019–nay</th>
              <th scope="col">Số đợt</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ preset, composite, isBuy, ev, health: h }) => (
              <tr key={preset.id}>
                <th scope="row">
                  {HORIZON[preset.horizonDays]}
                  {isBuy && <span className="buy">báo mua</span>}
                </th>
                <td>
                  <b className={isBuy ? "buy" : undefined}>{signed(composite)}</b>
                  <span>/ +{preset.buyThreshold}</span>
                </td>
                <td>
                  {num(ev.trainFav)}%<span>nền {num(ev.trainBaseline)}%</span>
                </td>
                <td>
                  {num(ev.testFav)}%<span>nền {num(ev.testBaseline)}%</span>
                </td>
                <td>
                  {h?.trainClusters ?? "—"}
                  <span>+ {h?.testClusters ?? "—"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        <b>Đọc % như mô tả quá khứ, không phải tỉ lệ đúng sắp tới.</b> Khi thử chọn công thức chỉ bằng
        dữ liệu cũ, kỳ 1 tháng còn hơn nền 11 điểm %, kỳ 3 và 6 tháng thua nền 7–8 điểm % và thua
        cả công thức chọn ngẫu nhiên.
      </p>
      <p>
        Đo trên giá vàng thế giới, chưa trừ chênh mua–bán của SJC (thường {num(VN_ROUND_TRIP.spreadMedianPct, 2)}%).
      </p>
      <details className="answer-more">
        <summary>Cách đọc bảng</summary>
        <ul>
          <li>Đúng: trong các ngày báo mua, bao nhiêu % có giá cao hơn khi hết kỳ hạn. Nền: cùng tỉ lệ khi mua vào ngày bất kỳ.</li>
          <li>Số đợt: các ngày báo mua liền nhau chỉ tính một đợt. Đây mới là cỡ mẫu thật, trước và sau 2019.</li>
          {rows.map(({ preset, ev, health: h }) => (
            <li key={preset.id}>
              Kỳ {HORIZON[preset.horizonDays]}: từ 2019 lãi giữa (trung vị) {ev.medianTestReturnPct === null ? "—" : signed(ev.medianTestReturnPct)}%
              {h?.testFavCi95
                ? `, khoảng tin cậy 95% của tỉ lệ đúng là ${num(h.testFavCi95[0])}–${num(h.testFavCi95[1])}%`
                : ""}
              .
            </li>
          ))}
          {rows.length > 1 && (
            <li>Nhiều kỳ hạn cùng báo mua không làm tín hiệu chính xác hơn: cả ba dùng chung dữ liệu USD và lợi suất nên thường sáng cùng lúc.</li>
          )}
          <li>
            Mua SJC rồi bán lại sau 30 ngày ({VN_ROUND_TRIP.days} ngày đo, {month(VN_ROUND_TRIP.measuredFrom)} đến{" "}
            {month(VN_ROUND_TRIP.measuredThrough)}): lãi giữa {num(VN_ROUND_TRIP.net30MedianPct, 2)}% sau chênh mua–bán,{" "}
            {num(VN_ROUND_TRIP.net30PositivePct)}% số lần có lãi. Giai đoạn này ngắn và giá chủ yếu đi lên.
          </li>
        </ul>
      </details>
    </div>
  );
}
