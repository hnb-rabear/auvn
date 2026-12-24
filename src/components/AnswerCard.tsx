"use client";
import type { ReactNode } from "react";
import type { Guidance } from "@/lib/guidance";

export const LEVEL_TAG: Record<Guidance["level"], string> = {
  strong: "GOM",
  buy: "GOM",
  dca: "GOM RẢI",
  wait: "QUAN SÁT",
  // không còn bắn (hạ cấp 2026-09-15) — giữ nhãn để union type đủ nhánh
  "premium-wait": "QUAN SÁT",
  headwind: "QUAN SÁT",
};

export interface AnswerRow {
  label: string;
  value: string;
}

/**
 * Câu trả lời của cả trang, nằm trên cùng: có nên canh mua thêm không, tháng này mua đều bao
 * nhiêu, và ba lý do. Mỗi điều nói một lần — phần giải thích dài nằm trong "Nên làm gì".
 */
export default function AnswerCard({
  guidance,
  verdictNote,
  monthLabel,
  monthAmount,
  monthNote,
  monthTone,
  rows,
  stale,
  children,
  seller,
  sinceLast,
  onOpenSignals,
  onEditAmount,
}: {
  guidance: Guidance;
  /** thêm sau câu trạng thái, vd "đã kiểm chứng ở kỳ 3 tháng" */
  verdictNote?: string;
  monthLabel: string;
  monthAmount: string;
  monthNote: string;
  monthTone: "buy" | "neutral";
  rows: AnswerRow[];
  /** dữ liệu cũ: kết luận mờ đi, không đứng ngang hàng kết luận trên số mới */
  stale: boolean;
  children?: ReactNode;
  /** lời khuyên cho người phải bán, mục riêng để không phải đọc qua phần của người mua */
  seller?: ReactNode;
  /** một câu: có gì đổi từ lần xem trước */
  sinceLast?: string | null;
  onOpenSignals: () => void;
  /** mở ô "mỗi tháng thường mua" */
  onEditAmount: () => void;
}) {
  return (
    <section className={`answer${stale ? " stale" : ""}`} aria-label="Kết luận">
      <div className="answer-pair">
        <button className={`answer-cell ${guidance.tone}`} onClick={onOpenSignals}>
          <span className="answer-q">Canh đợt mua</span>
          <b className="answer-main">{LEVEL_TAG[guidance.level]}</b>
          <span className="answer-sub">
            {guidance.when}
            {verdictNote ? `, ${verdictNote}` : ""}
          </span>
        </button>
        <button className={`answer-cell ${monthTone}`} onClick={onEditAmount}>
          <span className="answer-q">{monthLabel}</span>
          <b className="answer-main">{monthAmount}</b>
          <span className="answer-sub">{monthNote}</span>
          <span className="answer-edit">Đổi mức thường</span>
        </button>
      </div>
      <dl className="answer-rows">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
      {sinceLast && <p className="answer-since">{sinceLast}</p>}
      <details className="answer-more">
        <summary>Nên làm gì</summary>
        <p>{guidance.how}</p>
        {children}
      </details>
      {seller && (
        <details className="answer-more answer-sell">
          <summary>Nếu bạn cần bán</summary>
          {seller}
        </details>
      )}
    </section>
  );
}
