"use client";
import type { RingBrand, RingQuote } from "@/lib/ring-gold";
import { ringBrand } from "@/lib/ring-gold";
import { vnStamp } from "@/lib/freshness";

/** Giá VND/lượng → số triệu, vd "131,5" */
const tr = (v: number | null | undefined) =>
  v == null ? "—" : (v / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/** Bảng giá gọn: SJC, nhẫn, thế giới. `asOfDate` khác null = đang xem một ngày quá khứ. */
export default function PriceBlock({
  asOfDate,
  sjcBuy,
  sjcSell,
  spread,
  brand,
  onBrandChange,
  quote,
  ringStaleDate,
  worldLabel,
  worldValue,
  premiumVnd,
}: {
  asOfDate: string | null;
  sjcBuy: number | null;
  sjcSell: number | null;
  spread: { pct: number; wide: boolean; medianPct: number } | null;
  brand: RingBrand;
  onBrandChange: (b: RingBrand) => void;
  quote: RingQuote | null;
  /** ngày của giá nhẫn khi nó không phải giá hôm nay */
  ringStaleDate: string | null;
  worldLabel: string;
  worldValue: string;
  premiumVnd: number | null;
}) {
  const pair = (buy: number | null | undefined, sell: number | null | undefined) =>
    asOfDate ? tr(sell) : buy == null && sell == null ? "—" : `${tr(buy)} / ${tr(sell)}`;
  const pct = (v: number) => v.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  return (
    <section className={`price-block${asOfDate ? " asof" : ""}`} aria-label="Giá vàng">
      <p className="price-cap">
        {asOfDate ? `Giá bán ngày ${asOfDate}` : "Giá mua / bán"}, triệu đồng một lượng
      </p>
      <dl>
        <div>
          <dt>SJC</dt>
          <dd>{pair(sjcBuy, sjcSell)}</dd>
        </div>
        <div>
          <dt>
            <label htmlFor="ring-brand">Nhẫn trơn</label>
            <select
              id="ring-brand"
              value={brand}
              onChange={(e) => onBrandChange(ringBrand(e.target.value))}
            >
              <option value="btmc">BTMC</option>
              <option value="btmh">BTMH</option>
            </select>
          </dt>
          <dd>{quote ? pair(quote.buy, quote.sell) : "chưa có"}</dd>
        </div>
        <div>
          <dt>{worldLabel}</dt>
          <dd>{worldValue}</dd>
        </div>
      </dl>
      {ringStaleDate && (
        <p className="price-warn">Giá nhẫn của ngày {ringStaleDate}, chưa có giá mới.</p>
      )}
      {spread?.wide && (
        <p className="price-warn">
          SJC chênh mua–bán {pct(spread.pct)}%, rộng hơn thường lệ ({pct(spread.medianPct)}%): mua
          rồi bán lại lúc này lỗ nhiều hơn.
        </p>
      )}
      {(quote || premiumVnd !== null) && (
        <details className="price-more">
          <summary>Nguồn giá</summary>
          {quote && (
            <p>
              Nhẫn: {quote.product},{" "}
              {quote.publishedAt
                ? `cập nhật ${vnStamp(quote.publishedAt)}`
                : `lấy lúc ${vnStamp(quote.fetchedAt)} (nguồn không ghi giờ)`}
              .{" "}
              <a href={quote.source} target="_blank" rel="noopener noreferrer">
                Xem nguồn
              </a>
            </p>
          )}
          {premiumVnd !== null && (
            <p>
              Thế giới quy đổi theo giá đóng cửa phiên trước và tỷ giá Vietcombank; SJC đang{" "}
              {premiumVnd < 0 ? "rẻ" : "đắt"} hơn {tr(Math.abs(premiumVnd))} triệu mỗi lượng.
            </p>
          )}
          {spread && !spread.wide && (
            <p>
              SJC chênh mua–bán {pct(spread.pct)}%, mức thường gặp là {pct(spread.medianPct)}%.
            </p>
          )}
        </details>
      )}
    </section>
  );
}
