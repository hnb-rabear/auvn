# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Each rule here is the rule, one reason, and a link. The full story and the tables live in the linked doc. When you change a rule, change both.

## Project

**Gold buy/sell zone advisor** — a free PWA that helps the user (Vietnamese, buys physical SJC/ring gold) decide when to buy or sell. It is NOT a price tracker: it scores buy/sell zones across several criteria and shows how often each signal was right in a backtest. No prediction claims, decision support only.

Original design: `docs/superpowers/specs/2026-06-11-gold-zone-advisor-design.md`. Preset method and evidence: `docs/presets.md` (keep its tables in sync with `PRESETS` in `src/lib/types.ts`). The user communicates in Vietnamese; UI text is Vietnamese.

### Commands

| Command | What it does |
| --- | --- |
| `npm run collect` | fetch + analyze + backtest, writes `public/data/` (production data: run it in a scratch copy, not for a test) |
| `npm test`, `npm run build` | tests, static export |
| `npx tsx scripts/monitor-presets.ts`, `scripts/monitor-fusion.ts` | health of presets / fusion |
| `npx tsx scripts/check-modes.ts` | composites of every mode, for UI debugging |
| `npx tsx scripts/backfill-vn.ts` | CafeF history import, gap-filling, idempotent; also called by `scripts/sync-vn-gold.ts` on a schedule |

Never import or run `scripts/notify.ts` to look at it: it sends Telegram messages when a token is set.

Studies (`scripts/<name>.ts`): `presets-study`, `factor-study`, `factor-study-momentum-offline`, `premium-buy-study`, `single-factor-study`, `horizon-study`, `optimize-study`, `consensus-study`, `fusion-study`, `macro-decomp-study`, `bottom-study`, `bottom-ml-study`, `accumulation-study`, `gomrai-study`, plus those named in "Closed ideas" below.

## Agreed architecture (Approach A — do not silently change)

All analysis runs at data-collection time, not at page load. The Git repo is the database.

- **GitHub Actions cron (hourly, minute :23; GitHub really runs it 5–7 times a day):** fetch prices → scoring → backtest → commit JSON under `public/data/` → deploy to GitHub Pages.
- **Static PWA:** reads precomputed `public/data/*.json` only. No external API calls from the browser (CORS), no server, no paid service.
- **What the page embeds:** every prop of `src/app/page.tsx` is written into `index.html`. Keep it to what the first screen needs. `timeline.json` (3 MB) is used at build time for evidence and fetched by the browser after the first screen.
- Stack: Next.js + TypeScript, static export.
- Cron failure must never blank the app: keep the last data and show how old it is.
- `npm test` in the workflow runs AFTER the data commit and the deploy, so a red test never costs a day of VN data. Never move it before them.

### Data sources (all free, each needs a fallback)

Details, measurements and incidents: `docs/data-sources.md`.

| Data | Primary | Rules |
| --- | --- | --- |
| SJC / ring gold | BTMC public API over **HTTPS** (quotes **VND/chỉ**, normalize ×10); cafef (SJC only) | BTMC is the ONLY ring source and is blocked from the Actions IP range, so the home device runs `scripts/sync-vn-gold.ts` (Windows Task Scheduler / Android Termux). Do not add more remote fallbacks: the block is per IP range, not per source. A missed day of ring price is lost for good |
| XAU/USD, DXY | Yahoo `GC=F`, `DX-Y.NYB` | Fetch from the FIXED `period1` 2006-09-25, never `range=20y`: a sliding window re-phases every STEP grid and changes past results. Yahoo can still revise old values; `scripts/run.ts` warns at ≥5 past bars moving >0.5%. `GC=F` is futures (basis 0–0.9%). DXY has a merged cache `public/data/history/dxy.json` |
| USD/VND | Vietcombank (`fetchVcbUsdVndAt` for any past date) | Vietcombank is the SINGLE source of truth (owner decision 2026-09-25): the rate is in the premium's denominator, so mixing sources makes rows incomparable. Same-day rate is WRITE-ONCE in both `run.ts` and `backfill-vn.ts`. Only a measured rate is written (`rateOfDay`): after a failed fetch the column stays null and the premium uses the last known rate. Migrated once by `scripts/migrate-usdvnd-vcb.ts` |
| Fed rates | FRED `FEDFUNDS` CSV, then cache `public/data/history/fed-funds.json`, then NY Fed EFFR (`fetchEffrTail`) | Labels are shifted to the AVAILABILITY date, see "FEDFUNDS" below. Never overwrite the cache with a shorter response |
| US 10y yield | Yahoo `^TNX` (nominal; all evidence uses it) | Cache `public/data/history/yield10y.json` is MERGED by date (`mergeBars`), never replaced. FRED DFII10 (real yield) only when there is no cache |

- `normalizeVnd()` tries ×1/×10/×1000/×10000 and keeps the value between 50 and 600M VND/lượng. Update the band if gold ever leaves it.
- **VN premium is date-only and derived (do not freeze it again):** `premiumPct(D)` uses the last GC=F close dated BEFORE VN day D (`closeBefore`, `src/lib/premium.ts`). `run.ts` re-derives every row (`rederivePremiums`), only from `yahoo:GC=F`. `backfill-vn.ts` must NOT re-derive history: two writers rewriting all rows means mass rebase conflicts. Raw columns (SJC, ring, usdVnd) are write-once.
- **Data-quality limits** live in ONE constant, `MAX_AGE_DAYS` (`src/lib/data-quality.ts`), shared by `summary.json.dataQuality`, the page warnings (`dataWarnings`) and the Telegram alert. Ages count from the VN calendar date of the run (`analysis.runDate`), not from `dataDate`.

## Scoring engine (core domain logic)

Each criterion = several sub-signals scored **−2..+2** (negative = sell-leaning) with a Vietnamese explanation. Default weights, user-adjustable:

1. **XAU/USD technicals (35%)** — RSI(14) daily+weekly, MA50/MA200, 52-week range, 6-month support/resistance
2. **VN–world premium (25%)** — SJC vs converted world price (percentile), SJC bid-ask width, ring-vs-bar anomaly
3. **Macro (20%)** — DXY vs MA50 + 1-month trend, Fed direction, 10y yield, USD/VND pace
4. **Historical stats (20%)** — percentile vs 1y/3y, monthly seasonality, 30-day volatility

Composite: weighted sum normalized to −100..+100. `zoneOf`: ≥+40 buy (≥+70 strong), ≤−40 sell (≤−70 strong), else neutral.

### Presets and consensus (`docs/presets.md`)

- **Presets are v4.1 (owner-approved, do not revert to v3):** `PRESETS` carry `macroSub`, separate weights for DXY / Fed / yield. Only the 1m preset drops Fed; 3m has `fed: 0.1`, 6m `fed: 0.2`. FED=0 everywhere killed the buy signal across presets.
- **`presetComposite` (`src/lib/types.ts`) is the SINGLE scoring function for presets**: page, past-day view, notify, monitors, studies, evidence. Missing sub keys fold their weight onto the macro score; never drop the macro signal silently.
- **"Toàn cảnh" = preset consensus (do not silently revert):** the default verdict is "k/3 horizon presets signal BUY" (`src/lib/consensus.ts`), not the default-weight composite, which fired 0 buys in 2019–2026. The composite stays only as the "radar" score and the headwind state. The past-day view (tap a day on the chart, `src/lib/as-of.ts`) scores the same axis (chart ≡ card); the newest session shows the live numbers. In the UI this mode is called "Cả 3 kỳ hạn".
- **Claim discipline:** consensus did not beat a same-n placebo. Every evidence number is per preset; never claim "more presets agreeing = more accurate". Any degraded preset shows a banner in the default mode.
- **"MUA độ tin cao" (fusion, `docs/fusion.md`)** is hidden while `fusion-health.json` says `degraded`. `monitor-fusion` ignores a tie with the preset at the 100% ceiling: it cannot beat 100%, so a tie there is not a lost edge.
- **Selection bias is measured, do NOT re-tune to fix it** (`scripts/preset-walkforward-study.ts`): with honest selection only the 1-month preset keeps an edge (+11.3pt); 3m and 6m go negative (−7.0 / −8.0pt) and lose to random configs. Lower the confidence in the numbers; every new grid search reuses the same exploited data.

### Display policies

- **The page answers in sentences (2026-12-25):** first how much to buy this month (Bear DCA), then whether there is a buy signal (presets), then the price. A risk that qualifies the amount (recovery ×1.5, degraded layer) stands right under it, never only inside a closed row. Each row opens its own evidence. "Vì sao" holds only what decides (phase, preset signal); bottom tier, premium and outlook sit under "Bối cảnh", because none of them is a gate. When the two answers point different ways, the page says why.
- **Sell zone is not an action (do not silently revert):** composite ≤ −40 reads as no buy signal, "ngược gió ngắn hạn" (level `headwind`, neutral tone), never "VÙNG BÁN" or "bớt mua" to a buyer. The 6-month outcome flips sign with the regime, which nobody knows in advance. Sell zones stay as seller-side reference only (`docs/sell-zone.md`).
- **Sellers:** the only supported advice is "do not sell at once inside a ~1-month deadline; sell late in it or on a ≥2σ spike". NEVER say "canh đỉnh". Text only, no %.
- **Premium ≥p80 is a COST note, not a buy gate (do not re-add the gate):** waiting for the premium to fall was wrong-signed at H=5 with 40 clusters (`scripts/premium-gate-study.ts`). High premium adds a cost sentence; level and tone stay. `premium-wait` and `dca` stay in the union type but never fire.
- **A shipped gate must clear the same bar as a new one.** Demoting an unproven gate to a note needs no new evidence; removing it entirely does.
- **Displayed evidence numbers are COMPUTED, never pasted:** `computeEvidence()` (`src/lib/evidence.ts`) runs on `timeline.json` at build time. Tests on live data lock structure or wide margins, never a value: pasted constants drifted and kept CI red for 178 runs. Lost edge is reported by the monitors, not by a red test.

## Independent layers (none of them touches the composite or each other)

**Bottom Hunter** (`docs/bottom.md`, `src/lib/bottom.ts`) — near-bottom context in two tiers (cycle / swing), not a buy trigger.
- Show the TIER, never `prob` (`src/lib/bottom-tier.ts`): `prob` is reverse-calibrated at the top (said 60–80%, right 26%); only the rank of the bins holds in both eras. `prob`/`ci`/`calibration` are still published and decide nothing.
- Tier evidence is computed each cron into `bottom.json.tierEvidence`; `bottom-tier.evidence.test.ts` locks the rank, not the numbers.
- **Crash gate** (`isCrashDisplayMode`): Bear DCA phase `acute` OR ≥8% below the 42-session peak demotes `high` to `normal`. Every reader of the tier uses the same gate. It warns; it does not fix.
- `prob` uses recency weights 0.5^(age/504) and its CI the same weights: a bias correction, not a significant accuracy gain. Never present the CI as covering a regime change.

**Bear DCA Advisor** (`docs/bear-dca.md`, `src/lib/bear-dca.ts`) — four phases from drawdown (bull / acute / recovery / grind), each with a purchase multiplier; the user can override the phase. A reaction, not a prediction. The past-day view shows the same number through `bearDcaAt()` (golden-tested ≡ `runBearDca`). `monitorBearDca` scores bear cycles only (≥6 needed) and says degraded only below −0.5pp. `ddChange` positive = drawdown getting deeper, in percentage points per month.

**Bear Downside** (`docs/bear-downside.md`, `src/lib/bear-downside.ts`) — "Triển vọng 1/3/6 tháng tới".
- Always two-sided: worst dip AND end result. A one-sided card misled.
- Distribution is recency-weighted (504), identical in `runBearDownside` and `runBearDownsideHistory`; CIs use the same weights (test: the estimate lies inside its own CI).
- Keep the anti-illusion display: p25→p75 range, prices like `~$3.6k`, `pUp` in tenths, visible regime caveat, measured coverage. Bands need `enoughSamples(n,H)`.
- Storm flag (`stormAt`) and smoke alarm (`monitorBearDownside`) warn; they never change a number.

**Accumulation brake** (`docs/accumulation.md`) — buy less when XAU is dear against its 2-year range. No UI since 2026-07-03, because it contradicted Bear DCA on the same day; engine, JSON and monitor still run. The composite co-gate was dropped (`scripts/accumulation-ablation.ts`).

## Statistics rules (integrity-critical)

- **Confidence % comes only from replaying the engine over ~15 years.** Without enough data the UI says "chưa đủ dữ liệu kiểm chứng". Never invent a number. The VN premium criterion joins a backtest only with ≥6 months of self-collected data.
- **Backtest mirrors the live gating:** macro is computed whenever DXY exists; Fed, yield and USD/VND are optional. Do NOT require all inputs: that stripped half of every preset's signal from history (regression test: "includes the macro criterion when DXY is present but Fed is missing").
- **FEDFUNDS labels are shifted to the next month's start in `fetchFedFunds`:** the monthly average exists only after the month ends, and raw labels leaked up to a month of future data into 34% of the timeline. Locked by `tests/fed-availability.test.ts`; migrated once by `scripts/migrate-fed-availability.ts`; impact in `scripts/fed-lookahead-impact.ts`. Do not re-tune weights to win back the lost margin.
- **Count independent clusters, not days.** Overlapping forward windows make day counts 6–25× too large. A cluster = a fixed H-session block holding at least one signal (`clusterRanges`/`countClusters`). Never merge by gap: that chains 17 years into one cluster.
- **CIs use `clusterBootstrapCiWeighted`** (`src/lib/indicators.ts`): it resamples clusters and returns `null` under 3 clusters. Do not bootstrap an already filtered array, and do not resample random calendar windows until n is reached; both make the CI falsely narrow. Locked by `tests/calendar-bootstrap.test.ts`.
- **Sparse statistics, dense display (do not unify):** buckets and `prob`/`ci`/`n` sample every `STEP` = 3 sessions; `timeline.points`, `signalHistory`, `confirmedBottoms` sample every session so any day can be opened. Golden tests lock that the dense set adds days without moving the statistics.
- **Bar for a new signal:** ablation, both eras (train <2019, test ≥2019), cluster CI, same-n placebo. A marginal pass must be checked on unseen data first: about 940 timing configs are already spent.

## Closed ideas (do not re-open without new data AND re-running the script)

| Idea | Verdict | Evidence |
| --- | --- | --- |
| GPR geopolitical index, VIX | hurts / adds nothing | `scripts/factor-study.ts`, presets.md |
| CFTC COT positioning (buy side) | 1/3 horizons, thin sample | `scripts/cot-study.ts` (needs `COT_DIR`) |
| Breakeven inflation, M2, WTI oil | negative everywhere | `scripts/new-factors-study.ts` |
| Better default composite by grid search | converges to the presets | `scripts/consensus-study.ts` |
| Premium or USD/VND inside presets or Bottom Hunter | NO-GO: too few clusters, double counting. Presets: revisit ~2028-03 (H21), ~2029-02 (H63). H126 and Bottom Hunter: closed (it also breaks walk-forward) | `scripts/premium-gate-study.ts`, presets.md |
| OHLCV range / volume for Bottom Hunter | 0/12 | `scripts/calm-bottom-study.ts`, bottom.md |
| ML instead of the rule-based bottom gate | rejected | `scripts/bottom-ml-study.ts`, bottom.md |
| Statistical crash guard on `prob` | rejected | `scripts/bottom-recency-guard-study.ts`; also `bottom-calibration-study`, `bottom-recency-deep-study` |
| "Gom rải" flag (prob ≥ 60) | 0/528, removed from the UI | `scripts/gomrai-study.ts`, bottom.md |
| Gom rải v3: premium / USD-VND timing, vol-squeeze, XAU–DXY divergence | NO-GO | `scripts/premium-accum-study.ts`, `scripts/volsqueeze-study.ts`, `scripts/divergence-study.ts` |
| Premium as a long-term DCA brake | sample too small, re-run with more VN history | `scripts/premium-brake-study.ts` |
| Ring-vs-bar spread | BLOCKED by data until ~2027-04 (≥6 continuous months; the clock restarts after each gap) | bottom.md |
| Sell-side preset grid; Top Hunter | NO-GO: ≈2 independent Fed cycles | `scripts/sell-preset-study.ts`, `sell-preset-deep-study.ts`, `top-hunter-study.ts`, `top-hunter-deep-study.ts`, sell-zone.md |
| Selling late inside a ~1-month deadline | **GO**, text only | `scripts/sell-timing-study.ts` (also `2`, `3`), sell-zone.md |
| Premium exit for sellers | PRELIMINARY, re-run at ≥36 months of VN data | `scripts/premium-exit-v2-study.ts` |
| Gold/silver ratio, FOMC calendar, trailing-stop exits | closed | `scripts/gsr-sell-study.ts`, `scripts/fomc-sell-study.ts`, `scripts/trail-exit-study.ts` |
| Untested sell side | COT (manual zips), GLD flows; blocked: VN premium seasonality, intraday | sell-zone.md |
| Picking the day inside a month (RSI, Bollinger, z-score, drawdown…) | NO-GO twice; buying now already sits ~0.41 of the window | `scripts/dca-timing-study.ts`, `scripts/dca-zone-study-v2.ts`, `docs/dca-copilot.md`, `docs/dca-zone-v2.md` |
| Best day of the month | none beats session 1, mid-month is worse: **buy at the START of the month**, bear markets included | `scripts/monthday-study.ts`, `scripts/monthday-bear-study.ts` |
| Waiting for Bottom Hunter in bear markets | 0/16 | `scripts/bottom-wait-study.ts` |
| Limit orders and dip-buys inside a month | 0/16 | `scripts/limit-study.ts` |
| Splitting a month's buy into 4 parts | neutral to worse than all on session 1 | `scripts/monthday-study.ts` |
| 12-month horizon on the Bear Downside card | dropped: ~20 independent windows, strongest bull bias | bear-downside.md |
| Bear Downside conditioned on drawdown, composite, zone, MA200 or momentum | rejected (`conditioningWorks=false`) | `scripts/bear-downside-study.ts`, `scripts/bear-downside-conditioning-study.ts` |
| Un-weighting the dip side; shrinking `pUp` | rejected | `scripts/bear-downside-dipside-study.ts`, `scripts/bear-downside-pup-study.ts` |
| Other band constructions (FHS, conformal, recency-252…) | 0/6 beat the card | `scripts/bear-downside-forecast-study.ts`; calibration: `scripts/bear-downside-calibration-study.ts` |
| Bottom Hunter, composite, presets, MA200 or trend for DCA sizing | rejected | bear-dca.md (`bear-*-study.ts`) |

DCA research code: `src/lib/dca-sim.ts`, `src/lib/dca-zone.ts`, `src/lib/dca-window.ts`.

## Conventions

- UI language: Vietnamese, plain words: no preset, percentile, radar, bear/bull, backtest or composite in rendered text. Colours are tokens in `src/app/globals.css`, defined once for dark and once for light; red means a loss or an error only. Signal explanations are user-facing Vietnamese strings, not codes. Say each thing once; readable text is at least 14px (labels drawn on a chart may be smaller).
- Everything must run on free tiers (GitHub Actions, GitHub Pages, FRED). Reject designs requiring paid infrastructure.
- Historical VN gold data is scarce: the daily cron commit IS the accumulation strategy. Protect `public/data/` history, never rewrite it.
