import { describe, expect, it } from "vitest";
import { nextVisits, shouldStore, sinceLastVisit, visitDate, type Snapshot } from "./last-visit";

const s = (date: string, o: Partial<Snapshot> = {}): Snapshot => ({
  date,
  mode: "all",
  sjcSell: 135_500_000,
  verdict: "QUAN SÁT",
  mult: 1,
  ...o,
});
const visit = (raw: string | null, now: Snapshot) => {
  const v = nextVisits(raw, now);
  return { raw: JSON.stringify(v), text: sinceLastVisit(v) };
};

describe("so với lần xem trước", () => {
  it("lần đầu, và dữ liệu lưu hỏng, thì không nói gì", () => {
    for (const raw of [null, "", "{", "[]", "null", '{"cur":{"date":"x"}}', '{"cur":{"date":"2026-12-01"}}'])
      expect(visit(raw, s("2026-12-24")).text).toBeNull();
  });

  it("mở lại trong cùng ngày vẫn so với ngày trước, không mất tin", () => {
    let v = visit(null, s("2026-12-17", { sjcSell: 136_700_000 }));
    v = visit(v.raw, s("2026-12-24"));
    const first = v.text;
    expect(first).toBe("So với số liệu ngày 17/12 bạn đã xem: SJC giảm 1,2 triệu một lượng, lời khuyên vẫn như cũ.");
    v = visit(v.raw, s("2026-12-24"));
    expect(v.text).toBe(first);
  });

  it("nói rõ lời khuyên đổi từ gì sang gì", () => {
    const a = visit(null, s("2026-12-17"));
    expect(visit(a.raw, s("2026-12-24", { verdict: "GOM", mult: 1.5 })).text).toBe(
      "So với số liệu ngày 17/12 bạn đã xem: giá SJC không đổi, mới có tín hiệu mua, mua đều đổi từ 1 sang 1,5 lần mức thường."
    );
  });

  it("đổi kỳ hạn thì chỉ so giá", () => {
    const a = visit(null, s("2026-12-17"));
    expect(visit(a.raw, s("2026-12-24", { mode: "3m", verdict: "GOM" })).text).toBe(
      "So với số liệu ngày 17/12 bạn đã xem: giá SJC không đổi."
    );
  });

  it("trang bản cũ (mất mạng) không so ngược với số mới hơn", () => {
    const a = visit(null, s("2026-12-24"));
    expect(visit(a.raw, s("2026-12-20")).text).toBeNull();
    expect(shouldStore(a.raw, s("2026-12-20"))).toBe(false); // và không ghi đè 24/12
    expect(shouldStore(a.raw, s("2026-12-24"))).toBe(true);
    expect(shouldStore("{", s("2026-12-20"))).toBe(true);
  });

  it("chênh dưới nửa bước hiển thị thì là không đổi, không in \"tăng 0 triệu\"", () => {
    const a = visit(null, s("2026-12-17", { sjcSell: 135_497_000 }));
    expect(visit(a.raw, s("2026-12-24")).text).toMatch(/giá SJC không đổi/);
  });

  it("thị trường thế giới nghỉ lễ: ngày VN mới vẫn là lần xem mới", () => {
    const day = (runDate: string) => visitDate({ runDate, dataDate: "2026-12-24" });
    const a = visit(null, s(day("2026-12-24"), { sjcSell: 134_500_000 }));
    expect(visit(a.raw, s(day("2026-12-25"))).text).toBe(
      "So với số liệu ngày 24/12 bạn đã xem: SJC tăng 1 triệu một lượng, lời khuyên vẫn như cũ."
    );
    expect(visitDate({ dataDate: "2026-12-24" })).toBe("2026-12-24"); // file dữ liệu cũ chưa có runDate
  });
});
