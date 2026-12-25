/**
 * Số kiểm chứng hiển thị cạnh preset và cạnh "MUA độ tin cao", TÍNH từ timeline mỗi lần
 * build. Trước 2026-12-24 chúng là hằng số chép tay: mỗi phiên lại có thêm một ngày cũ đủ
 * kỳ hạn nên số thật trôi khỏi hằng (preset 3m in 99,1% trong khi đo được 97,2%) và test
 * khóa hằng số làm CI đỏ 178 lần liên tiếp. Không chép số trở lại vào code.
 */
import { classifyPhase, CYCLE_STEP, qtyForPhase } from "./bear-dca";
import { HIGH_CONFIDENCE_BIN } from "./fusion";
import { clusterBootstrapCiWeighted, clusterRanges } from "./indicators";
import { PRESETS, presetComposite, type BearPhase, type Preset, type TimelinePoint } from "./types";

/** Ranh giới hai giai đoạn kiểm chứng: 2009–2018 / 2019–nay. */
const SPLIT = "2019-01-01";

export interface PresetEvidence {
  /** % ngày báo mua có giá tăng sau kỳ hạn; null khi không có ngày nào */
  trainFav: number | null;
  trainN: number;
  /** cùng tỉ lệ khi mua vào ngày bất kỳ */
  trainBaseline: number | null;
  testFav: number | null;
  testN: number;
  testBaseline: number | null;
  medianTestReturnPct: number | null;
}

export interface FusionEvidence {
  trainFav: number | null;
  trainN: number;
  testFav: number | null;
  testN: number;
  fullFav: number | null;
  /** CI 95% theo CỤM ĐỘC LẬP (khối H phiên cố định); null = dưới 3 cụm */
  fullCi: [number, number] | null;
  /** số đợt độc lập: cỡ mẫu thật, nhỏ hơn số ngày nhiều lần */
  trainClusters: number;
  testClusters: number;
  /** B trừ "chỉ siết composite cho cùng cỡ mẫu" ở 2009–2018, điểm % */
  orthogonalTrainPt: number | null;
}

export interface BearDcaPhaseEvidence {
  /** số kỳ mua (21 phiên một kỳ) rơi vào giai đoạn này */
  cycles: number;
  /** giá vốn rẻ hơn mua đều bao nhiêu %; âm = đắt hơn */
  costPct: number;
  /** tổng tài sản (vàng + tiền chưa mua) hơn mua đều bao nhiêu %. Phải đi kèm: mua ít lúc giá cao làm giá vốn đẹp mà ít vàng */
  assetPct: number;
}

export interface BearDcaEvidence {
  from: string;
  to: string;
  /** null = chưa có kỳ nào */
  acute: BearDcaPhaseEvidence | null;
  grind: BearDcaPhaseEvidence | null;
  recovery: BearDcaPhaseEvidence | null;
}

export interface Evidence {
  presets: Record<string, PresetEvidence>;
  bearDca: BearDcaEvidence;
  fusion: FusionEvidence;
}

const r1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);
const fav = (rets: number[]) =>
  rets.length ? (rets.filter((r) => r > 0).length / rets.length) * 100 : null;
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function presetEvidence(points: TimelinePoint[], preset: Preset): PresetEvidence {
  const h = String(preset.horizonDays) as "21" | "63" | "126";
  const era = (isTrain: boolean) => {
    const seg = points.filter((p) => p.returns[h] !== null && p.date < SPLIT === isTrain);
    const rets = (ps: TimelinePoint[]) => ps.map((p) => p.returns[h] as number);
    return {
      all: rets(seg),
      hit: rets(seg.filter((p) => presetComposite(p.scores, preset) >= preset.buyThreshold)),
    };
  };
  const train = era(true);
  const test = era(false);
  return {
    trainFav: r1(fav(train.hit)),
    trainN: train.hit.length,
    trainBaseline: r1(fav(train.all)),
    testFav: r1(fav(test.hit)),
    testN: test.hit.length,
    testBaseline: r1(fav(test.all)),
    medianTestReturnPct: r1(median(test.hit)),
  };
}

/** B = preset 3 tháng báo mua VÀ giá ở vùng đáy (docs/fusion.md). */
export function fusionEvidence(points: TimelinePoint[]): FusionEvidence {
  const preset = PRESETS.find((p) => p.id === "3m")!;
  const buys = points
    .map((p, idx) => ({
      idx,
      train: p.date < SPLIT,
      ret: p.returns["63"],
      bin: p.cycleBin,
      score: presetComposite(p.scores, preset),
    }))
    .filter((d) => d.ret !== null && d.bin !== undefined && d.score >= preset.buyThreshold);
  type Day = (typeof buys)[number];
  const rets = (ds: Day[]) => ds.map((d) => d.ret as number);
  const idxs = (ds: Day[]) => ds.map((d) => d.idx);

  const B = buys.filter((d) => d.bin === HIGH_CONFIDENCE_BIN);
  const train = B.filter((d) => d.train);
  const test = B.filter((d) => !d.train);
  const placebo = buys
    .filter((d) => d.train)
    .sort((a, b) => b.score - a.score)
    .slice(0, train.length);
  const favTrain = fav(rets(train));
  const favPlacebo = fav(rets(placebo));
  return {
    trainFav: r1(favTrain),
    trainN: train.length,
    testFav: r1(fav(rets(test))),
    testN: test.length,
    fullFav: r1(fav(rets(B))),
    fullCi: clusterBootstrapCiWeighted(
      rets(B).map((r) => (r > 0 ? 1 : -1)),
      B.map(() => 1),
      idxs(B),
      preset.horizonDays
    ),
    trainClusters: clusterRanges(idxs(train), preset.horizonDays).length,
    testClusters: clusterRanges(idxs(test), preset.horizonDays).length,
    orthogonalTrainPt:
      favTrain === null || favPlacebo === null ? null : r1(favTrain - favPlacebo),
  };
}

/** Giá vốn của mức mua theo giai đoạn so với mua đều, cùng cách đo với scripts/bear-phase-taxonomy-study.ts. */
export function bearDcaEvidence(points: TimelinePoint[]): BearDcaEvidence {
  const by: Partial<Record<BearPhase, { price: number; q: number }[]>> = {};
  let ath = 0;
  let prevDd = 0;
  points.forEach((p, i) => {
    ath = Math.max(ath, p.price);
    if (i % CYCLE_STEP !== 0) return;
    const dd = (ath - p.price) / ath;
    const phase = classifyPhase(dd, dd - prevDd);
    prevDd = dd;
    (by[phase] ??= []).push({ price: p.price, q: qtyForPhase(phase, dd, p.pricePct2y ?? 0.5) });
  });
  const stat = (phase: BearPhase): BearDcaPhaseEvidence | null => {
    const seg = by[phase];
    if (!seg) return null;
    const cost = (q: (c: { q: number }) => number) =>
      seg.reduce((s, c) => s + q(c), 0) / seg.reduce((s, c) => s + q(c) / c.price, 0);
    const end = seg[seg.length - 1].price;
    const asset = (q: (c: { q: number }) => number) => seg.reduce((s, c) => s + (q(c) / c.price) * end + 1 - q(c), 0);
    const flat = () => 1;
    const byPhase = (c: { q: number }) => c.q;
    return {
      cycles: seg.length,
      costPct: r1((1 - cost(byPhase) / cost(flat)) * 100)!,
      assetPct: r1((asset(byPhase) / asset(flat) - 1) * 100)!,
    };
  };
  return {
    from: points[0]?.date ?? "",
    to: points.at(-1)?.date ?? "",
    acute: stat("acute"),
    grind: stat("grind"),
    recovery: stat("recovery"),
  };
}

export function computeEvidence(points: TimelinePoint[]): Evidence {
  return {
    presets: Object.fromEntries(PRESETS.map((p) => [p.id, presetEvidence(points, p)])),
    bearDca: bearDcaEvidence(points),
    fusion: fusionEvidence(points),
  };
}
