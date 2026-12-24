"use client";
import type { ReactNode } from "react";
import type { Guidance } from "@/lib/guidance";
import { LEVEL_TAG } from "./ActionGuidance";

export interface AnswerRow {
  label: string;
  value: string;
  tone?: "buy" | "sell";
}

/**
 * Câu trả lời của cả trang, nằm trên cùng: có nên canh mua thêm không, tháng này mua đều bao
 * nhiêu, và ba lý do. Mỗi điều nói một lần — phần giải thích dài nằm trong "Nên làm gì".
 */
export default function AnswerCard({
  asOfDate,
  onBackToToday,
  guidance,
  verdictNote,
  monthLabel,
  monthAmount,
  monthNote,
  monthTone,
  rows,
  stale,
  children,
  onOpenSignals,
  onOpenMonthly,
}: {
  /** khác null = kết luận của một ngày quá khứ: phải nói rõ ngay trên thẻ */
  asOfDate: string | null;
  onBackToToday: () => void;
  guidance: Guidance;
  /** thêm sau câu trạng thái, vd "đã kiểm chứng ở kỳ 3 tháng" */
  verdictNote?: string;
  monthLabel: string;
  monthAmount: string;
  monthNote: string;
  monthTone: "buy" | "neutral" | "sell";
  rows: AnswerRow[];
  /** dữ liệu cũ: kết luận mờ đi, không đứng ngang hàng kết luận trên số mới */
  stale: boolean;
  children?: ReactNode;
  onOpenSignals: () => void;
  onOpenMonthly: () => void;
}) {
  return (
    <section className={`answer${stale ? " stale" : ""}`} aria-label="Kết luận">
      {asOfDate && (
        <p className="answer-asof">
          <span>
            Đang xem ngày <b>{asOfDate}</b>
          </span>
          <button className="iconbtn small-btn" onClick={onBackToToday}>
            Về hôm nay
          </button>
        </p>
      )}
      <div className="answer-pair">
        <button className={`answer-cell ${guidance.tone}`} onClick={onOpenSignals}>
          <span className="answer-q">Canh đợt mua</span>
          <b className="answer-main">{LEVEL_TAG[guidance.level]}</b>
          <span className="answer-sub">
            {guidance.when}
            {verdictNote ? `, ${verdictNote}` : ""}
          </span>
        </button>
        <button className={`answer-cell ${monthTone}`} onClick={onOpenMonthly}>
          <span className="answer-q">{monthLabel}</span>
          <b className="answer-main">{monthAmount}</b>
          <span className="answer-sub">{monthNote}</span>
        </button>
      </div>
      <dl className="answer-rows">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd className={r.tone}>{r.value}</dd>
          </div>
        ))}
      </dl>
      <details className="answer-more">
        <summary>Nên làm gì</summary>
        <p>{guidance.how}</p>
        {children}
        <p className="muted">Hỗ trợ quyết định, không phải khuyến nghị đầu tư.</p>
      </details>
    </section>
  );
}
