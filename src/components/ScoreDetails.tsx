import type { AsOfDay } from "@/lib/as-of";
import {
  CRITERION_LABELS,
  type Analysis,
  type Backtest,
  type CriterionKey,
  type Zone,
} from "@/lib/types";
import { HORIZON_LABEL } from "@/lib/settings";

const num = (v: number | null, d = 1) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: d });
const signed = (v: number, d = 1) => (v > 0 ? "+" : "") + num(v, d);
const fmtDate = (iso: string) => iso.split("-").reverse().join("/");

/** Khoảng điểm thay cho tên "vùng mua/bán": điểm thấp chưa từng được kiểm chứng thành lệnh bán. */
const ZONE_RANGE: [Zone, string][] = [
  ["strong-buy", "Từ +70"],
  ["buy", "+40 đến +70"],
  ["neutral", "−40 đến +40"],
  ["sell", "−70 đến −40"],
  ["strong-sell", "Dưới −70"],
];
const HORIZONS = [21, 63, 126] as const;

/** Điểm âm không phải lỗi hay thua lỗ nên không tô đỏ. */
function Chip({ score }: { score: number }) {
  return <span className={`chip ${score > 0 ? "buy" : "neutral"}`}>{signed(score)}</span>;
}

/** Phần sâu nhất: điểm từng tiêu chí và điểm tổng hợp từng đi về đâu. */
export default function ScoreDetails({
  analysis,
  backtest,
  weights,
  asOf,
}: {
  analysis: Analysis;
  backtest: Backtest;
  weights: Record<CriterionKey, number>;
  asOf: AsOfDay | null;
}) {
  return (
    <>
      {asOf ? (
        <>
          <dl className="score-list">
            {(Object.keys(asOf.point.scores) as CriterionKey[])
              .filter((k) => CRITERION_LABELS[k] !== undefined)
              .map((k) => (
                <div key={k}>
                  <dt>{CRITERION_LABELS[k]}</dt>
                  <dd>{signed(asOf.point.scores[k]!, 2)}</dd>
                </div>
              ))}
          </dl>
          <p className="muted small">Mỗi tiêu chí từ −2 đến +2. Lời giải thích chỉ có cho hôm nay.</p>
        </>
      ) : (
        analysis.criteria.map((c) => (
          <section key={c.key} className="card">
            <div className="card-head">
              <h2>{CRITERION_LABELS[c.key]}</h2>
              <div className="card-score">
                <Chip score={Math.round(c.score * 10) / 10} />
                <span className="muted">trọng số {Math.round(weights[c.key] * 100)}%</span>
              </div>
            </div>
            {c.provisional && (
              <div className="banner info small">
                Mới có {analysis.vnHistoryDays} ngày dữ liệu chênh lệch, cần 90 ngày để so với lịch sử thật. Tạm so với
                ngưỡng cố định.
              </div>
            )}
            <ul className="signals">
              {c.signals.map((s) => (
                <li key={s.id} className={s.available ? "" : "muted"}>
                  <Chip score={s.score} />
                  <div>
                    <div className="sig-label">{s.label}</div>
                    <div className="sig-expl">{s.explanation}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <section className="card">
        <h2>Điểm tổng hợp từng đi về đâu</h2>
        <table className="bt-table">
          <thead>
            <tr>
              <th scope="col">Điểm</th>
              {HORIZONS.map((h) => (
                <th key={h} scope="col">
                  Sau {HORIZON_LABEL[h]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ZONE_RANGE.map(([zone, label]) => {
              const cells = HORIZONS.map((h) => backtest.buckets.find((b) => b.zone === zone && b.horizonDays === h));
              const n = Math.max(...cells.map((c) => c?.count ?? 0));
              if (n === 0) return null;
              return (
                <tr key={zone}>
                  <th scope="row">
                    {label}
                    <span>
                      {num(n, 0)} ngày đo{n < 10 && ", quá ít để tin"}
                    </span>
                  </th>
                  {cells.map((c, i) => (
                    <td key={HORIZONS[i]}>{c?.medianReturnPct == null ? "—" : `${signed(c.medianReturnPct)}%`}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted small">
          Mức tăng giảm ở giữa (một nửa số ngày cao hơn, một nửa thấp hơn) của giá thế giới, {fmtDate(backtest.fromDate)}{" "}
          đến {fmtDate(backtest.toDate)}. Tính theo trọng số mặc định, không tính chênh lệch SJC vì chưa đủ lịch sử. Bảng
          này không quyết định báo mua.
        </p>
      </section>
    </>
  );
}
