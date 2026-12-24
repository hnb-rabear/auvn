/**
 * Giám sát thoái hóa tầng "MUA độ tin cao" 3m: mỗi cron tính lại B (composite-buy
 * ∧ cycleBin==3) trên timeline mới nhất, so với composite-gốc ở cả 2 giai đoạn +
 * placebo đồng-n train. status=degraded khi B không còn vượt composite cả 2 giai
 * đoạn HOẶC placebo train ≤ 0. Ghi public/data/fusion-health.json (UI đọc file này).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  PRESETS,
  presetComposite,
  type FusionHealth,
  type FusionHealthFile,
  type Timeline,
  type TimelinePoint,
} from "../src/lib/types";
import { stats, calendarBlockBootstrapCi, countClusters, SPLIT_DATE, MIN_SIGNALS, type H } from "./study-lib";
import { HIGH_CONFIDENCE_BIN } from "../src/lib/fusion";
import { fusionEvidence } from "../src/lib/evidence";

const DATA_DIR = join(process.cwd(), "public", "data");

function favOf(pts: TimelinePoint[], h: H): { n: number; fav: number } {
  const s = stats(pts.map((p) => p.returns[h] as number));
  return { n: s.n, fav: s.fav };
}

function main() {
  const tl: Timeline = JSON.parse(readFileSync(join(DATA_DIR, "timeline.json"), "utf8"));
  const preset = PRESETS.find((p) => p.id === "3m")!;
  const h = String(preset.horizonDays) as H; // "63"
  const pts = tl.points.filter((p) => p.returns[h] !== null && p.cycleBin !== undefined);

  // v4: presetComposite — sub-signal vĩ mô trọng số riêng (cùng hàm với UI/monitor-presets).
  const comp = (p: TimelinePoint) => presetComposite(p.scores, preset) >= preset.buyThreshold;
  const bot = (p: TimelinePoint) => p.cycleBin === HIGH_CONFIDENCE_BIN;

  const train = pts.filter((p) => p.date < SPLIT_DATE);
  const test = pts.filter((p) => p.date >= SPLIT_DATE);

  const bTrain = favOf(train.filter((p) => comp(p) && bot(p)), h);
  const bTest = favOf(test.filter((p) => comp(p) && bot(p)), h);
  const cTrain = favOf(train.filter(comp), h);
  const cTest = favOf(test.filter(comp), h);

  // placebo đồng-n train: composite-buy top-n_B theo điểm giảm dần
  const compTrainSorted = train
    .filter(comp)
    .sort((a, b) => presetComposite(b.scores, preset) - presetComposite(a.scores, preset));
  const topN = compTrainSorted.slice(0, bTrain.n);
  const orthoTrainPt =
    bTrain.n >= MIN_SIGNALS ? Math.round((bTrain.fav - favOf(topN, h).fav) * 1000) / 10 : null;

  // CI theo CỤM ĐỘC LẬP trên trục lịch của giai đoạn test (null = không trúng ngày đó).
  // Bản cũ truyền mảng ĐÃ LỌC cho blockBootstrapCi ⇒ mất khoảng cách lịch, CI hẹp giả
  // (cùng lỗi đã sửa ở monitor-presets 2026-09-14, fusion bị bỏ sót).
  const testHitReturns = test.map((p) => (comp(p) && bot(p) ? (p.returns[h] as number) : null));
  const ci = calendarBlockBootstrapCi(testHitReturns, preset.horizonDays);
  const posOf = new Map(pts.map((p, i) => [p.date, i]));
  const clustersOf = (seg: TimelinePoint[]) =>
    countClusters(
      seg.filter((p) => comp(p) && bot(p)).map((p) => posOf.get(p.date)!),
      preset.horizonDays
    );
  const bTrainClusters = clustersOf(train);
  const bTestClusters = clustersOf(test);

  const enough = bTrain.n >= MIN_SIGNALS && bTest.n >= MIN_SIGNALS;
  let status: FusionHealth["status"];
  // degraded = B THUA composite ở bất kỳ giai đoạn nào, hoặc placebo train ≤ 0.
  // HÒA không tính (fix 2026-07-05, cùng họ bug monitorBearDca): preset 3m v4 đã 100%
  // test nên "B phải THẮNG CHẶT cả 2 giai đoạn" bất khả thi tại trần — B 100% = comp
  // 100% không phải thoái hóa; giá trị của B nằm ở train (95,6% vs 89,5%) + placebo.
  if (!enough) status = "insufficient";
  else if (bTrain.fav < cTrain.fav || bTest.fav < cTest.fav || (orthoTrainPt !== null && orthoTrainPt <= 0))
    status = "degraded";
  else status = "ok";

  const r1 = (x: number) => Math.round(x * 1000) / 10;
  const item: FusionHealth = {
    presetId: "3m",
    bTrainFav: enough ? r1(bTrain.fav) : null,
    bTestFav: enough ? r1(bTest.fav) : null,
    compTrainFav: r1(cTrain.fav),
    compTestFav: r1(cTest.fav),
    bTestN: bTest.n,
    bTestCi95: ci,
    bTrainClusters,
    bTestClusters,
    orthoTrainPt,
    status,
  };
  const out: FusionHealthFile = { generatedAt: new Date().toISOString(), item };
  writeFileSync(join(DATA_DIR, "fusion-health.json"), JSON.stringify(out, null, 1));
  console.log(
    `fusion 3m: status=${status} | B ${item.bTrainFav}%/${item.bTestFav}% vs comp ${item.compTrainFav}%/${item.compTestFav}% | ` +
      `ortho train ${orthoTrainPt ?? "—"}pt | CI ${ci ? ci[0] + ".." + ci[1] + "%" : "—"} | ` +
      `cụm=${bTrainClusters}/${bTestClusters}`
  );
  console.log("  số hiển thị:", JSON.stringify(fusionEvidence(tl.points)));
}

main();
