import { describe, it, expect } from "vitest";
import { deriveGuidance, type GuidanceInput, type BottomDescriptor } from "../src/lib/guidance";

const bottomLow: BottomDescriptor = { high: false, verified: true };
const bottomHigh: BottomDescriptor = { high: true, verified: true };

const base: GuidanceInput = {
  zone: "neutral",
  composite: 0,
  bottom: bottomLow,
  premiumPct: 5,
  premiumP80: 16,
};

describe("deriveGuidance — ma trận điểm mua × săn đáy", () => {
  it("composite âm sâu → headwind: với người mua là quan sát, không phải lệnh bán/bớt mua", () => {
    const g = deriveGuidance({ ...base, zone: "sell", composite: -45 });
    expect(g.level).toBe("headwind");
    expect(g.tone).toBe("neutral");
    expect(g.how).toMatch(/không phải tín hiệu bán/);
    // regime caveat: không được hứa hẹn kết cục 6 tháng
    expect(g.how).toMatch(/năm giá tăng/);
  });

  it("composite âm sâu + đáy cao → vẫn headwind (không gợi ý gom rải trong gió ngược, giữ hành vi cũ)", () => {
    const g = deriveGuidance({ ...base, zone: "sell", composite: -45, bottom: bottomHigh });
    expect(g.level).toBe("headwind");
  });

  it("mua + đáy cao → strong (ghi nhận 2 tín hiệu, KHÔNG hứa gom mạnh tay hơn)", () => {
    const g = deriveGuidance({ ...base, zone: "buy", composite: 45, bottom: bottomHigh });
    expect(g.level).toBe("strong");
    expect(g.tone).toBe("buy");
    // Kiểm toán walk-forward: nhóm prob 60–80% chỉ đúng 31% ⇒ không được khuyên gom dứt khoát hơn
    expect(g.how).not.toMatch(/dứt khoát/);
    expect(g.how).toMatch(/không mua mạnh tay hơn/);
  });

  it("mua + đáy thấp → buy theo kế hoạch", () => {
    const g = deriveGuidance({ ...base, zone: "buy", composite: 45, bottom: bottomLow });
    expect(g.level).toBe("buy");
  });

  it("trung tính + đáy cao → wait (NO-GO 2026-07: gom rải không còn bắn)", () => {
    const g = deriveGuidance({ ...base, zone: "neutral", composite: 5, bottom: bottomHigh });
    expect(g.level).toBe("wait");
    expect(g.tone).toBe("neutral");
  });

  it("trung tính + đáy thấp → wait", () => {
    const g = deriveGuidance({ ...base, zone: "neutral", composite: 5, bottom: bottomLow });
    expect(g.level).toBe("wait");
    expect(g.tone).toBe("neutral");
  });
});

describe("deriveGuidance — chênh VN cao = ghi chú chi phí, KHÔNG chặn", () => {
  /**
   * Hạ cấp 2026-09-15 (scripts/premium-gate-study.ts). Cổng cũ return sớm level
   * "premium-wait" và đè 8/45 = 18% số ngày preset báo mua. Đo ở kỳ hạn quyết định
   * thật của nó — H=5 phiên, 40 cụm độc lập — lời khuyên "đợi chênh hạ" SAI DẤU
   * (−5,2pt: đợi khi chênh cao thì giá RẺ HƠN ÍT hơn bình thường).
   */
  it("chênh ≥ p80 KHÔNG chặn tín hiệu thế giới thuận — giữ nguyên level, thêm ghi chú chi phí", () => {
    const g = deriveGuidance({ ...base, zone: "buy", composite: 50, bottom: bottomHigh, premiumPct: 18, premiumP80: 16 });
    expect(g.level).toBe("strong");
    expect(g.tone).toBe("buy");
    expect(g.how).toMatch(/Lưu ý chi phí/);
    expect(g.how).toMatch(/SJC đang đắt hơn giá thế giới/);
    // không được tái xuất hiện lời khuyên timing đã bị bằng chứng bác
    expect(g.how).not.toMatch(/đợi chênh lệch hạ/);
  });

  it("chênh ≥ p80 + vùng mua nhưng đáy chưa xác nhận → vẫn level buy, kèm ghi chú", () => {
    const g = deriveGuidance({ ...base, zone: "buy", composite: 45, bottom: bottomLow, premiumPct: 18, premiumP80: 16 });
    expect(g.level).toBe("buy");
    expect(g.how).toMatch(/Lưu ý chi phí/);
  });

  it("chênh dưới p80 → không có ghi chú chi phí", () => {
    const g = deriveGuidance({ ...base, zone: "buy", composite: 50, bottom: bottomHigh, premiumPct: 10, premiumP80: 16 });
    expect(g.level).toBe("strong");
    expect(g.how).not.toMatch(/Lưu ý chi phí/);
  });

  it("composite âm sâu vẫn ưu tiên hơn ghi chú premium", () => {
    const g = deriveGuidance({ ...base, zone: "sell", composite: -50, premiumPct: 18, premiumP80: 16 });
    expect(g.level).toBe("headwind");
  });

  it("chưa đủ lịch sử premium (p80 null) → không chặn", () => {
    const g = deriveGuidance({ ...base, zone: "buy", composite: 45, bottom: bottomHigh, premiumPct: 18, premiumP80: null });
    expect(g.level).toBe("strong");
  });

  it("premium null (lịch sử world-only) → không ghi chú", () => {
    const g = deriveGuidance({ ...base, zone: "buy", composite: 50, bottom: bottomHigh, premiumPct: null, premiumP80: null });
    expect(g.level).toBe("strong");
  });
});

describe("deriveGuidance — kiểm chứng đáy", () => {
  it("đáy chưa kiểm chứng (verified:false) không kích hoạt tín hiệu đáy", () => {
    const g = deriveGuidance({
      ...base,
      zone: "neutral",
      composite: 5,
      bottom: { high: true, verified: false },
    });
    expect(g.level).toBe("wait");
  });

});

/**
 * Trục "đáy cao" phải GIỐNG NHAU giữa card live và Time Machine (quy tắc chart ≡ card).
 * Live từng lấy max(chu kỳ, sóng) ≥60 còn as-of chỉ lấy tầng chu kỳ, nên cùng một ngày
 * (sóng 65%, chu kỳ 50%) card hiện "strong" còn Time Machine hiện "buy".
 */
describe("trục đáy: chỉ tầng chu kỳ quyết định bottom.high", () => {
  it("sóng cao nhưng chu kỳ thấp ⇒ không phải strong", () => {
    const g = deriveGuidance({
      ...base,
      zone: "buy",
      composite: 45,
      bottom: { high: false, verified: true },
    });
    expect(g.level).toBe("buy");
  });
});
