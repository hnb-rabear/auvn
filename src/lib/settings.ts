import type { CriterionKey, Preset } from "./types";
import { DEFAULT_WEIGHTS } from "./types";
import { ringBrand, type RingBrand } from "./ring-gold";

export const SETTINGS_KEY = "au-settings-v2";

export interface Settings {
  weights: Record<CriterionKey, number>;
  presetId: string | null;
  ringBrand: RingBrand;
  /** Lượng mua "bình thường" mỗi tháng (chỉ) — Bear DCA nhân hệ số lên số này. */
  dcaBaseChi: number;
}

export const DEFAULT_SETTINGS: Settings = {
  weights: DEFAULT_WEIGHTS,
  presetId: null,
  ringBrand: "btmc",
  dcaBaseChi: 1,
};

const validChi = (v: unknown): v is number => typeof v === "number" && v >= 0.1 && v <= 100;

/** Số chỉ hợp lệ (0.1..100), ngoài khoảng / không phải số ⇒ mặc định. */
export function dcaBaseChi(v: unknown): number {
  return validChi(v) ? v : DEFAULT_SETTINGS.dcaBaseChi;
}

/** Chữ người dùng gõ → số chỉ; nhận cả "1,5" lẫn "1.5". Không hợp lệ ⇒ null. */
export function parseChi(text: string): number | null {
  const t = text.trim();
  if (!/^\d+([.,]\d{0,2})?$/.test(t)) return null;
  const n = Number(t.replace(",", "."));
  return validChi(n) ? n : null;
}

/** Số chỉ tháng này = mức thường × hệ số, làm tròn 0.05 chỉ (bội số nhỏ nhất tiệm hay bán). */
export function dcaChiThisMonth(base: number, mult: number): number {
  return Math.round(base * mult * 20) / 20;
}

export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const s = JSON.parse(raw);
    for (const k of Object.keys(DEFAULT_WEIGHTS)) {
      if (
        typeof s?.weights?.[k] !== "number" ||
        !Number.isFinite(s.weights[k]) ||
        s.weights[k] < 0
      ) {
        return DEFAULT_SETTINGS;
      }
    }
    return {
      weights: s.weights,
      presetId: typeof s.presetId === "string" ? s.presetId : null,
      ringBrand: ringBrand(s?.ringBrand),
      dcaBaseChi: dcaBaseChi(s?.dcaBaseChi),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Tên kỳ hạn theo số phiên — một chỗ duy nhất cho mọi thẻ. */
export const HORIZON_LABEL: Record<Preset["horizonDays"], string> = { 21: "1 tháng", 63: "3 tháng", 126: "6 tháng" };

/** Nhãn nút thiết lập: kỳ hạn đang chọn > tự chỉnh > cả ba kỳ hạn. */
export function fabLabel(preset: Preset | null, customized: boolean): string {
  if (preset) return `Giữ ${HORIZON_LABEL[preset.horizonDays]}`;
  return customized ? "Tự chỉnh" : "Cả 3 kỳ hạn";
}
