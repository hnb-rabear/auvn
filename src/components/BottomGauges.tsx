import { BOTTOM_TIER_LABEL, TIER_CLASS, tierEvidenceText, type BottomTier, type TierEraStat } from "@/lib/bottom-tier";

export interface BottomRow {
  /** "6 tháng" / "1 tháng" */
  horizon: string;
  /** null = chưa đủ dữ liệu kiểm chứng */
  tier: BottomTier | null;
  evidence?: { train: TierEraStat; test: TierEraStat };
}

/**
 * Hiển thị BẬC, không %: `prob` bị hiệu chuẩn ngược ở vùng cao (máy nói 60–80% thì đúng 26%),
 * nhưng THỨ HẠNG giữ vững cả hai giai đoạn. Xem src/lib/bottom-tier.ts. Hôm nay và ngày đã qua
 * dùng chung thẻ này; ngày đã qua không có bằng chứng và lý do đi kèm.
 */
export default function BottomGauges({
  rows,
  demoted,
  drivers = [],
}: {
  rows: BottomRow[];
  /** giá vừa rơi mạnh nên bậc cao đã bị hạ một bậc */
  demoted: boolean;
  drivers?: string[];
}) {
  return (
    <section className="card">
      <h2>Giá có đang gần đáy không</h2>
      <dl className="tiers">
        {rows.map((r) => (
          <div key={r.horizon}>
            <dt>Khả năng gần đáy, nhìn {r.horizon} tới</dt>
            <dd>
              {r.tier === null ? (
                <span className="muted">Chưa đủ dữ liệu kiểm chứng</span>
              ) : (
                <>
                  <b className={TIER_CLASS[r.tier]}>{BOTTOM_TIER_LABEL[r.tier]}</b>
                  {r.evidence && <p className="muted small">{tierEvidenceText(r.evidence)}</p>}
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {demoted && (
        <p>
          Dấu hiệu gần đáy đang ở nhóm cao nhất, nhưng giá vừa rơi mạnh. Những lúc như vậy nhóm này chỉ đúng ngang mức
          thường, nên trang đã hạ một bậc.
        </p>
      )}
      {drivers.length > 0 && (
        <ul className="plain-list">
          {drivers.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <details className="answer-more">
        <summary>Cách đọc</summary>
        <p>
          “Gần đáy” nghĩa là trong 6 tháng tới giá không rẻ hơn hôm nay quá 3%, hoặc trong 1 tháng tới không rẻ hơn quá
          2%. Tính trên giá vàng thế giới, không phải giá SJC.
        </p>
        <p>
          Đây là bối cảnh, không phải tín hiệu mua và không khẳng định giá đã chạm đáy. Trang chỉ nói cao hay thấp hơn
          bình thường chứ không nói bao nhiêu %, vì khi kiểm tra lại, con số % sai nhiều nhất đúng lúc nó cao nhất.
        </p>
        <p>
          Trang tính là vừa rơi mạnh khi giá thấp hơn đỉnh 42 phiên gần nhất từ 8%, hoặc đã thấp hơn đỉnh lịch sử từ
          15% và còn rơi nhanh.
        </p>
      </details>
    </section>
  );
}
