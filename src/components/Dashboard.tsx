"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import PriceChart from "./PriceChart";
import PremiumChart from "./PremiumChart";
import BottomGauges from "./BottomGauges";
import BearDcaCard from "./BearDcaCard";
import BearDownsideCard from "./BearDownsideCard";
import type { BdoHealth } from "@/lib/bear-downside-view";
import ScoreDetails from "./ScoreDetails";
import AsOfBar from "./AsOfBar";
import EvidenceTable from "./EvidenceTable";
import PriceBlock from "./PriceBlock";
import SettingsSheet, { type SheetTarget } from "./SettingsSheet";
import { dcaChiThisMonth, fabLabel, HORIZON_LABEL, SETTINGS_KEY, type Settings, DEFAULT_SETTINGS, parseSettings } from "@/lib/settings";
import { nextVisits, shouldStore, sinceLastVisit, visitDate, VISIT_KEY } from "@/lib/last-visit";
import { ringBrand, ringQuoteAt, type RingGoldDay } from "@/lib/ring-gold";
import { buyCount, consensusZone, presetSignals } from "@/lib/consensus";
import { deriveGuidance, isPremiumHigh } from "@/lib/guidance";
import { highConfidenceBuy3m } from "@/lib/fusion";
import type { Evidence } from "@/lib/evidence";
import { isGoldMarketClosed, timeAgo, vnStamp } from "@/lib/freshness";
import { formatBuildInfo } from "@/lib/version";
import { createAsOfEngine, DCA_PHASE_LABEL } from "@/lib/as-of";
import { qtyForPhase, isCrashDisplayMode } from "@/lib/bear-dca";
import { bottomTierOf, BOTTOM_TIER_LABEL } from "@/lib/bottom-tier";
import { VN_ROUND_TRIP, spreadBadge } from "@/lib/vn-gold";
import {
  compositeScore,
  zoneOf,
  BOTTOM_CONFIG,
  DEFAULT_WEIGHTS,
  PRESETS,
  type BearDcaAnalysis,
  type BearDcaHealth,
  type Analysis,
  type Backtest,
  type BottomNow,
  type FusionHealthFile,
  type CriterionKey,
  type PresetHealthFile,
  type Timeline,
  type VnGoldEntry,
  type Zone,
} from "@/lib/types";

const NO_POINTS: Timeline["points"] = [];

const fmtMoney = (v: number | null) =>
  v === null ? "—" : (v / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) + " tr";
const fmtNum = (v: number | null, d = 1) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: d });
/** ₫/lượng → số triệu */
const trLuong = (v: number | null | undefined) => (v == null ? "—" : fmtNum(v / 1_000_000, 2));
const fmtSigned = (v: number | null) => (v !== null && v > 0 ? "+" : "") + fmtNum(v);
/** "YYYY-MM-DD" → "DD/MM"; trả nguyên chuỗi nếu không đúng dạng */
const fmtDayMonth = (iso: string | null | undefined) => {
  const p = iso?.split("-");
  return p && p.length === 3 ? `${p[2]}/${p[1]}` : (iso ?? "—");
};

function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {}
}

export default function Dashboard({
  analysis,
  backtest,
  health,
  bottom,
  fusionHealth,
  evidence,
  bearDca,
  bearDcaHealth,
  bearDownsideHealth,
  vnRows,
  ringRows,
}: {
  analysis: Analysis;
  backtest: Backtest;
  health: PresetHealthFile;
  bottom: BottomNow;
  fusionHealth: FusionHealthFile;
  /** số kiểm chứng tính từ timeline lúc build — src/lib/evidence.ts */
  evidence: Evidence;
  bearDca: BearDcaAnalysis;
  bearDcaHealth: BearDcaHealth;
  bearDownsideHealth?: BdoHealth | null;
  vnRows: VnGoldEntry[];
  ringRows: RingGoldDay[];
}) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [sheet, setSheet] = useState<SheetTarget | null>(null);
  const weights = settings.weights;
  const preset = PRESETS.find((p) => p.id === settings.presetId) ?? null;
  const presetHealth = preset
    ? health.items.find((i) => i.presetId === preset.id) ?? null
    : null;
  // Sức khỏe của chế độ đồng thuận = sức khỏe từng preset thành viên (không có
  // monitor riêng — phép đếm k/3 không có claim riêng để giám sát).
  const degradedHorizons = health.items
    .filter((i) => i.status === "degraded")
    .map((i) => PRESETS.find((p) => p.id === i.presetId))
    .filter((p) => p !== undefined)
    .map((p) => HORIZON_LABEL[p.horizonDays]);

  useEffect(() => {
    setSettings(loadSettings());
    setSettingsLoaded(true);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }, []);

  // Lịch sử từng ngày (3 MB) tải sau màn hình đầu: câu trả lời và giá đã nằm sẵn trong trang.
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [historyState, setHistoryState] = useState<"loading" | "failed" | "retrying">("loading");
  const loadTimeline = () => {
    // "no-cache" = hỏi lại máy chủ, không đổi thì dùng bản đã có. Đường dẫn tương đối vì trang nằm trong /<repo>/.
    // Safari 15 trở về trước không có AbortSignal.timeout: bỏ giới hạn giờ còn hơn sập cả trang.
    fetch("data/timeline.json", { cache: "no-cache", signal: AbortSignal.timeout?.(60_000) })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((t: Timeline) => {
        if (!t.points?.length) throw new Error("timeline rỗng");
        setTimeline(t);
      })
      .catch(() => setHistoryState("failed"));
  };
  useEffect(loadTimeline, []);
  const points = timeline?.points ?? NO_POINTS;
  // Mục nặng nhất chỉ dựng khi mở.
  const [outlookOpen, setOutlookOpen] = useState(false);
  useEffect(() => {
    // mục được bấm mở trước khi React kịp gắn vào trang thì onToggle đã lỡ
    setOutlookOpen(document.querySelector("#khoi-trienvong[open]") !== null);
  }, []);

  const [nowMs, setNowMs] = useState(() => Date.parse(analysis.generatedAt));
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    setNowMs(Date.now());
    // Mọi chỗ dùng giờ chỉ đọc tới phút; nhịp 1 giây từng vẽ lại cả trang mỗi giây.
    const tick = () => setNowMs(Date.now());
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick); // mở lại máy: cập nhật ngay
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const customized = useMemo(
    () => !preset && JSON.stringify(weights) !== JSON.stringify(DEFAULT_WEIGHTS),
    [preset, weights]
  );
  // Chế độ đồng thuận (2026-07-05, docs/presets.md "Đồng thuận preset"): trục MUA
  // của "Toàn cảnh" = k/3 preset kỳ hạn đang báo mua — cấu hình mặc định cũ đo được
  // bắn 0 tín hiệu mua suốt 2019–2026 nên không còn là cò súng. Radar composite chỉ
  // giữ 2 vai đã có bằng chứng: điểm ngữ cảnh + gió ngược khi ≤ −40.
  const consensusMode = !preset && !customized;
  const presetSigs = useMemo(() => presetSignals(analysis.criteria), [analysis]);
  const consensusK = buyCount(presetSigs);
  // v4: preset chấm bằng presetComposite (sub-signal vĩ mô có trọng số riêng) — cùng
  // hàm với chart/monitor. compositeScore(weights) chỉ còn cho radar/tùy chỉnh; với
  // weights v4 (macro=0) nó sẽ rụng vĩ mô nên KHÔNG được dùng cho chế độ preset.
  const composite = useMemo(() => {
    if (preset) {
      const sig = presetSigs.find((s) => s.preset.id === preset.id);
      if (sig) return sig.composite;
    }
    return compositeScore(analysis.criteria, weights);
  }, [analysis, weights, preset, presetSigs]);
  const rawZone = zoneOf(composite, preset?.buyThreshold ?? 40);
  // Preset chỉ được kiểm chứng phía MUA — không bao giờ hiển thị vùng bán dưới preset.
  const rawIsBuy = rawZone === "buy" || rawZone === "strong-buy";
  const rawIsSell = rawZone === "sell" || rawZone === "strong-sell";
  const zone: Zone = consensusMode
    ? consensusK >= 1
      ? consensusZone(consensusK)
      : rawIsSell
        ? rawZone
        : "neutral"
    : preset && !rawIsBuy
      ? "neutral"
      : rawZone;
  const spread = spreadBadge(analysis.prices.sjcBuy, analysis.prices.sjcSell);
  const isBuyZone = zone === "buy" || zone === "strong-buy";
  const isSellZone = zone === "sell" || zone === "strong-sell";
  // Gợi ý hành động: kết hợp điểm mua (zone) + săn đáy + chênh lệch VN. Chỉ đọc.
  const cycleVerified = !BOTTOM_CONFIG.cycle.provisional && bottom.cycle.n >= 10;
  // Tầng "độ tin cao" 3m: bồi evidence khi composite-buy ∧ vùng đáy (cycleBin==3,
  // điểm đáy hiện tại — KHÁC với prob≥60 của guidance "strong") + verified + monitor
  // không báo thoái hóa. Đồng hành với verdict, không phải tập con chặt của "strong".
  const fusionDegraded = fusionHealth.item.status === "degraded";
  const fusionEv = evidence.fusion;
  // Engine as-of của cả trang — chọn ngày nào thì mọi khối đọc ngày đó
  const engine = useMemo(
    () => createAsOfEngine(points, { preset, weights, consensusMode, fusionDegraded }),
    [points, preset, weights, consensusMode, fusionDegraded]
  );
  const [selIdx, setSelIdx] = useState<number | null>(null);
  // Phiên mới nhất = hôm nay: xem nó bằng số của hôm nay, không chấm lại thành một "ngày cũ" khác điểm.
  const dayOf = (i: number) => (i >= points.length - 1 ? null : i);
  const selectDay = (i: number) => setSelIdx(dayOf(i));
  // Phần trên biểu đồ của ngày cũ thấp hơn của hôm nay: bù cuộn để biểu đồ đứng yên dưới ngón tay vừa chạm.
  const chartRef = useRef<HTMLDivElement>(null);
  const chartTop = useRef<number | null>(null);
  const selectOnChart = (i: number) => {
    // chạm lại đúng ngày đang xem thì không có lần vẽ nào để dùng số đo này: đừng để nó nằm chờ
    if (dayOf(i) === selIdx) return;
    chartTop.current = chartRef.current?.getBoundingClientRect().top ?? null;
    selectDay(i);
  };
  useLayoutEffect(() => {
    if (chartTop.current === null || !chartRef.current) return;
    window.scrollBy(0, chartRef.current.getBoundingClientRect().top - chartTop.current);
    chartTop.current = null;
  }, [selIdx]);
  // As-of của cả trang: chọn 1 ngày trên PriceChart ⇒ mọi khối lật sang ngày đó (task 4).
  // null = live (hôm nay) — mọi nhánh `asOf ? ... : ...` bên dưới PHẢI giữ y hệt nhánh live cũ.
  const asOf = useMemo(() => (selIdx === null ? null : engine.day(selIdx)), [engine, selIdx]);
  const vnByDate = useMemo(() => new Map(vnRows.map((r) => [r.date, r])), [vnRows]);
  const asOfVn = asOf ? (vnByDate.get(asOf.point.date) ?? null) : null;
  const todayVn = new Date(nowMs + 7 * 3600_000).toISOString().slice(0, 10);
  const selectedDate = asOf ? asOf.point.date : todayVn;
  const isPastDay = asOf !== null;
  const selectedQuote = ringQuoteAt(
    ringRows,
    settings.ringBrand,
    selectedDate,
    isPastDay
  );
  const quoteDate = selectedQuote
    ? new Date(Date.parse(selectedQuote.fetchedAt) + 7 * 3600_000)
        .toISOString()
        .slice(0, 10)
    : null;
  const isStale = !isPastDay && quoteDate !== null && quoteDate < todayVn;
  const fmtDateVn = (d: string) => {
    const p = d.split("-");
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : d;
  };
  const fmtAsOfDate = (iso: string) =>
    new Date(iso + "T00:00:00Z").toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    });
  // Chế độ đồng thuận: cờ độ-tin-cao 3m vẫn áp dụng khi CHÍNH preset 3m đang báo mua
  // (điều kiện fusion được kiểm chứng trên preset 3m, không phụ thuộc chế độ đang chọn).
  const sig3mBuy = presetSigs.find((s) => s.preset.id === "3m")?.isBuy ?? false;
  const highConf =
    (consensusMode
      ? highConfidenceBuy3m("3m", sig3mBuy, bottom.cycle.bin, cycleVerified)
      : highConfidenceBuy3m(preset?.id ?? null, isBuyZone, bottom.cycle.bin, cycleVerified)) &&
    !fusionDegraded;
  // Cổng "đang sụp nhanh" (acute ∨ dd42 ≥ 8%): hạ bậc Săn đáy high → normal vì bin cao
  // lúc sụp nhanh đo được chỉ ngang nền (src/lib/bottom-tier.ts).
  const bottomCrashMode = isCrashDisplayMode(bearDca.phase, bearDca.dd42Pct);
  // Săn đáy hiển thị theo BẬC, không %: prob bị hiệu chuẩn ngược ở vùng cao, thứ hạng bin
  // thì giữ vững cả hai giai đoạn (spec 2026-09-25-bottom-tier-display-design.md).
  const cycleTier = bottomTierOf(bottom.cycle.bin, bottomCrashMode);
  const swingTier = bottomTierOf(bottom.swing.bin, bottomCrashMode);
  const guidance = useMemo(() => {
    // Trục "đáy cao" = BẬC tầng CHU KỲ, cùng hàm với Time Machine (as-of.ts) — quy tắc
    // chart ≡ card. Trước đây live lấy max(chu kỳ, sóng) của prob%.
    return deriveGuidance({
      zone,
      composite,
      bottom: {
        high: cycleVerified && cycleTier === "high",
        verified: cycleVerified,
      },
      premiumPct: analysis.prices.premiumPct,
      premiumP80: analysis.premiumPercentiles?.p80 ?? null,
    });
  }, [zone, composite, cycleTier, cycleVerified, analysis]);

  const setWeight = (k: CriterionKey, v: number) => {
    const s: Settings = { ...settings, weights: { ...weights, [k]: v }, presetId: null };
    setSettings(s);
    saveSettings(s);
  };

  const applyPreset = (id: string | null) => {
    const p = PRESETS.find((q) => q.id === id);
    const s: Settings = p
      ? { ...settings, weights: p.weights, presetId: p.id }
      : { ...settings, weights: DEFAULT_WEIGHTS, presetId: null };
    setSettings(s);
    saveSettings(s);
  };

  const st = analysis.sourceTimes;
  // theo giờ của máy người xem ⇒ chỉ tính sau khi gắn vào trang
  const worldAge = mounted && st ? timeAgo(st.world, nowMs) : null;
  const vnGoldAge = mounted && st ? timeAgo(st.vnGold, nowMs) : null;

  // dòng tóm tắt; fallback về generatedAt nếu thiếu sourceTimes (file data cũ)
  const freshnessFallback = vnStamp(analysis.generatedAt);

  // badge góc trên: cả trang được build lúc nào — cron chạy mỗi giờ nên >24h là
  // dấu hiệu deploy đang kẹt (vd. build lỗi), không chỉ riêng giá vàng VN cũ.
  const overallAge = mounted ? timeAgo(analysis.generatedAt, nowMs) : null;
  const isSiteStale =
    mounted && nowMs - Date.parse(analysis.generatedAt) > 24 * 3_600_000;

  // ── Câu trả lời đầu trang: live và as-of đi cùng một đường, chỉ khác nguồn số ──
  const liveMult = qtyForPhase(bearDca.phase, bearDca.ddFromAth, bearDca.pricePct2y);
  const shownGuidance = asOf ? asOf.guidance : guidance;
  const shownDca = asOf ? asOf.dca : { phase: bearDca.phase, mult: liveMult };
  const shownComposite = asOf ? asOf.composite : composite;
  const monthChi = dcaChiThisMonth(settings.dcaBaseChi, shownDca.mult);
  // Giá niêm yết theo lượng = 10 chỉ
  const monthCost = selectedQuote ? (selectedQuote.sell / 10) * monthChi : null;
  const shownPremium = asOf ? (asOfVn?.premiumPct ?? null) : analysis.prices.premiumPct;
  const premiumHigh = isPremiumHigh(analysis.prices.premiumPct, analysis.premiumPercentiles?.p80 ?? null);
  const bottomKnown = asOf ? asOf.cycleProb !== null && asOf.cycleN >= 10 : cycleVerified;
  const crashing = asOf ? asOf.crashDay : bottomCrashMode;
  // Chỉ chạy khi đã đọc thiết lập: chấm bằng chế độ mặc định rồi mới đổi sẽ ghi nhầm lời khuyên.
  const [sinceLast, setSinceLast] = useState<string | null>(null);
  const visitMode = preset?.id ?? (customized ? `custom:${JSON.stringify(weights)}` : "all");
  const liveVerdict = guidance.tone === "buy" ? "GOM" : "QUAN SÁT"; // chuỗi đã lưu trên máy người dùng, đừng đổi
  useEffect(() => {
    if (!settingsLoaded) return;
    try {
      const raw = localStorage.getItem(VISIT_KEY);
      const now = {
        date: visitDate(analysis),
        mode: visitMode,
        sjcSell: analysis.prices.sjcSell,
        verdict: liveVerdict,
        mult: liveMult,
      };
      const visits = nextVisits(raw, now);
      if (shouldStore(raw, now)) localStorage.setItem(VISIT_KEY, JSON.stringify(visits));
      setSinceLast(sinceLastVisit(visits));
    } catch {} // trình duyệt chặn lưu: không có câu này, phần còn lại vẫn chạy
  }, [settingsLoaded, analysis, visitMode, liveVerdict, liveMult]);
  const k = asOf ? asOf.kDay : consensusK;
  const buySignal = shownGuidance.tone === "buy";
  const signalLine =
    (consensusMode
      ? k === 0
        ? "Chưa kỳ hạn nào báo mua"
        : `${k} trong 3 kỳ hạn báo mua`
      : preset
        ? `Điểm kỳ ${HORIZON_LABEL[preset.horizonDays]} là ${fmtSigned(shownComposite)}, ` +
          (buySignal ? `đã qua mức +${preset.buyThreshold} nên báo mua` : `phải tới +${preset.buyThreshold} mới báo mua`)
        : `Điểm theo trọng số của bạn là ${fmtSigned(shownComposite)}, chưa kiểm chứng`) +
    (shownGuidance.level === "headwind" ? `, ${asOf ? "lúc đó" : "đang"} ngược gió ngắn hạn` : "");
  const bottomText = bottomKnown
    ? BOTTOM_TIER_LABEL[asOf ? asOf.cycleTier : cycleTier].toLowerCase() + (crashing ? ", giá vừa rơi mạnh" : "")
    : "chưa đủ dữ liệu";
  const premiumText =
    shownPremium === null
      ? "so với thế giới: chưa có dữ liệu"
      : `${shownPremium < 0 ? "rẻ" : "đắt"} hơn thế giới ${fmtNum(Math.abs(shownPremium))}%` +
        (!asOf && premiumHigh ? ", nhiều hơn thường lệ" : "");
  // Một vùng role="status" giữ nguyên, chỉ đổi chữ, để trình đọc màn hình nghe được lúc lỗi; nút
  // "Thử lại" không bị gỡ khi bấm, để người dùng bàn phím không mất chỗ.
  const historyWait = (
    <p className="muted">
      <span role="status">
        {historyState === "failed" ? "Không tải được dữ liệu lịch sử." : "Đang tải dữ liệu lịch sử…"}
      </span>{" "}
      {historyState !== "loading" && (
        <button
          className="iconbtn small-btn"
          aria-disabled={historyState === "retrying"}
          onClick={() => {
            if (historyState !== "failed") return;
            setHistoryState("retrying");
            loadTimeline();
          }}
        >
          Thử lại
        </button>
      )}
    </p>
  );
  // Trang và lịch sử là hai file, nên khi mất mạng bản lưu của chúng có thể lệch ngày nhau.
  const historyEnd = points.at(-1)?.date;
  const historyOld = historyEnd !== undefined && historyEnd < analysis.dataDate && (
    <p className="price-warn">
      Phần này mới có số liệu tới ngày {fmtDateVn(historyEnd)}, cũ hơn giá đầu trang.
    </p>
  );

  return (
    <main className={`wrap${asOf ? " asof-mode" : ""}`}>
      <header className="top">
        <h1>
          Vùng<span className="gold">Vàng</span>
        </h1>
        <button className="iconbtn" onClick={() => setSheet("all")} aria-label={`Thiết lập, đang xem: ${fabLabel(preset, customized)}`}>
          ⚙ {fabLabel(preset, customized)}
        </button>
      </header>

      {asOf ? (
        <p className="freshness-top asof">
          Đang xem ngày <b>{fmtAsOfDate(asOf.point.date)}</b>
        </p>
      ) : (
        <p className={`freshness-top${isSiteStale ? " warn" : ""}`}>
          {isSiteStale && "⚠ "}Cập nhật {freshnessFallback}
          {overallAge ? ` (${overallAge})` : ""}
          {isSiteStale && ". Kết luận bên dưới chưa tính giá mới."}
        </p>
      )}

      {analysis.stale && (
        <div className="banner warn">
          ⚠ Giá vàng trong nước đã cũ {analysis.staleDays} ngày, nguồn giá đang gián đoạn.
        </div>
      )}
      {analysis.warnings.map((w, i) => (
        <div key={i} className="banner info">
          {w}
        </div>
      ))}
      {presetHealth?.status === "degraded" && (
        <div className="banner warn">
          ⚠ Công thức kỳ {HORIZON_LABEL[preset!.horizonDays]} đang kém trên dữ liệu mới, nên tín hiệu mua của kỳ này kém tin
          hơn. Bạn có thể xem cả ba kỳ hạn trong Thiết lập.
        </div>
      )}
      {consensusMode && degradedHorizons.length > 0 && (
        <div className="banner warn">
          ⚠ Công thức kỳ {degradedHorizons.join(", ")} đang kém trên dữ liệu mới. Số kỳ hạn báo mua bên dưới vẫn tính cả kỳ
          này.
        </div>
      )}

      <div className="cols">
        <section className="say" aria-label="Kết luận">
          <h2 className={`say-main${!asOf && (isSiteStale || analysis.stale) ? " stale" : ""}`}>
            {asOf ? "Tháng đó" : "Tháng này"} mua{" "}
            <button className="say-num" onClick={() => setSheet("chi")} title="Đổi mức thường">
              {fmtNum(monthChi, 2)} chỉ
            </button>
            {shownDca.mult === 1 ? " như mọi tháng" : `, bằng ${fmtNum(shownDca.mult, 2)} lần mức thường`}
            {monthCost !== null && `, khoảng ${fmtNum(monthCost / 1_000_000)} triệu tiền nhẫn`}.{" "}
            {buySignal && customized ? (
              "Trọng số bạn tự chỉnh báo mua, nhưng chưa kiểm chứng."
            ) : buySignal ? (
              <span className="buy">{asOf ? "Ngày đó có tín hiệu thuận để mua." : "Đang có tín hiệu thuận để mua."}</span>
            ) : asOf ? (
              "Ngày đó chưa có tín hiệu mua."
            ) : (
              "Chưa có tín hiệu mua."
            )}
          </h2>
          {/* rủi ro của con số ở trên phải đứng ngay cạnh nó, không nằm trong mục gập */}
          {shownDca.phase === "recovery" && (
            <p className="say-risk">
              Mua gấp rưỡi lúc giá hồi là đặt cược giá còn lên. Nếu giá hồi giả rồi rơi tiếp, bạn sẽ lỗ. Đến nay mới có{" "}
              {evidence.bearDca.recovery?.cycles ?? 0} kỳ mua như vậy để kiểm chứng.
            </p>
          )}
          {!asOf && bearDca.isBear && bearDcaHealth.status === "degraded" && (
            <p className="say-risk">
              Khoảng 2 năm gần đây, cách tính số chỉ này kém hơn mua đều. Bạn có thể mua đúng mức thường,{" "}
              {fmtNum(settings.dcaBaseChi, 2)} chỉ.
            </p>
          )}
          {(buySignal ? shownDca.mult < 1 : shownDca.mult > 1) && (
            <p>
              Hai lời này nhìn hai quãng khác nhau: số chỉ mỗi tháng là cho người mua đều nhiều năm, tín hiệu mua chỉ nhìn 1
              đến 6 tháng tới.
            </p>
          )}
          <p className="say-price">
            {asOf ? "Giá bán ngày đó" : "Giá mua / bán"}, triệu một lượng:{" "}
            <span>
              SJC <b>{asOf ? trLuong(asOfVn?.sjcSell) : `${trLuong(analysis.prices.sjcBuy)} / ${trLuong(analysis.prices.sjcSell)}`}</b>
            </span>
            {", "}
            <span>
              nhẫn{" "}
              <select
                aria-label="Hãng nhẫn"
                value={settings.ringBrand}
                onChange={(e) => {
                  const next = { ...settings, ringBrand: ringBrand(e.target.value) };
                  setSettings(next);
                  saveSettings(next);
                }}
              >
                <option value="btmc">BTMC</option>
                <option value="btmh">BTMH</option>
              </select>{" "}
              <b>
                {!selectedQuote
                  ? "chưa có"
                  : asOf
                    ? trLuong(selectedQuote.sell)
                    : `${trLuong(selectedQuote.buy)} / ${trLuong(selectedQuote.sell)}`}
              </b>
            </span>
            {isStale && quoteDate && ` (nhẫn của ngày ${fmtDayMonth(quoteDate)})`}
          </p>
          {!asOf && sinceLast && <p>{sinceLast}</p>}

          <h3>Vì sao</h3>
          <details className="why">
            <summary>
              {asOf
                ? `Giá ở giai đoạn ${DCA_PHASE_LABEL[asOf.dca.phase].toLowerCase()}`
                : `Giá ở giai đoạn ${DCA_PHASE_LABEL[bearDca.phase].toLowerCase()}, thấp hơn đỉnh ${Math.round(bearDca.ddFromAth * 100)}%`}
            </summary>
            <div className="acc-body flat">
              {asOf ? (
                <p>
                  Lúc đó giá ở giai đoạn “{DCA_PHASE_LABEL[asOf.dca.phase].toLowerCase()}”, trang gợi ý mua{" "}
                  <b>{fmtNum(asOf.dca.mult, 2)} lần</b> mức thường.
                  {asOf.point.pricePct2y != null &&
                    ` Giá cao hơn ${Math.round(asOf.point.pricePct2y * 100)}% số ngày trong 2 năm trước đó.`}
                </p>
              ) : (
                <BearDcaCard
                  bearDca={bearDca}
                  health={bearDcaHealth}
                evidence={evidence.bearDca}
                  baseChi={settings.dcaBaseChi}
                  onEditAmount={() => setSheet("chi")}
                />
              )}
            </div>
          </details>
          <details className="why">
            <summary>
              {signalLine}
              {(asOf ? asOf.highConf : highConf) && ", có kiểm chứng riêng ở kỳ 3 tháng"}
            </summary>
            <div className="acc-body">
              <p>{shownGuidance.how}</p>
              {asOf && (
                <p>
                  Điểm của ngày đã qua tính từ số liệu có tới ngày đó, nhưng công thức chấm thì được chọn về sau. Chưa tính
                  chênh lệch SJC với thế giới.
                </p>
              )}
              {asOf ? (
                <p className="muted">Bảng kiểm chứng và biểu đồ chênh lệch SJC chỉ có khi xem hôm nay.</p>
              ) : customized ? (
                <p className="muted">
                  Trọng số bạn tự chỉnh chưa được kiểm chứng, chỉ dùng để khám phá, không phải tín hiệu.
                </p>
              ) : (
                <EvidenceTable
                  signals={preset ? presetSigs.filter((s) => s.preset.id === preset.id) : presetSigs}
                  evidence={evidence}
                  health={health}
                />
              )}
              {(asOf ? asOf.highConf : highConf) && (
                <p>
                  {asOf ? "Ngày này" : "Hôm nay"} kỳ 3 tháng báo mua <b>và</b> giá ở vùng đáy. Trong quá khứ trường hợp này đúng{" "}
                  {fmtNum(fusionEv.trainFav)}% (2009–2018) và {fmtNum(fusionEv.testFav)}% (2019–nay), trên{" "}
                  {fusionEv.trainClusters} và {fusionEv.testClusters} đợt
                  {fusionEv.fullCi
                    ? `; khoảng tin cậy 95% cả hai giai đoạn là ${fmtNum(fusionEv.fullCi[0])}–${fmtNum(fusionEv.fullCi[1])}%`
                    : ""}
                  . Vùng đáy chênh {fmtSigned(fusionEv.orthogonalTrainPt)} điểm % so với chỉ lấy các ngày điểm cao nhất. Tỉ lệ sau
                  2019 lạc quan vì tín hiệu dồn vào một chu kỳ lãi suất giảm.
                </p>
              )}
              <details className="answer-more">
                <summary>Điểm từng tiêu chí</summary>
                <div className="gauge">
                  <p className="muted">
                    {preset ? `Điểm kỳ ${HORIZON_LABEL[preset.horizonDays]}` : "Điểm tổng hợp"}: <b>{fmtSigned(shownComposite)}</b>
                    {consensusMode && ", chỉ để tham khảo, không quyết định báo mua"}
                  </p>
                  <div className="gauge-track">
                    <div className="gauge-zero" />
                    <div className="gauge-needle" style={{ left: `${((shownComposite + 100) / 200) * 100}%` }} />
                  </div>
                  <div className="gauge-scale">
                    <span>−100 bất lợi</span>
                    <span>0</span>
                    <span>thuận mua +100</span>
                  </div>
                </div>
                <ScoreDetails analysis={analysis} backtest={backtest} weights={weights} asOf={asOf} />
                <p className="muted small">
                  Vàng thế giới ${fmtNum(analysis.prices.xauUsd, 0)} một ounce{worldAge ? `, ${worldAge}` : ""}. Tỷ giá{" "}
                  {fmtNum(analysis.prices.usdVnd, 0)} đồng một đô la. Giá SJC ngày {fmtDayMonth(analysis.inputDates?.sjc?.date ?? analysis.dataDate)}
                  {vnGoldAge ? `, ${vnGoldAge}` : ""}.
                  {mounted && isGoldMarketClosed(nowMs) && " Thị trường thế giới đang nghỉ cuối tuần nên đây là phiên gần nhất."}
                </p>
              </details>
            </div>
          </details>

          <h3>Bối cảnh</h3>
          <details className="why">
            <summary>Khả năng giá {asOf ? "lúc đó" : "đang"} gần đáy: {bottomText}</summary>
            <div className="acc-body flat">
              <BottomGauges
                demoted={
                  crashing &&
                  (asOf ? [asOf.point.cycleBin, asOf.point.swingBin] : [bottom.cycle.bin, bottom.swing.bin]).some(
                    (b) => bottomTierOf(b, false) === "high"
                  )
                }
                rows={
                  asOf
                    ? [
                        { horizon: "6 tháng", tier: asOf.cycleProb !== null && asOf.cycleN >= 10 ? asOf.cycleTier : null },
                        { horizon: "1 tháng", tier: asOf.swingProb !== null && asOf.swingN >= 10 ? asOf.swingTier : null },
                      ]
                    : [
                        {
                          horizon: "6 tháng",
                          tier: cycleVerified ? cycleTier : null,
                          evidence: bottom.tierEvidence?.cycle[cycleTier],
                        },
                        {
                          horizon: "1 tháng",
                          tier: !BOTTOM_CONFIG.swing.provisional && bottom.swing.n >= 10 ? swingTier : null,
                          evidence: bottom.tierEvidence?.swing[swingTier],
                        },
                      ]
                }
                drivers={
                  asOf
                    ? []
                    : [...new Set([bottom.cycle, bottom.swing].flatMap((t) => t.drivers.filter((d) => d.available).slice(0, 3).map((d) => d.explanation)))]
                }
              />
            </div>
          </details>
          <details className="why">
            <summary>SJC {premiumText}</summary>
            <div className="acc-body flat">
              <PriceBlock
                asOfDate={asOf ? fmtAsOfDate(asOf.point.date) : null}
                sjcBuy={asOf ? null : analysis.prices.sjcBuy}
                sjcSell={asOf ? (asOfVn?.sjcSell ?? null) : analysis.prices.sjcSell}
                spread={!asOf && spread ? { ...spread, medianPct: VN_ROUND_TRIP.spreadMedianPct } : null}
                brand={settings.ringBrand}
                quote={selectedQuote}
                ringStaleDate={isStale && quoteDate ? fmtDateVn(quoteDate) : null}
                worldLabel={asOf ? "Thế giới, một ounce" : "Thế giới quy đổi"}
                worldValue={
                  asOf
                    ? `$${fmtNum(asOf.point.price, 0)}`
                    : analysis.prices.worldVndPerLuong === null
                      ? "—"
                      : fmtNum(analysis.prices.worldVndPerLuong / 1_000_000, 2)
                }
                premiumVnd={asOf ? null : analysis.prices.premiumVnd}
              />
              {!asOf && <PremiumChart analysis={analysis} />}
            </div>
          </details>
          <details className="why" id="khoi-trienvong" onToggle={(e) => setOutlookOpen(e.currentTarget.open)}>
            <summary>Giá từng rơi và kết thúc ở đâu sau 1, 3, 6 tháng</summary>
            <div className="acc-body flat">
              {historyOld}
              {!timeline && historyWait}
              {timeline && outlookOpen && (
                <BearDownsideCard timeline={timeline} asOfIdx={selIdx} health={bearDownsideHealth} />
              )}
            </div>
          </details>
          {!asOf && (
            <details className="why">
              <summary>Nếu bạn cần bán</summary>
              <div className="acc-body">
                <p>
                  Nếu phải bán trong khoảng 1 tháng, đừng bán ngay: đo 15 năm giá thế giới cho thấy bán gần cuối hạn, hoặc
                  lúc giá bứt mạnh, được giá hơn.
                  {premiumHigh &&
                    " SJC đang đắt hơn thế giới nhiều hơn thường lệ, nhưng chưa đủ dữ liệu để nói bán lúc này lợi hơn."}
                </p>
              </div>
            </details>
          )}
        </section>

        <SettingsSheet
          target={sheet}
          onClose={() => setSheet(null)}
          criteria={analysis.criteria}
          weights={weights}
          preset={preset}
          customized={customized}
          health={health}
          applyPreset={applyPreset}
          setWeight={setWeight}
          baseChi={settings.dcaBaseChi}
          onBaseChiChange={(chi) => {
            const next = { ...settings, dcaBaseChi: chi };
            setSettings(next);
            saveSettings(next);
          }}
        />

        <div ref={chartRef} className="chart-col">
          {historyOld}
          {timeline ? (
            <PriceChart
              points={points}
              vnRows={vnRows}
              selectedIdx={selIdx}
              onSelect={selectOnChart}
              engine={engine}
              buyThreshold={preset?.buyThreshold ?? 40}
            />
          ) : (
            <section className="card pc-wait">{historyWait}</section>
          )}
        </div>
      </div>

      <footer className="disclaimer">
        Trang này hỗ trợ bạn quyết định bằng thống kê quá khứ, không phải khuyến nghị đầu tư và không bảo
        đảm kết quả tương lai. Quyết định và rủi ro thuộc về bạn.
        <div className="build-info">{formatBuildInfo()}</div>
      </footer>

      {asOf && <AsOfBar points={points} idx={asOf.idx} onSelect={selectDay} onBack={() => setSelIdx(null)} />}
    </main>
  );
}
