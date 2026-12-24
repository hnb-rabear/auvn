import { describe, it, expect } from "vitest";
import tlJson from "../../public/data/timeline.json";
import { computeEvidence, fusionEvidence, presetEvidence } from "./evidence";
import { PRESETS, type Timeline, type TimelinePoint } from "./types";

const { points } = tlJson as unknown as Timeline;
const ev = computeEvidence(points);

// Số liệu đổi mỗi phiên (và cả 2009–2018 cũng dịch khi Yahoo sửa giá quá khứ) nên KHÔNG khóa
// giá trị hay biên mỏng: test đỏ phải nghĩa là lỗi code, không phải thị trường vừa thêm một ngày.
// Preset hay fusion mất phong độ là việc của monitor-presets / monitor-fusion, không phải của CI.
describe("số kiểm chứng tính từ timeline thật", () => {
  it.each(PRESETS.map((p) => p.id))("preset %s: đủ mẫu, 2009–2018 thắng mua ngày bất kỳ", (id) => {
    const e = ev.presets[id];
    expect(e.trainFav!).toBeGreaterThan(e.trainBaseline!);
    expect(e.trainN).toBeGreaterThanOrEqual(25);
    expect(e.testN).toBeGreaterThanOrEqual(25);
  });

  it("fusion: đủ mẫu, ước lượng nằm trong CI của chính nó, đợt ít hơn ngày", () => {
    const f = ev.fusion;
    expect(f.trainN).toBeGreaterThanOrEqual(25);
    expect(f.fullCi).not.toBeNull();
    expect(f.fullFav!).toBeGreaterThanOrEqual(f.fullCi![0]);
    expect(f.fullFav!).toBeLessThanOrEqual(f.fullCi![1]);
    expect(f.trainClusters).toBeLessThan(f.trainN);
  });
});

/** Điểm giả: scores.technical = ±2 cho composite ±100 ở mọi preset (các khóa khác vắng). */
const pt = (date: string, buy: boolean, ret: number | null, cycleBin = 0) =>
  ({
    date,
    scores: { technical: buy ? 2 : -2 },
    returns: { "21": ret, "63": ret, "126": ret },
    cycleBin,
  }) as unknown as TimelinePoint;

describe("công thức trên dữ liệu giả", () => {
  const p3 = PRESETS.find((p) => p.id === "3m")!;

  it("chia giai đoạn tại 2019-01-01, bỏ ngày chưa đủ kỳ hạn, nền = mọi ngày", () => {
    const e = presetEvidence(
      [
        pt("2018-12-31", true, 5),
        pt("2018-06-01", false, -1),
        pt("2019-01-01", true, 4),
        pt("2020-01-01", true, 8),
        pt("2020-01-02", true, -3),
        pt("2020-01-03", false, -2),
        pt("2026-12-24", true, null),
      ],
      p3
    );
    expect(e).toEqual({
      trainFav: 100,
      trainN: 1,
      trainBaseline: 50,
      testFav: 66.7,
      testN: 3,
      testBaseline: 50,
      medianTestReturnPct: 4,
    });
  });

  it("không có ngày báo mua ⇒ null, không phải 0% hay NaN", () => {
    const e = presetEvidence([pt("2020-01-01", false, 1)], p3);
    expect([e.trainFav, e.testFav, e.medianTestReturnPct]).toEqual([null, null, null]);
    expect(fusionEvidence([]).fullCi).toBeNull();
    expect(fusionEvidence([]).fullFav).toBeNull();
  });

  it("fusion chỉ đếm ngày vừa báo mua vừa ở vùng đáy", () => {
    const f = fusionEvidence([
      pt("2020-01-01", true, 1, 3),
      pt("2020-01-02", true, -1, 2),
      pt("2020-01-03", false, 1, 3),
    ]);
    expect([f.testN, f.testFav, f.testClusters]).toEqual([1, 100, 1]);
  });
});
