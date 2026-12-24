/**
 * Gửi Telegram khi preset chuyển TRẠNG THÁI vào/ra vùng mua (chống spam:
 * chỉ báo lúc chuyển, không lặp lại mỗi cron). Chạy sau run.ts trong CI.
 *
 * Cần env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (GitHub secrets).
 * Không có env -> thoát êm (tính năng tùy chọn).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  zoneOf,
  PRESETS,
  ZONE_LABELS,
  type Analysis,
  type Preset,
  type PresetHealthFile,
  type Timeline,
  type Zone,
} from "../src/lib/types";
import { presetSignals } from "../src/lib/consensus";
import { presetEvidence } from "../src/lib/evidence";
import { dataQualityTransitions } from "../src/lib/data-quality";
import type { AuvnSummary } from "../src/lib/summary";
import type { BdoHealth } from "../src/lib/bear-downside-view";

const DATA_DIR = join(process.cwd(), "public", "data");
const STATE_FILE = join(DATA_DIR, "notify-state.json");

function isBuy(zone: Zone): boolean {
  return zone === "buy" || zone === "strong-buy";
}

async function sendTelegram(token: string, chatId: string, text: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
      signal: AbortSignal.timeout(20000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** " Lịch sử tín hiệu này đúng X%…" — chuỗi rỗng khi không tính được: thiếu một con số không
 *  được làm hỏng cả lượt cảnh báo. */
function historyNote(p: Preset): string {
  try {
    const { points }: Timeline = JSON.parse(readFileSync(join(DATA_DIR, "timeline.json"), "utf8"));
    const { testFav } = presetEvidence(points, p);
    return testFav === null ? "" : ` Lịch sử tín hiệu này đúng ${testFav}% từ 2019 tới nay.`;
  } catch {
    return "";
  }
}

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.log("notify: thiếu TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID — bỏ qua.");
    return;
  }

  const analysis: Analysis = JSON.parse(
    readFileSync(join(DATA_DIR, "analysis.json"), "utf8")
  );

  let state: Record<string, string> = {};
  if (existsSync(STATE_FILE)) {
    try {
      state = JSON.parse(readFileSync(STATE_FILE, "utf8"));
    } catch {}
  }

  const lines: string[] = [];
  const newState: Record<string, string> = {};

  // v4: preset chấm bằng presetComposite qua presetSignals (sub-signal vĩ mô trọng số
  // riêng) — compositeScore(p.weights) sẽ rụng vĩ mô vì weights v4 có macro=0.
  for (const { preset: p, composite } of presetSignals(analysis.criteria)) {
    const zone = zoneOf(composite, p.buyThreshold);
    newState[p.id] = zone;
    const prev = (state[p.id] as Zone) ?? "neutral";
    if (isBuy(zone) && !isBuy(prev as Zone)) {
      lines.push(
        `🟢 <b>${p.label}</b>: vào ${ZONE_LABELS[zone]} (điểm ${composite >= 0 ? "+" : ""}${composite}).${historyNote(p)}`
      );
    } else if (!isBuy(zone) && isBuy(prev as Zone)) {
      lines.push(`⚪ <b>${p.label}</b>: rời vùng mua (điểm ${composite >= 0 ? "+" : ""}${composite}).`);
    }
  }

  // cảnh báo preset thoái hóa (chỉ khi chuyển trạng thái)
  const healthFile = join(DATA_DIR, "preset-health.json");
  if (existsSync(healthFile)) {
    try {
      const health: PresetHealthFile = JSON.parse(readFileSync(healthFile, "utf8"));
      for (const item of health.items) {
        const key = `health:${item.presetId}`;
        newState[key] = item.status;
        if (item.status === "degraded" && state[key] !== "degraded") {
          const p = PRESETS.find((q) => q.id === item.presetId);
          lines.push(
            `🟠 Preset <b>${p?.label ?? item.presetId}</b> đang mất phong độ trên dữ liệu mới ` +
              `(lợi thế ${item.minExcessNowPt ?? "—"}pt, 2 năm gần nhất ${item.recentFavPct ?? "—"}% vs baseline ${item.recentBaselinePct ?? "—"}%).`
          );
        }
      }
    } catch {}
  }

  // Dải Triển vọng trượt so với thực tế 2 năm gần — chỉ báo lúc CHUYỂN sang degraded.
  const bdoFile = join(DATA_DIR, "bear-downside-health.json");
  if (existsSync(bdoFile)) {
    try {
      const bdo: BdoHealth = JSON.parse(readFileSync(bdoFile, "utf8"));
      const HLBL: Record<string, string> = { "21": "1T", "63": "3T", "126": "6T" };
      for (const it of bdo.items) {
        const key = `bdo-health:${it.H}`;
        newState[key] = it.status;
        if (it.status === "degraded" && state[key] !== "degraded") {
          lines.push(
            `🟠 Triển vọng <b>${HLBL[it.H]}</b> đang trượt: 2 năm gần ${it.endIn50}% kết cục nằm trong dải (kỳ vọng ~50%), ` +
              `${it.dipBeyond10}% đáy thủng mức hiếm gặp (kỳ vọng ~10%) — đọc thận trọng.`
          );
        }
      }
    } catch {}
  }

  // Ngữ cảnh gió ngược theo radar mặc định (chỉ khi chuyển trạng thái). Từ 2026-07-05
  // trục verdict Toàn cảnh là đồng thuận preset (đã báo per-preset ở trên); radar ≤ −40
  // chỉ còn là ngữ cảnh — framing khớp guidance "headwind" (không còn "BỚT MUA").
  const defaultZone = analysis.zone;
  newState["default"] = defaultZone;
  const prevDefault = state["default"] ?? "neutral";
  const isSell = (z: string) => z === "sell" || z === "strong-sell";
  if (isSell(defaultZone) && !isSell(prevDefault)) {
    lines.push(
      `🟡 Radar toàn cảnh âm sâu (điểm ${analysis.composite}) — gió ngược ngắn hạn: giá 1 tháng tới thường đi ngang/giảm nhẹ, không cần vội đuổi giá. ` +
        `KHÔNG phải tín hiệu bán (kết cục 6 tháng phụ thuộc thị trường — sai gần 100% trong năm bull); với người mua tương đương trung tính.`
    );
  }

  // Dữ liệu đầu vào cũ/mất — chỉ báo lúc CHUYỂN trạng thái (cron mỗi giờ). Cùng ngưỡng
  // MAX_AGE_DAYS với summary.json.dataQuality mà Hermes đọc. Nhẫn từng null 25 ngày
  // (2026-09-28..10-22) không ai biết vì cảnh báo chỉ nằm trong analysis.json.
  const summaryFile = join(DATA_DIR, "summary.json");
  if (existsSync(summaryFile)) {
    try {
      const summary: AuvnSummary = JSON.parse(readFileSync(summaryFile, "utf8"));
      if (summary.dataQuality) {
        const t = dataQualityTransitions(state, summary.dataQuality);
        lines.push(...t.lines);
        Object.assign(newState, t.state);
      }
    } catch {}
  }

  writeFileSync(STATE_FILE, JSON.stringify(newState, null, 1));

  if (lines.length === 0) {
    console.log("notify: không có chuyển trạng thái — không gửi.");
    return;
  }

  const sjc = analysis.prices.sjcSell;
  const header =
    `<b>VùngVàng</b> ${analysis.dataDate}\n` +
    `SJC ${sjc ? (sjc / 1_000_000).toFixed(1) + "tr" : "—"} · ` +
    `XAU $${analysis.prices.xauUsd?.toFixed(0) ?? "—"} · ` +
    `chênh ${analysis.prices.premiumPct ?? "—"}%\n\n`;
  const ok = await sendTelegram(token, chatId, header + lines.join("\n"));
  console.log(ok ? `notify: đã gửi ${lines.length} cảnh báo.` : "notify: gửi Telegram THẤT BẠI.");
}

main().catch((e) => {
  // không làm fail cron vì lỗi thông báo
  console.error("notify error:", e);
});
