import { describe, it, expect } from "vitest";
import { fabLabel, parseSettings, parseChi, dcaChiThisMonth } from "./settings";
import { PRESETS } from "./types";

describe("fabLabel", () => {
  it("nói kỳ hạn đang chọn, tự chỉnh, hoặc cả ba", () => {
    expect(PRESETS.map((p) => fabLabel(p, false))).toEqual(["Giữ 1 tháng", "Giữ 3 tháng", "Giữ 6 tháng"]);
    expect(fabLabel(null, true)).toBe("Tự chỉnh");
    expect(fabLabel(null, false)).toBe("Cả 3 kỳ hạn");
  });
});

describe("dcaBaseChi", () => {
  const withBase = (v: unknown) =>
    parseSettings(JSON.stringify({ weights: parseSettings(null).weights, dcaBaseChi: v })).dcaBaseChi;
  it("giữ số hợp lệ, thiếu/sai/ngoài khoảng ⇒ 1 chỉ", () => {
    expect(withBase(1.5)).toBe(1.5);
    expect(withBase(undefined)).toBe(1);
    expect(withBase("2")).toBe(1);
    expect(withBase(0)).toBe(1);
    expect(withBase(500)).toBe(1);
  });
  it("nhận chữ gõ kiểu Việt lẫn Anh, từ chối chữ sai", () => {
    expect(parseChi("1,5")).toBe(1.5);
    expect(parseChi(" 0.5 ")).toBe(0.5);
    for (const bad of ["", " ", "abc", "0", "101", "1,2,3", "-1", "Infinity", "1e1", "0x10", "1,234"])
      expect(parseChi(bad)).toBeNull();
    expect(parseChi("1,")).toBe(1); // đang gõ dở "1,5" thì chưa báo lỗi
  });
  it("số chỉ tháng này = mức thường × hệ số, làm tròn 0.05", () => {
    expect(dcaChiThisMonth(1.5, 0.75)).toBe(1.15);
    expect(dcaChiThisMonth(1.5, 1.5)).toBe(2.25);
    expect(dcaChiThisMonth(1.5, 1)).toBe(1.5);
  });
});
