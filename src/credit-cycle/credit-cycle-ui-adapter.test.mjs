import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
  adaptEngineResultToUi,
  adaptResearchSnapshotToUi,
  assertNoHyBbbLeak,
  buildCollectionHealth,
  buildLicenseSafeDataCompleteness,
  buildPreparingSnapshot,
  UI_FEED_STATUS,
} from "./uiAdapter.js"
import { computeCciAt } from "./engine.js"
import { licenseSafeBundleToEngineShape } from "./licenseSafeSnapshotBuilder.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, "../..")

describe("credit-cycle ui adapter", () => {
  it("preparing snapshot has null CCI and no invented scores", () => {
    const dto = buildPreparingSnapshot()
    assert.equal(dto.feedStatus, UI_FEED_STATUS.PREPARING)
    assert.equal(dto.cci, null)
    assert.equal(dto.hold, true)
    assert.ok(assertNoHyBbbLeak(dto))
  })

  it("adapts research snapshot without HY/BBB numbers", async () => {
    const raw = await readFile(
      path.join(root, "vite-project/public/credit-cycle/research-snapshot.json"),
      "utf8",
    )
    const snap = JSON.parse(raw)
    const dto = adaptResearchSnapshotToUi(snap)
    assert.equal(dto.feedStatus, UI_FEED_STATUS.RESEARCH_SNAPSHOT)
    assert.equal(dto.mode, "license_safe")
    assert.equal(dto.cci, 32.7)
    assert.ok(dto.asOf)
    assert.ok(assertNoHyBbbLeak(dto))
    const hy = dto.indicators.find((i) => i.id === "hy")
    assert.equal(hy.licenseRestricted, true)
    assert.equal(hy.value, null)
    assert.equal(hy.riskScore, null)
    assert.equal(dto.warningPolicy.evidence, "INSUFFICIENT_EVIDENCE")
    assert.ok(dto.history?.GFC?.mode === "NON_PIT")
    assert.ok(dto.history?.COVID?.mode === "PIT")
  })

  it("engine computeCciAt maps through adapter without HY/BBB leak", () => {
    const mk = (id, dates, values) =>
      dates.map((d, i) => ({
        series_id: id,
        observation_date: d,
        release_date: d,
        value: values[i],
        frequency: "quarterly",
        source: "test",
      }))
    const dates = [
      "2022-03-31",
      "2022-06-30",
      "2022-09-30",
      "2022-12-31",
      "2023-03-31",
      "2023-06-30",
      "2023-09-30",
      "2023-12-31",
    ]
    const seriesMap = {
      sloos: mk("DRTSCILM", dates, [10, 20, 30, 40, 45, 50, 55, 40]),
      cpff: dates.map((d, i) => ({
        series_id: "CPFF",
        observation_date: d,
        release_date: d,
        value: 0.1 + i * 0.02,
        frequency: "daily",
        source: "test",
      })),
      bank: dates.map((d, i) => ({
        series_id: "FDIC_BANK_SOUNDNESS",
        observation_date: d,
        release_date: d,
        value: 30 + i,
        frequency: "quarterly",
        source: "test",
      })),
      cre: mk("DRCRELEXFACBS", dates, [1, 1.2, 1.4, 1.5, 1.6, 1.7, 1.8, 1.5]),
      corp_delinq: mk("DRBLACBS", dates, [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.4]),
      // research-only series present but license_safe mode must block
      hy: dates.map((d) => ({
        series_id: "BAMLH0A0HYM2",
        observation_date: d,
        release_date: d,
        value: 5,
        frequency: "daily",
        source: "test",
      })),
      bbb: dates.map((d) => ({
        series_id: "BAMLC0A4CBBB",
        observation_date: d,
        release_date: d,
        value: 2,
        frequency: "daily",
        source: "test",
      })),
    }
    const engine = computeCciAt(seriesMap, "2023-12-31", { mode: "license_safe", pitMode: "strict" })
    const dto = adaptEngineResultToUi(engine, {
      feedStatus: UI_FEED_STATUS.LIVE,
      priorCci: 40,
    })
    assert.equal(dto.mode, "license_safe")
    assert.ok(assertNoHyBbbLeak(dto))
    assert.equal(dto.indicators.find((i) => i.id === "hy").quality, "LICENSE_RESTRICTED")
    if (dto.cci != null) {
      assert.ok(Number.isFinite(dto.cci))
    }
  })

  it("missing engine result → preparing", () => {
    const dto = adaptEngineResultToUi(null)
    assert.equal(dto.feedStatus, UI_FEED_STATUS.PREPARING)
    assert.equal(dto.cci, null)
    assert.ok(dto.dataCompleteness)
    assert.equal(dto.dataCompleteness.missingCount, 5)
    assert.equal(dto.collectionHealth, null)
  })

  it("P3 completeness aggregates license_safe only; ignores HY/BBB", () => {
    const dc = buildLicenseSafeDataCompleteness([
      { id: "sloos", label: "SLOOS", quality: "STALE", frequency: "quarterly" },
      { id: "cpff", label: "CPFF", quality: "VALID", frequency: "daily" },
      { id: "bank", label: "Bank", quality: "DELAYED", frequency: "quarterly" },
      { id: "cre", label: "CRE", quality: "MISSING", frequency: "quarterly" },
      { id: "corp_delinq", label: "Corp", quality: "VALID", frequency: "quarterly" },
      { id: "hy", label: "HY", quality: "STALE", frequency: "daily" },
      { id: "bbb", label: "BBB", quality: "MISSING", frequency: "daily" },
    ])
    assert.equal(dc.staleCount, 1)
    assert.equal(dc.delayedCount, 1)
    assert.equal(dc.missingCount, 1)
    assert.deepEqual(dc.staleIndicators, ["SLOOS"])
    assert.equal(dc.quarterlyStale, true)
    assert.equal(dc.dailyStale, false)
    assert.equal(dc.staleWeightShare, Number((0.2 / 0.65).toFixed(4)))
  })

  it("license-safe snapshot path exposes observation/quality without changing CCI", async () => {
    const raw = await readFile(
      path.join(root, "vite-project/public/credit-cycle/license-safe-snapshots.json"),
      "utf8",
    )
    const snap = JSON.parse(raw)
    const shaped = licenseSafeBundleToEngineShape(snap)
    const dto = adaptEngineResultToUi(shaped, {
      feedStatus: UI_FEED_STATUS.LICENSE_SAFE_LOCAL,
    })
    assert.equal(dto.cci, snap.latest.cci_score == null ? null : Number(Number(snap.latest.cci_score).toFixed(1)))
    assert.ok(dto.dataCompleteness)
    assert.equal(dto.dataCompleteness.productIndicatorIds.length, 5)
    assert.ok(!dto.dataCompleteness.productIndicatorIds.includes("hy"))
    const bankScore = snap.latest.indicator_scores.find((s) => s.indicator_code === "bank")
    const bank = dto.indicators.find((i) => i.id === "bank")
    assert.ok(bank)
    assert.equal(bank.observationDate, bankScore?.observation_date || null)
    assert.equal(bank.releaseDate, bankScore?.release_date || null)
    assert.equal(bank.freshnessStatus, bankScore?.quality_status)
    assert.equal(bank.freshnessStatus, bank.quality)
    assert.ok(assertNoHyBbbLeak(dto))
    assert.equal(dto.collectionHealth, null)
    if (bank.quality === "STALE") {
      assert.ok(dto.dataCompleteness.staleCount >= 1)
      assert.ok(dto.dataCompleteness.quarterlyStale)
    }
  })

  it("collection health: CACHE_ONLY for local feeds; no OK from retrievedAt/LIVE alone", () => {
    const inventory = {
      indicators: {
        bank: { id: "bank", licenseRestricted: false, retrievedAt: "2026-10-01T12:00:00Z" },
        cpff: { id: "cpff", licenseRestricted: false, retrievedAt: "2026-10-02T08:00:00Z" },
        hy: { id: "hy", licenseRestricted: true, retrievedAt: "2026-10-03T00:00:00Z" },
      },
    }

    const cacheOnly = buildCollectionHealth(inventory, UI_FEED_STATUS.LOCAL_CACHE)
    assert.equal(cacheOnly.collectionStatus, "CACHE_ONLY")
    assert.equal(cacheOnly.lastSuccessfulFetchAt, "2026-10-02T08:00:00Z")
    assert.equal(cacheOnly.collectionError, null)

    const licenseSafeLocal = buildCollectionHealth(
      inventory,
      UI_FEED_STATUS.LICENSE_SAFE_LOCAL,
    )
    assert.equal(licenseSafeLocal.collectionStatus, "CACHE_ONLY")

    const live = buildCollectionHealth(inventory, UI_FEED_STATUS.LIVE)
    assert.equal(live.collectionStatus, "UNKNOWN")
    assert.equal(live.lastSuccessfulFetchAt, null)

    const staging = buildCollectionHealth(inventory, UI_FEED_STATUS.STAGING_API)
    assert.equal(staging.collectionStatus, "UNKNOWN")
    assert.equal(staging.lastSuccessfulFetchAt, null)

    assert.equal(buildCollectionHealth(null, UI_FEED_STATUS.LIVE), null)
    assert.equal(
      buildCollectionHealth({ indicators: {} }, UI_FEED_STATUS.LIVE),
      null,
    )
  })

  it("collection health: FAILED only with explicit failure metadata; never invent OK", () => {
    const failed = buildCollectionHealth(
      {
        collectionStatus: "FAILED",
        collectionError: "fred_timeout",
        indicators: {
          bank: { id: "bank", licenseRestricted: false, retrievedAt: "2026-10-01T12:00:00Z" },
        },
      },
      UI_FEED_STATUS.LIVE,
    )
    assert.equal(failed.collectionStatus, "FAILED")
    assert.equal(failed.collectionError, "fred_timeout")
    assert.equal(failed.lastSuccessfulFetchAt, null)

    const errorOnly = buildCollectionHealth(
      { collectionError: "disk_read_error", indicators: {} },
      UI_FEED_STATUS.LOCAL_CACHE,
    )
    assert.equal(errorOnly.collectionStatus, "FAILED")
    assert.equal(errorOnly.collectionError, "disk_read_error")

    // No live success metadata in current inventory path → OK must not appear.
    const statuses = [
      buildCollectionHealth(
        {
          indicators: {
            bank: { id: "bank", licenseRestricted: false, retrievedAt: "2026-01-01T00:00:00Z" },
          },
        },
        UI_FEED_STATUS.LIVE,
      ),
      buildCollectionHealth(
        {
          indicators: {
            bank: { id: "bank", licenseRestricted: false, retrievedAt: "2026-01-01T00:00:00Z" },
          },
        },
        UI_FEED_STATUS.STAGING_API,
      ),
      buildCollectionHealth(
        {
          indicators: {
            bank: { id: "bank", licenseRestricted: false, retrievedAt: "2026-01-01T00:00:00Z" },
          },
        },
        UI_FEED_STATUS.LOCAL_CACHE,
      ),
    ].map((h) => h?.collectionStatus)
    assert.ok(!statuses.includes("OK"))
  })
})
