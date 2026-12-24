/** Tuổi tương đối tiếng Việt của một mốc ISO so với nowMs. null nếu thiếu/không hợp lệ. */
export function timeAgo(iso: string | null | undefined, nowMs: number): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const sec = Math.max(0, Math.floor((nowMs - t) / 1000));
  if (sec < 60) return "vừa xong";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} phút trước`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  const day = Math.floor(hr / 24);
  return `${day} ngày trước`;
}

/** Vàng thế giới (GC=F) đóng cửa cuối tuần: T6 từ ~22:00 UTC, cả T7, và CN trước ~22:00 UTC
 *  (giờ mở lại; 23:00 UTC vào mùa đông — lệch 1h chấp nhận được cho PWA). */
export function isGoldMarketClosed(nowMs: number): boolean {
  const d = new Date(nowMs);
  const dow = d.getUTCDay(); // 0=CN, 5=T6, 6=T7
  if (dow === 5 && d.getUTCHours() >= 22) return true; // T6 sau giờ đóng
  if (dow === 6) return true;
  if (dow === 0 && d.getUTCHours() < 22) return true;
  return false;
}

/** "13:31 24/12" giờ VN. Tự định dạng thay vì toLocaleString: chuỗi của Node và của trình duyệt
 *  có thể khác nhau, mà chỗ này được dựng sẵn lúc build. */
export function vnStamp(iso: string): string {
  const s = new Date(Date.parse(iso) + 7 * 3600_000).toISOString();
  return `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}`;
}
