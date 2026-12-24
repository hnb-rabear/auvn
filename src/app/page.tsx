import Dashboard from "@/components/Dashboard";
import analysisJson from "../../public/data/analysis.json";
import backtestJson from "../../public/data/backtest.json";
import timelineJson from "../../public/data/timeline.json";
import healthJson from "../../public/data/preset-health.json";
import bottomJson from "../../public/data/bottom.json";
import fusionHealthJson from "../../public/data/fusion-health.json";
import bearDcaJson from "../../public/data/bear-dca.json";
import bearDcaHealthJson from "../../public/data/bear-dca-health.json";
import bearDownsideJson from "../../public/data/bear-downside.json";
import bearDownsideHealthJson from "../../public/data/bear-downside-health.json";
import { computeEvidence } from "@/lib/evidence";
import type { BdoHealth } from "@/lib/bear-downside-view";
import vnGoldJson from "../../public/data/history/vn-gold.json";
import ringGoldJson from "../../public/data/history/ring-gold.json";
import type { Analysis, Backtest, BottomAnalysis, FusionHealthFile, PresetHealthFile, Timeline, BearDcaAnalysis, BearDcaHealth, BearDownsideAnalysis, VnGoldEntry } from "@/lib/types";
import type { RingGoldDay } from "@/lib/ring-gold";

export default function Home() {
  const analysis = analysisJson as unknown as Analysis;
  const backtest = backtestJson as unknown as Backtest;
  const timeline = timelineJson as unknown as Timeline;
  const health = healthJson as unknown as PresetHealthFile;
  // Mọi prop ở đây được nhúng nguyên văn vào index.html: chỉ đưa phần màn hình đầu cần.
  // timeline (3 MB) chỉ dùng để tính số kiểm chứng lúc build; trình duyệt tải nó sau.
  const { cycle, swing, calibration, tierEvidence } = bottomJson as unknown as BottomAnalysis;
  const fusionHealth = fusionHealthJson as unknown as FusionHealthFile;
  const bearDca = bearDcaJson as unknown as BearDcaAnalysis;
  const bearDcaHealth = bearDcaHealthJson as unknown as BearDcaHealth;
  const bearDownside = bearDownsideJson as unknown as BearDownsideAnalysis;
  const bearDownsideHealth = bearDownsideHealthJson as unknown as BdoHealth;
  const vnRows = vnGoldJson as unknown as VnGoldEntry[];
  const ringRows = ringGoldJson as unknown as RingGoldDay[];
  return (
    <Dashboard analysis={analysis} backtest={backtest} health={health} bottom={{ cycle, swing, calibration, tierEvidence }} fusionHealth={fusionHealth} evidence={computeEvidence(timeline.points)} bearDca={bearDca} bearDcaHealth={bearDcaHealth} bearDownside={bearDownside} bearDownsideHealth={bearDownsideHealth} vnRows={vnRows} ringRows={ringRows} />
  );
}
