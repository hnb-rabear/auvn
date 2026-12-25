/**
 * "Từ lần trước bạn xem": hai ngăn lưu trên máy người dùng. `cur` = số của ngày dữ liệu đang xem,
 * `prev` = bản cuối của một ngày dữ liệu TRƯỚC đó. So với `prev` nên mở lại sau năm phút không xóa mất tin.
 */
export const VISIT_KEY = "au-last-visit-v1";

export interface Snapshot {
  /** ngày của số liệu, lấy từ visitDate(), không phải giờ máy */
  date: string;
  /** chế độ chấm lúc đó: đổi kỳ hạn thì tín hiệu không so được với nhau */
  mode: string;
  sjcSell: number | null;
  /** "GOM" / "QUAN SÁT" */
  verdict: string;
  /** hệ số mua đều */
  mult: number;
}
export interface Visits {
  prev: Snapshot | null;
  cur: Snapshot;
}

/**
 * Ngày VN của lần thu thập. KHÔNG dùng dataDate: đó là phiên thế giới cuối, đứng yên cả cuối tuần
 * và ngày lễ trong khi giá trong nước vẫn đổi, nên câu so sánh biến mất.
 */
export const visitDate = (a: { runDate?: string; dataDate: string }) => a.runDate ?? a.dataDate;

const isSnapshot = (s: unknown): s is Snapshot => {
  const o = s as Snapshot | null;
  return (
    typeof o === "object" &&
    o !== null &&
    /^\d{4}-\d{2}-\d{2}$/.test(o.date) &&
    typeof o.mode === "string" &&
    typeof o.verdict === "string" &&
    Number.isFinite(o.mult) &&
    (o.sjcSell === null || Number.isFinite(o.sjcSell))
  );
};

/** Ghi nhận lần xem này. Dữ liệu lưu hỏng ⇒ coi như lần đầu. */
export function nextVisits(raw: string | null, now: Snapshot): Visits {
  let saved: Partial<Visits> | null = null;
  try {
    saved = JSON.parse(raw ?? "null");
  } catch {}
  const cur = isSnapshot(saved?.cur) ? saved.cur : null;
  const prev = isSnapshot(saved?.prev) ? saved.prev : null;
  const older = (s: Snapshot | null) => (s && s.date < now.date ? s : null);
  return { prev: older(cur) ?? older(prev), cur: now };
}

const day = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
const num = (v: number, d: number) => v.toLocaleString("vi-VN", { maximumFractionDigits: d });

/** Trang bản cũ (mất mạng, tab để quên) không được ghi đè số mới hơn đã lưu. */
export function shouldStore(raw: string | null, now: Snapshot): boolean {
  try {
    const cur = JSON.parse(raw ?? "null")?.cur;
    return !isSnapshot(cur) || cur.date <= now.date;
  } catch {
    return true;
  }
}

/** Câu một dòng; null = lần đầu, không có gì để so. */
export function sinceLastVisit({ prev, cur }: Visits): string | null {
  if (!prev) return null;
  const parts: string[] = [];
  if (prev.sjcSell !== null && cur.sjcSell !== null) {
    const d = Math.round((cur.sjcSell - prev.sjcSell) / 10_000) / 100;
    parts.push(d === 0 ? "giá SJC không đổi" : `SJC ${d > 0 ? "tăng" : "giảm"} ${num(Math.abs(d), 2)} triệu một lượng`);
  }
  if (prev.mode === cur.mode) {
    const sameVerdict = prev.verdict === cur.verdict;
    const sameMult = prev.mult === cur.mult;
    if (sameVerdict && sameMult) parts.push("lời khuyên vẫn như cũ");
    if (!sameVerdict) parts.push((cur.verdict === "GOM" ? "mới có tín hiệu mua" : "không còn tín hiệu mua") + (cur.mode.startsWith("custom") ? " (trọng số của bạn, chưa kiểm chứng)" : ""));
    if (!sameMult) parts.push(`mua đều đổi từ ${num(prev.mult, 2)} sang ${num(cur.mult, 2)} lần mức thường`);
  }
  return parts.length ? `So với số liệu ngày ${day(prev.date)} bạn đã xem: ${parts.join(", ")}.` : null;
}
