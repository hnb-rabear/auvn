"use client";

import { useEffect, useMemo, useState } from "react";
import TimeMachine from "./TimeMachine";
import PriceChart from "./PriceChart";
import PremiumChart from "./PremiumChart";
import BottomGauges from "./BottomGauges";
import BearDcaCard from "./BearDcaCard";
import BearDownsideCard from "./BearDownsideCard";
import type { BdoHealth } from "@/lib/bear-downside-view";
import { LEVEL_TAG } from "./ActionGuidance";
import AnswerCard, { type AnswerRow } from "./AnswerCard";
import EvidenceTable from "./EvidenceTable";
import PriceBlock from "./PriceBlock";
import SettingsSheet from "./SettingsSheet";
import { dcaChiThisMonth, fabLabel, zoneClass, SETTINGS_KEY, type Settings, DEFAULT_SETTINGS, parseSettings } from "@/lib/settings";
import { ringQuoteAt, type RingGoldDay } from "@/lib/ring-gold";
import { buyCount, buyNames, consensusLabel, consensusZone, presetSignals } from "@/lib/consensus";
import { deriveGuidance, isPremiumHigh } from "@/lib/guidance";
import { highConfidenceBuy3m } from "@/lib/fusion";
import type { Evidence } from "@/lib/evidence";
import { isGoldMarketClosed, timeAgo, vnStamp } from "@/lib/freshness";
import { formatBuildInfo } from "@/lib/version";
import { createAsOfEngine, verdictFor, DCA_PHASE_LABEL } from "@/lib/as-of";
import { qtyForPhase, isCrashDisplayMode } from "@/lib/bear-dca";
import { bottomTierOf, BOTTOM_TIER_LABEL, TIER_CLASS, type BottomTier } from "@/lib/bottom-tier";
import { VN_ROUND_TRIP, spreadBadge } from "@/lib/vn-gold";
import {
  compositeScore,
  zoneOf,
  ZONE_LABELS,
  CRITERION_LABELS,
  BOTTOM_CONFIG,
  DEFAULT_WEIGHTS,
  PRESETS,
  type BearDcaAnalysis,
  type BearDcaHealth,
  type BearDownsideAnalysis,
  type Analysis,
  type Backtest,
  type BottomNow,
  type FusionHealthFile,
  type CriterionKey,
  type CriterionResult,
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
const fmtSigned = (v: number | null) => (v !== null && v > 0 ? "+" : "") + fmtNum(v);
/** "YYYY-MM-DD" → "DD/MM"; trả nguyên chuỗi nếu không đúng dạng */
const fmtDayMonth = (iso: string | null | undefined) => {
  const p = iso?.split("-");
  return p && p.length === 3 ? `${p[2]}/${p[1]}` : (iso ?? "—");
};

function scoreChip(score: number) {
  const cls = score > 0 ? "chip buy" : score < 0 ? "chip sell" : "chip neutral";
  const txt = score > 0 ? `+${fmtNum(score)}` : fmtNum(score);
  return <span className={cls}>{txt}</span>;
}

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
  bearDownside,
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
  bearDownside: BearDownsideAnalysis;
  bearDownsideHealth?: BdoHealth | null;
  vnRows: VnGoldEntry[];
  ringRows: RingGoldDay[];
}) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const weights = settings.weights;
  const preset = PRESETS.find((p) => p.id === settings.presetId) ?? null;
  const presetHealth = preset
    ? health.items.find((i) => i.presetId === preset.id) ?? null
    : null;
  // Sức khỏe của chế độ đồng thuận = sức khỏe từng preset thành viên (không có
  // monitor riêng — phép đếm k/3 không có claim riêng để giám sát).
  const degradedPresetLabels = health.items
    .filter((i) => i.status === "degraded")
    .map((i) => PRESETS.find((p) => p.id === i.presetId)?.label ?? i.presetId);

  useEffect(() => {
    setSettings(loadSettings());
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
  // Hai mục nặng nhất chỉ dựng khi mở lần đầu, rồi giữ nguyên để không mất ngày đang xem.
  const [opened, setOpened] = useState({ outlook: false, time: false });
  useEffect(() => {
    // mục được bấm mở trước khi React kịp gắn vào trang thì onToggle đã lỡ
    const isOpen = (id: string) => document.querySelector(`#${id}[open]`) !== null;
    setOpened((o) => ({ outlook: o.outlook || isOpen("khoi-trienvong"), time: o.time || isOpen("khoi-thoigian") }));
  }, []);
  const markOpened = (k: keyof typeof opened) => (e: { currentTarget: HTMLDetailsElement }) => {
    if (e.currentTarget.open) setOpened((o) => (o[k] ? o : { ...o, [k]: true }));
  };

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
  // Trục verdict chính chỉ còn 3 trạng thái với người mua (gộp 2026-07-04, xem
  // guidance.ts): composite âm sâu KHÔNG hiện "VÙNG BÁN" nữa — nó chưa từng được
  // kiểm chứng làm cổng mua/bán, chỉ còn là ngữ cảnh gió ngược + tham khảo người bán.
  const verdictLabel = consensusMode
    ? consensusK >= 1
      ? consensusLabel(consensusK)
      : isSellZone
        ? "TRUNG LẬP (GIÓ NGƯỢC)"
        : "CHƯA CÓ TÍN HIỆU MUA"
    : preset && !isBuyZone
      ? "CHƯA CÓ TÍN HIỆU MUA"
      : isSellZone
        ? "TRUNG LẬP (GIÓ NGƯỢC)"
        : ZONE_LABELS[zone];

  // Gợi ý hành động: kết hợp điểm mua (zone) + săn đáy + chênh lệch VN. Chỉ đọc.
  const cycleVerified = !BOTTOM_CONFIG.cycle.provisional && bottom.cycle.n >= 10;
  // Tầng "độ tin cao" 3m: bồi evidence khi composite-buy ∧ vùng đáy (cycleBin==3,
  // điểm đáy hiện tại — KHÁC với prob≥60 của guidance "strong") + verified + monitor
  // không báo thoái hóa. Đồng hành với verdict, không phải tập con chặt của "strong".
  const fusionDegraded = fusionHealth.item.status === "degraded";
  const fusionEv = evidence.fusion;
  // Engine as-of của cả trang — cùng nguồn với TimeMachine (task 4 nối ra các khối)
  const engine = useMemo(
    () => createAsOfEngine(points, { preset, weights, consensusMode, fusionDegraded }),
    [points, preset, weights, consensusMode, fusionDegraded]
  );
  const [selIdx, setSelIdx] = useState<number | null>(null);
  // As-of của cả trang: chọn 1 ngày trên PriceChart ⇒ mọi khối lật sang ngày đó (task 4).
  // null = live (hôm nay) — mọi nhánh `asOf ? ... : ...` bên dưới PHẢI giữ y hệt nhánh live cũ.
  const asOf = useMemo(() => (selIdx === null ? null : engine.day(selIdx)), [engine, selIdx]);
  const vnByDate = useMemo(() => new Map(vnRows.map((r) => [r.date, r])), [vnRows]);
  const asOfVn = asOf ? (vnByDate.get(asOf.point.date) ?? null) : null;
  const todayVn = new Date(nowMs + 7 * 3600_000).toISOString().slice(0, 10);
  const selectedDate = asOf ? asOf.point.date : todayVn;
  const isTimeMachine = asOf !== null;
  const selectedQuote = ringQuoteAt(
    ringRows,
    settings.ringBrand,
    selectedDate,
    isTimeMachine
  );
  const quoteDate = selectedQuote
    ? new Date(Date.parse(selectedQuote.fetchedAt) + 7 * 3600_000)
        .toISOString()
        .slice(0, 10)
    : null;
  const isStale = !isTimeMachine && quoteDate !== null && quoteDate < todayVn;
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
    const fmt1 = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
    const signedC = `${composite > 0 ? "+" : ""}${fmt1(composite)}`;
    // Chế độ đồng thuận: câu "Điểm mua" nói theo trục thật (k/3 preset), không nói
    // theo radar composite — radar chỉ là ngữ cảnh, không phải cò súng.
    const scoreReason = consensusMode
      ? consensusK >= 1
        ? `Điểm mua: ${consensusK}/3 preset kỳ hạn đang báo MUA (${buyNames(presetSigs).join(", ")}).`
        : isSellZone
          ? `Điểm mua: chưa preset nào báo mua; radar âm sâu (${signedC}) — gió ngược ngắn hạn, với người mua tương đương trung tính.`
          : `Điểm mua: chưa preset nào trong vùng mua (radar ${signedC}).`
      : undefined;
    return deriveGuidance({
      zone,
      composite,
      bottom: {
        high: cycleVerified && cycleTier === "high",
        verified: cycleVerified,
        label: `Săn đáy: chu kỳ ${BOTTOM_TIER_LABEL[cycleTier].toLowerCase()}, sóng ${BOTTOM_TIER_LABEL[swingTier].toLowerCase()}${bottomCrashMode ? " (đang sụp nhanh — đã hạ một bậc)" : ""}.`,
      },
      premiumPct: analysis.prices.premiumPct,
      premiumP80: analysis.premiumPercentiles?.p80 ?? null,
      scoreReason,
    });
  }, [zone, composite, cycleTier, swingTier, bottomCrashMode, cycleVerified, analysis, consensusMode, consensusK, isSellZone, presetSigs]);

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

  const clock = new Date(nowMs).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });

  const st = analysis.sourceTimes;
  const worldAge = st ? timeAgo(st.world, nowMs) : null;
  const vnGoldAge = st ? timeAgo(st.vnGold, nowMs) : null;
  const vnDateLabel = fmtDayMonth(analysis.dataDate);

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
  const answerRows: AnswerRow[] = [
    consensusMode
      ? { label: "Tín hiệu mua 1, 3, 6 tháng", value: `${asOf ? asOf.kDay : consensusK}/3 báo mua` }
      : preset
        ? { label: `Điểm ${preset.label.toLowerCase()}`, value: `${fmtSigned(shownComposite)}, cần +${preset.buyThreshold}` }
        : { label: "Điểm theo trọng số của bạn", value: `${fmtSigned(shownComposite)}, chưa kiểm chứng` },
    {
      label: "Khả năng gần đáy",
      value: bottomKnown
        ? BOTTOM_TIER_LABEL[asOf ? asOf.cycleTier : cycleTier].toLowerCase() + (crashing ? ", giá đang sụp nhanh" : "")
        : "chưa đủ dữ liệu",
    },
    {
      label: "SJC so với thế giới",
      value:
        shownPremium === null
          ? "chưa có dữ liệu"
          : `${shownPremium < 0 ? "rẻ" : "đắt"} hơn ${fmtNum(Math.abs(shownPremium))}%` +
            (!asOf && premiumHigh ? ", nhiều hơn thường lệ" : ""),
    },
  ];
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
  const openBlock = (id: string) => {
    const el = document.getElementById(id) as HTMLDetailsElement | null;
    if (el) {
      el.open = true;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <main className={`wrap${asOf ? " asof-mode" : ""}`}>
      <header className="top">
        <h1>
          Vùng<span className="gold">Vàng</span>
        </h1>
        <button className="iconbtn" onClick={() => setSheetOpen(true)} aria-label={`Thiết lập, đang xem: ${fabLabel(preset, customized)}`}>
          ⚙ {fabLabel(preset, customized)}
        </button>
      </header>

      <p className={`freshness-top${isSiteStale ? " warn" : ""}`}>
        {isSiteStale && "⚠ "}Cập nhật {freshnessFallback}
        {overallAge ? ` (${overallAge})` : ""}
        {isSiteStale && ". Kết luận bên dưới chưa tính giá mới."}
      </p>

      {analysis.stale && (
        <div className="banner warn">
          ⚠ Dữ liệu giá vàng VN cũ {analysis.staleDays} ngày — nguồn giá đang gián đoạn.
        </div>
      )}
      {analysis.warnings.map((w, i) => (
        <div key={i} className="banner info">
          {w}
        </div>
      ))}
      {presetHealth?.status === "degraded" && (
        <div className="banner warn">
          ⚠ Preset {preset!.label} đang mất phong độ trên dữ liệu mới (kiểm tra tự động mỗi
          cron) — cân nhắc dùng cấu hình mặc định hoặc chờ tuyển lại preset.
        </div>
      )}
      {consensusMode && degradedPresetLabels.length > 0 && (
        <div className="banner warn">
          ⚠ Preset {degradedPresetLabels.join(", ")} đang mất phong độ trên dữ liệu mới —
          phép đếm k/3 preset vẫn tính nó, đọc kèm cảnh báo này (sức khỏe đồng thuận = sức
          khỏe preset tệ nhất).
        </div>
      )}

      <AnswerCard
        asOfDate={asOf ? fmtAsOfDate(asOf.point.date) : null}
        onBackToToday={() => setSelIdx(null)}
        guidance={shownGuidance}
        verdictNote={(asOf ? asOf.highConf : highConf) ? "có kiểm chứng riêng ở kỳ 3 tháng" : undefined}
        monthLabel={asOf ? "Mua đều tháng đó" : "Mua đều tháng này"}
        monthAmount={`≈${fmtNum(monthChi, 2)} chỉ`}
        monthNote={
          `${shownDca.mult === 1 ? "như mọi tháng" : `×${fmtNum(shownDca.mult, 2)} mức thường`}` +
          (monthCost !== null ? `, khoảng ${fmtMoney(Math.round(monthCost / 100_000) * 100_000)} theo giá nhẫn` : "")
        }
        monthTone={shownDca.mult >= 1 ? "buy" : shownDca.mult >= 0.75 ? "neutral" : "sell"}
        rows={answerRows}
        stale={!asOf && (isSiteStale || analysis.stale)}
        onOpenSignals={() => openBlock("khoi-mua")}
        onOpenMonthly={() => openBlock("khoi-gom")}
      >
        {(shownGuidance.tone === "buy" ? shownDca.mult < 1 : shownDca.mult > 1) && (
          <p>
            Hai ô có thể ngược nhau: ô trái nhìn 1 đến 6 tháng tới, ô phải giữ giá vốn cho người mua đều nhiều năm.
          </p>
        )}
        {asOf && <p>Với ngày đã qua, lời khuyên này chưa tính chênh lệch SJC với thế giới.</p>}
        {shownGuidance.tone !== "buy" && (
          <p>
            Nếu bạn cần <b>bán</b> trong khoảng 1 tháng: đo 15 năm giá thế giới cho thấy bán gần cuối hạn hoặc lúc
            giá bứt mạnh được giá hơn bán ngay.
            {!asOf && premiumHigh && " SJC đang đắt hơn thế giới nhiều hơn thường lệ, nhưng chênh cao để bán chưa đủ dữ liệu kiểm chứng."}
          </p>
        )}
      </AnswerCard>

      <PriceBlock
        asOfDate={asOf ? fmtAsOfDate(asOf.point.date) : null}
        sjcBuy={asOf ? null : analysis.prices.sjcBuy}
        sjcSell={asOf ? (asOfVn?.sjcSell ?? null) : analysis.prices.sjcSell}
        spread={!asOf && spread ? { ...spread, medianPct: VN_ROUND_TRIP.spreadMedianPct } : null}
        brand={settings.ringBrand}
        onBrandChange={(b) => {
          const next = { ...settings, ringBrand: b };
          setSettings(next);
          saveSettings(next);
        }}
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

      {/* ── Bottom sheet: preset + trọng số gom 1 chỗ ── */}
      <SettingsSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        criteria={analysis.criteria}
        weights={weights}
        preset={preset}
        customized={customized}
        health={health}
        evidence={evidence}
        composite={composite}
        zone={zone}
        verdictLabel={verdictLabel}
        applyPreset={applyPreset}
        setWeight={setWeight}
      />

      {/* ── CHART CHÍNH — chạm một ngày thì cả trang lật sang ngày đó ── */}
      {historyOld}
      {timeline ? (
        <PriceChart
          points={points}
          vnRows={vnRows}
          selectedIdx={selIdx}
          onSelect={setSelIdx}
          buyDots={engine.signalIdxs}
          bottomDots={engine.bottomStarts}
        />
      ) : (
        <section className="card pc-wait">{historyWait}</section>
      )}

      {/* ── AS-OF BAR: hiện khi đang xem 1 ngày quá khứ trên chart (task 4) ── */}
      {asOf && (
        <div className="asof-bar">
          <button className="iconbtn small-btn" onClick={() => setSelIdx(null)}>
            ← Hôm nay
          </button>
          <b>{fmtAsOfDate(asOf.point.date)}</b>
          <b className={asOf.guidance.tone}>{LEVEL_TAG[asOf.guidance.level]}</b>
          <span className="asof-rets">
            {(["21", "63", "126"] as const).map((h) => {
              const ret = asOf!.point.returns[h];
              const v = verdictFor(asOf!.zone, ret, h);
              return (
                <span key={h} className="small">
                  {h === "21" ? "1T" : h === "63" ? "3T" : "6T"}:{" "}
                  <b className={ret === null ? "muted" : ret >= 0 ? "buy" : "sell"}>
                    {ret === null ? "—" : `${ret >= 0 ? "+" : ""}${fmtNum(ret)}%`}
                  </b>
                  {v === "right" && <span className="buy"> ✓</span>}
                  {v === "wrong" && <span className="sell"> ✗</span>}
                </span>
              );
            })}
          </span>
        </div>
      )}

      {/* ── KHỐI 1: Mua bây giờ? (gauge + kiểm chứng đồng thuận/preset + chênh lệch VN−TG) ── */}
      <details className="acc" id="khoi-mua">
        <summary className="acc-sum">
          <span className="acc-sum-text">
            <span className="acc-sum-title">Tín hiệu mua và kiểm chứng</span>
            <span className="acc-sum-meta">điểm từng kỳ hạn, chênh lệch SJC với thế giới</span>
          </span>
          <span className="acc-chev">▸</span>
        </summary>
        <div className="acc-body">
          <div className="gauge">
            <p className="muted">
              {preset ? `Điểm ${preset.label.toLowerCase()}` : "Điểm tổng hợp"}:{" "}
              <b>{fmtSigned(shownComposite)}</b>
              {consensusMode && ", chỉ để tham khảo, không quyết định báo mua"}
            </p>
            <div className="gauge-track">
              <div className="gauge-zero" />
              <div
                className="gauge-needle"
                style={{ left: `${((shownComposite + 100) / 200) * 100}%` }}
              />
            </div>
            <div className="gauge-scale">
              <span>−100 bán</span>
              <span>0</span>
              <span>mua +100</span>
            </div>
          </div>
          {asOf ? (
            <p className="muted">
              Đang xem một ngày quá khứ: thước đo là điểm của ngày đó. Bảng kiểm chứng chỉ có cho hôm nay.
            </p>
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
          {!asOf && highConf && (
            <p>
              Hôm nay kỳ 3 tháng báo mua <b>và</b> giá ở vùng đáy. Trong quá khứ trường hợp này đúng{" "}
              {fmtNum(fusionEv.trainFav)}% (2009–2018) và {fmtNum(fusionEv.testFav)}% (2019–nay), trên{" "}
              {fusionEv.trainClusters} và {fusionEv.testClusters} đợt
              {fusionEv.fullCi
                ? `; khoảng tin cậy 95% cả hai giai đoạn là ${fmtNum(fusionEv.fullCi[0])}–${fmtNum(fusionEv.fullCi[1])}%`
                : ""}
              . Vùng đáy chênh {fmtSigned(fusionEv.orthogonalTrainPt)} điểm % so với chỉ lấy các ngày điểm cao
              nhất. Tỉ lệ sau 2019 lạc quan vì tín hiệu dồn vào một chu kỳ nới lỏng.
            </p>
          )}
          {asOf ? (
            <p className="muted small">
              Biểu đồ chênh lệch SJC với thế giới chỉ có cho hôm nay.
            </p>
          ) : (
            <PremiumChart analysis={analysis} />
          )}
        </div>
      </details>

      {/* ── KHỐI 2: Gom dài hạn? (Vùng tích lũy DCA trước, Săn đáy sau) ── */}
      <details className="acc" id="khoi-gom">
        <summary className="acc-sum">
          <span className="acc-sum-text">
            <span className="acc-sum-title">Mua đều mỗi tháng</span>
            <span className="acc-sum-meta">mức mua theo pha thị trường, vùng đáy</span>
          </span>
          <span className="acc-chev">▸</span>
        </summary>
        {asOf ? (
          <div className="acc-body">
            <div className="muted small">
              <b className={asOf.dca.mult >= 1 ? "buy" : "sell"}>Mức mua tháng đó:</b> pha{" "}
              {DCA_PHASE_LABEL[asOf.dca.phase]} → mỗi đợt ×{asOf.dca.mult}
              {asOf.point.pricePct2y != null &&
                ` · giá percentile ${Math.round(asOf.point.pricePct2y * 100)}% (2 năm)`}
              .
            </div>
          </div>
        ) : (
          <div className="acc-body flat">
            <BearDcaCard
          bearDca={bearDca}
          health={bearDcaHealth}
          baseChi={settings.dcaBaseChi}
          onBaseChiChange={(chi) => {
            const next = { ...settings, dcaBaseChi: chi };
            setSettings(next);
            saveSettings(next);
          }}
        />
          </div>
        )}
        {asOf ? (
          <div className="acc-body">
            <div className="tm-bottom">
              {(
                [
                  ["Đáy chu kỳ", "≈6 tháng", asOf.cycleTier, asOf.cycleProb, asOf.cycleN],
                  ["Đáy sóng", "≈1 tháng", asOf.swingTier, asOf.swingProb, asOf.swingN],
                ] as [string, string, BottomTier, number | null, number][]
              ).map(([t, sub, tier, prob, n]) => (
                <div key={t} className="tm-bottom-item">
                  <span className="muted small">
                    {t} <span className="muted small">{sub}</span>
                  </span>
                  {prob !== null && n >= 10 ? (
                    <span className={`bottom-gauge-pct ${TIER_CLASS[tier]}`}>{BOTTOM_TIER_LABEL[tier]}</span>
                  ) : (
                    <span className="muted small">Chưa đủ dữ liệu kiểm chứng</span>
                  )}
                </div>
              ))}
            </div>
            {asOf.crashDay && (
              <div className="muted small">
                ⚠ Đang sụp nhanh — đã hạ một bậc.
              </div>
            )}
          </div>
        ) : (
          <div className="acc-body flat">
            <BottomGauges bottom={bottom} crashMode={bottomCrashMode} />
          </div>
        )}
      </details>

      {/* ── KHỐI 3: Triển vọng 1/3/6 tháng tới (rủi ro & kết cục) ── */}
      <details className="acc" id="khoi-trienvong" onToggle={markOpened("outlook")}>
        <summary className="acc-sum">
          <span className="acc-sum-text">
            <span className="acc-sum-title">Triển vọng 1/3/6 tháng tới</span>
            <span className="acc-sum-meta">rủi ro &amp; kết cục lịch sử</span>
          </span>
          <span className="acc-chev">▸</span>
        </summary>
        <div className="acc-body flat">
          {historyOld}
          {!timeline && historyWait}
          {timeline && opened.outlook && (
            <BearDownsideCard bd={bearDownside} timeline={timeline} asOfIdx={selIdx} health={bearDownsideHealth} />
          )}
        </div>
      </details>

      {/* ── KHỐI 4: Chi tiết & kiểm chứng (4 tiêu chí + backtest + giá phụ + nguồn dữ liệu) ── */}
      <details className="acc" id="khoi-chitiet">
        <summary className="acc-sum">
          <span className="acc-sum-text">
            <span className="acc-sum-title">Chi tiết &amp; kiểm chứng</span>
            <span className="acc-sum-meta">4 tiêu chí · backtest · nguồn dữ liệu</span>
          </span>
          <span className="acc-chev">▸</span>
        </summary>
        <div className="acc-body">
          {asOf ? (
            <>
              <div className="tm-scores">
                {/* port TimeMachine.tsx tm-scores — chỉ 4 nhóm tiêu chí, sub-signal vĩ mô
                    (dxy/fed/yield10y, v4) không có nhãn nhóm riêng */}
                {(Object.keys(asOf.point.scores) as CriterionKey[])
                  .filter((k) => CRITERION_LABELS[k] !== undefined)
                  .map((k) => (
                    <span key={k} className="tm-score">
                      {CRITERION_LABELS[k].split(" (")[0]}:{" "}
                      <b className={asOf.point.scores[k]! > 0 ? "buy" : asOf.point.scores[k]! < 0 ? "sell" : "neutral"}>
                        {asOf.point.scores[k]! > 0 ? "+" : ""}
                        {fmtNum(asOf.point.scores[k]!, 2)}
                      </b>
                    </span>
                  ))}
              </div>
              <p className="muted small">
                Ngày đã qua chỉ còn điểm số. Lời giải thích từng tiêu chí chỉ có cho hôm nay.
              </p>
            </>
          ) : (
            analysis.criteria.map((c: CriterionResult) => (
              <section key={c.key} className="card">
                <div className="card-head">
                  <h2>{c.label}</h2>
                  <div className="card-score">
                    {scoreChip(Math.round(c.score * 10) / 10)}
                    <span className="muted"> trọng số {Math.round(weights[c.key] * 100)}%</span>
                  </div>
                </div>
                {c.provisional && (
                  <div className="banner info small">
                    Đang dùng ngưỡng tham chiếu — dữ liệu chênh lệch tự thu thập mới{" "}
                    {analysis.vnHistoryDays} ngày, cần ≥ 90 ngày để so theo lịch sử thật.
                  </div>
                )}
                <ul className="signals">
                  {c.signals.map((s) => (
                    <li key={s.id} className={s.available ? "" : "muted"}>
                      {scoreChip(s.score)}
                      <div>
                        <div className="sig-label">{s.label}</div>
                        <div className="sig-expl">{s.explanation}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          <p className="muted small">
            Bảng dưới kiểm chứng <b>điểm tổng hợp theo trọng số mặc định</b>, chỉ để tham khảo: tín hiệu mua
            1, 3, 6 tháng và trọng số bạn tự chỉnh không dùng bảng này. {backtest.note} Giai
            đoạn {backtest.fromDate} → {backtest.toDate},{" "}
            {backtest.observations.toLocaleString("vi-VN")} quan sát.
          </p>
          <div className="bt-table-wrap">
            <table className="bt-table">
              <thead>
                <tr>
                  <th>Tín hiệu</th>
                  <th>Kỳ hạn</th>
                  <th>Số lần</th>
                  <th>Thuận chiều</th>
                  <th>Trung vị</th>
                </tr>
              </thead>
              <tbody>
                {backtest.buckets
                  .filter((b) => b.count > 0)
                  .map((b) => (
                    <tr
                      key={`${b.zone}-${b.horizonDays}`}
                    >
                      <td className={zoneClass(b.zone)}>{ZONE_LABELS[b.zone]}</td>
                      <td>{b.horizonDays === 21 ? "1 tháng" : b.horizonDays === 63 ? "3 tháng" : "6 tháng"}</td>
                      <td>{b.count}</td>
                      <td>{b.pctFavorable === null ? "—" : `${fmtNum(b.pctFavorable)}%`}</td>
                      <td>
                        {b.medianReturnPct === null
                          ? "—"
                          : `${b.medianReturnPct >= 0 ? "+" : ""}${fmtNum(b.medianReturnPct)}%`}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="acc-prices">
            <div className="price-item">
              <span>XAU/USD</span>
              <b>${fmtNum(analysis.prices.xauUsd, 0)}</b>
            </div>
            <div className="price-item">
              <span>USD/VND</span>
              <b>{fmtNum(analysis.prices.usdVnd, 0)}</b>
            </div>
          </div>
          <div className="freshness">
            {mounted ? (
              <>
                <div>Bây giờ: {clock} (giờ VN)</div>
                {st ? (
                  <div className="freshness-sources">
                    Số liệu thế giới (phiên gần nhất):{" "}
                    {worldAge ?? "không có dữ liệu"}
                    {" · "}
                    Giá SJC: ngày {vnDateLabel}
                    {vnGoldAge ? ` (${vnGoldAge})` : ""}
                  </div>
                ) : (
                  <div className="freshness-sources">Cập nhật: {freshnessFallback} (giờ VN)</div>
                )}
              </>
            ) : (
              <div className="freshness-sources">Cập nhật: {freshnessFallback} (giờ VN)</div>
            )}
            {mounted && isGoldMarketClosed(nowMs) && (
              <div className="freshness-note muted">
                Thị trường vàng thế giới nghỉ cuối tuần — đây là phiên gần nhất, không phải dữ liệu cũ.
              </div>
            )}
          </div>
        </div>
      </details>

      {/* ── ACCORDION: Máy thời gian ── */}
      <details className="acc" id="khoi-thoigian" onToggle={markOpened("time")}>
        <summary className="acc-sum">
          <span className="acc-sum-text">
            <span className="acc-sum-title">Máy thời gian</span>
            <span className="acc-sum-meta">tua lại lịch sử</span>
          </span>
          <span className="acc-chev">▸</span>
        </summary>
        <div className="acc-body flat">
          {historyOld}
          {!timeline && historyWait}
          {timeline && opened.time && (
            <TimeMachine
              timeline={timeline}
              vnRows={vnRows}
              weights={weights}
              preset={preset}
              consensusMode={consensusMode}
              fusionDegraded={fusionDegraded}
              fusionEv={fusionEv}
            />
          )}
        </div>
      </details>

      <footer className="disclaimer">
        Công cụ hỗ trợ quyết định dựa trên thống kê quá khứ — không phải khuyến nghị đầu tư,
        không đảm bảo kết quả tương lai. Quyết định và rủi ro thuộc về bạn.
        <div className="build-info">{formatBuildInfo()}</div>
      </footer>
    </main>
  );
}
