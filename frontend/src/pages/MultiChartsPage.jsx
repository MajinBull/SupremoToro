import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useFavorites } from "../FavoritesContext.jsx";
import { useTickers } from "../TickerContext.jsx";
import { TIMEFRAMES } from "../timeframes.js";
import MiniCandleChart from "../components/MiniCandleChart.jsx";
import Icon from "../components/Icon.jsx";
import PriceAlertsPanel from "../components/PriceAlertsPanel.jsx";
import Segmented from "../components/Segmented.jsx";
import { usePriceAlerts } from "../PriceAlertsContext.jsx";
import { useI18n } from "../i18n/I18nContext.jsx";

/** Celle della griglia: 2×2, 3×3 o 4×4 (su telefono 1 o 2 colonne, vedi charts.css) */
const GRID_COUNTS = [4, 9, 16];

/** Secondi tra un refresh REST delle candele (allineamento; movimento live via WebSocket). */
const DATA_POLL_OPTIONS = [
  { value: 1, label: "1 s" },
  { value: 3, label: "3 s" },
  { value: 5, label: "5 s" },
  { value: 10, label: "10 s" },
  { value: 15, label: "15 s" },
  { value: 30, label: "30 s" },
  { value: 60, label: "60 s" },
];

const ROTATE_VALUE_LIST = [0, 15, 30, 45, 60, 120, 300];
const MIN_VOL_VALUE_LIST = [
  0, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000,
  100_000_000,
];

const STORAGE_GRID = "quota:multiChartGridCount";
const STORAGE_SORT = "quota:multiChartSort";
const STORAGE_DATA_POLL = "quota:chartsDataPollSec";
const STORAGE_ROTATE = "quota:chartsRotateSec";
const STORAGE_INTERVAL = "quota:multiChartInterval";
const STORAGE_EMA223 = "quota:multiChartEma223";
const STORAGE_EMA60 = "quota:multiChartEma60";
const STORAGE_EMA10 = "quota:multiChartEma10";
const STORAGE_MIN_VOL_24H = "quota:multiChartMinVol24h";
const STORAGE_PIN_BTC_FIRST = "quota:multiChartPinBtcFirst";

/** Perpetual linear USDT su Bybit (riferimento indice). */
const ANCHOR_BTC_SYMBOL = "BTCUSDT";

/** Default alla prima apertura (nessun valore salvato in localStorage). */
const DEFAULT_SORT = "change24h";
const DEFAULT_ROTATE_SEC = 15;
/** Intervallo Bybit v5 per 1h (vedi TIMEFRAMES). */
const DEFAULT_CHART_INTERVAL = "60";

function loadGridCount() {
  try {
    const raw = localStorage.getItem(STORAGE_GRID);
    const n = raw ? Number(raw) : 4;
    return GRID_COUNTS.includes(n) ? n : 4;
  } catch {
    return 4;
  }
}

function loadSortMode() {
  try {
    const legacyFavOnly =
      localStorage.getItem("quota:multiChartFavoritesOnly") === "1";
    const raw = localStorage.getItem(STORAGE_SORT);
    const valid =
      raw === "favorites" ||
      raw === "alpha" ||
      raw === "volume" ||
      raw === "change24h";
    if (valid) {
      if (legacyFavOnly && raw !== "favorites") return "favorites";
      return raw;
    }
    if (legacyFavOnly) return "favorites";
    return DEFAULT_SORT;
  } catch {
    return DEFAULT_SORT;
  }
}

function loadDataPollSec() {
  try {
    const stored = localStorage.getItem(STORAGE_DATA_POLL);
    if (stored === null || stored === "") return 1;
    const raw = Number(stored);
    return DATA_POLL_OPTIONS.some((o) => o.value === raw) ? raw : 1;
  } catch {
    return 1;
  }
}

function loadRotateSec() {
  try {
    const stored = localStorage.getItem(STORAGE_ROTATE);
    if (stored === null || stored === "") return DEFAULT_ROTATE_SEC;
    const raw = Number(stored);
    return ROTATE_VALUE_LIST.includes(raw) ? raw : DEFAULT_ROTATE_SEC;
  } catch {
    return DEFAULT_ROTATE_SEC;
  }
}

function loadChartInterval() {
  try {
    const raw = localStorage.getItem(STORAGE_INTERVAL);
    if (raw === null || raw === "") return DEFAULT_CHART_INTERVAL;
    return TIMEFRAMES.some((t) => t.value === raw) ? raw : DEFAULT_CHART_INTERVAL;
  } catch {
    return DEFAULT_CHART_INTERVAL;
  }
}

function loadMinVol24h() {
  try {
    const raw = localStorage.getItem(STORAGE_MIN_VOL_24H);
    if (raw === null || raw === "") return 0;
    const n = Number(raw);
    return MIN_VOL_VALUE_LIST.includes(n) ? n : 0;
  } catch {
    return 0;
  }
}

function loadPinBtcFirst() {
  try {
    return localStorage.getItem(STORAGE_PIN_BTC_FIRST) === "1";
  } catch {
    return false;
  }
}

function loadEmaOn(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw === null || raw === "") return true;
    return raw === "1";
  } catch {
    return true;
  }
}

/** Sotto i 640px (telefono) griglia e ordinamento passano nel pannello impostazioni. */
const PHONE_MQ = "(max-width: 639px)";

function subscribePhone(callback) {
  const mq = window.matchMedia(PHONE_MQ);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getPhoneSnapshot() {
  return window.matchMedia(PHONE_MQ).matches;
}

/**
 * Schermata grafici multipli: griglia fissa 4 / 9 / 16, simboli dall’elenco ticker
 * ordinato; refresh candele e rotazione pagine a intervalli configurabili.
 */
export default function MultiChartsPage() {
  const { t } = useI18n();

  const SORT_OPTIONS = useMemo(
    () => [
      { value: "favorites", label: t("charts.sortFavorites") },
      { value: "alpha", label: t("charts.sortAlpha") },
      { value: "volume", label: t("charts.sortVolume") },
      { value: "change24h", label: t("charts.sortChange") },
    ],
    [t],
  );

  const ROTATE_OPTIONS = useMemo(
    () => [
      { value: 0, label: t("charts.rotateOff") },
      { value: 15, label: "15 s" },
      { value: 30, label: "30 s" },
      { value: 45, label: "45 s" },
      { value: 60, label: t("charts.rotateMin") },
      { value: 120, label: t("charts.rotate2min") },
      { value: 300, label: t("charts.rotate5min") },
    ],
    [t],
  );

  const MIN_VOL_24H_OPTIONS = useMemo(
    () => [
      { value: 0, label: t("charts.minNone") },
      { value: 100_000, label: "≥ 100K" },
      { value: 500_000, label: "≥ 500K" },
      { value: 1_000_000, label: "≥ 1M" },
      { value: 5_000_000, label: "≥ 5M" },
      { value: 10_000_000, label: "≥ 10M" },
      { value: 50_000_000, label: "≥ 50M" },
      { value: 100_000_000, label: "≥ 100M" },
    ],
    [t],
  );

  const isPhone = useSyncExternalStore(subscribePhone, getPhoneSnapshot);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rotationPaused, setRotationPaused] = useState(false);
  const { rows, marketQuery } = useTickers();
  const { favorites } = useFavorites();

  /** Evita griglia vuota e remount se un poll ticker fallisce o ritarda (mantiene ultimo snapshot valido). */
  const lastRowsRef = useRef([]);
  const lastMarketRef = useRef("");
  const currentMarketKey = `${marketQuery.exchange}:${marketQuery.market}`;
  if (lastMarketRef.current !== currentMarketKey) {
    lastMarketRef.current = currentMarketKey;
    lastRowsRef.current = [];
  }
  if (rows.length > 0) {
    lastRowsRef.current = rows;
  }
  const rowsForCharts = rows.length > 0 ? rows : lastRowsRef.current;
  const [gridCount, setGridCount] = useState(loadGridCount);
  const [sortMode, setSortMode] = useState(loadSortMode);
  const [chartInterval, setChartInterval] = useState(loadChartInterval);
  const [dataPollSec, setDataPollSec] = useState(loadDataPollSec);
  const [rotateSec, setRotateSec] = useState(loadRotateSec);
  const [pageIndex, setPageIndex] = useState(0);
  const [ema223On, setEma223On] = useState(() => loadEmaOn(STORAGE_EMA223));
  const [ema60On, setEma60On] = useState(() => loadEmaOn(STORAGE_EMA60));
  const [ema10On, setEma10On] = useState(() => loadEmaOn(STORAGE_EMA10));
  const [minVol24hUSDT, setMinVol24hUSDT] = useState(loadMinVol24h);
  const [pinBtcFirst, setPinBtcFirst] = useState(loadPinBtcFirst);
  const [alertsPanelOpen, setAlertsPanelOpen] = useState(false);
  const { alerts: priceAlerts } = usePriceAlerts();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GRID, String(gridCount));
    } catch {
      /* ignore */
    }
  }, [gridCount]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SORT, sortMode);
    } catch {
      /* ignore */
    }
  }, [sortMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DATA_POLL, String(dataPollSec));
    } catch {
      /* ignore */
    }
  }, [dataPollSec]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ROTATE, String(rotateSec));
    } catch {
      /* ignore */
    }
  }, [rotateSec]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INTERVAL, chartInterval);
    } catch {
      /* ignore */
    }
  }, [chartInterval]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EMA223, ema223On ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [ema223On]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EMA60, ema60On ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [ema60On]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EMA10, ema10On ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [ema10On]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MIN_VOL_24H, String(minVol24hUSDT));
    } catch {
      /* ignore */
    }
  }, [minVol24hUSDT]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PIN_BTC_FIRST, pinBtcFirst ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [pinBtcFirst]);

  const sortedSymbols = useMemo(() => {
    let usable = rowsForCharts.filter((r) => !r.missing && r.symbol);
    if (minVol24hUSDT > 0) {
      usable = usable.filter((r) => {
        const v = r.volume24h;
        return Number.isFinite(v) && v >= minVol24hUSDT;
      });
    }
    let sorted = [...usable];

    if (sortMode === "favorites") {
      sorted = sorted.filter((r) => favorites.has(r.symbol));
      sorted.sort((a, b) => a.symbol.localeCompare(b.symbol));
    } else if (sortMode === "alpha") {
      sorted.sort((a, b) => a.symbol.localeCompare(b.symbol));
    } else if (sortMode === "volume") {
      sorted.sort((a, b) => (b.volume24h ?? -1) - (a.volume24h ?? -1));
    } else {
      sorted.sort(
        (a, b) => (b.price24hPcnt ?? -Infinity) - (a.price24hPcnt ?? -Infinity)
      );
    }

    let ordered = sorted.map((r) => r.symbol);

    if (pinBtcFirst) {
      const hasBtc = rowsForCharts.some((r) => r.symbol === ANCHOR_BTC_SYMBOL);
      if (hasBtc) {
        const rest = ordered.filter((s) => s !== ANCHOR_BTC_SYMBOL);
        ordered = [ANCHOR_BTC_SYMBOL, ...rest];
      }
    }

    return ordered;
  }, [rowsForCharts, sortMode, favorites, minVol24hUSDT, pinBtcFirst]);

  const sortedSymbolsRef = useRef(sortedSymbols);
  sortedSymbolsRef.current = sortedSymbols;

  const hasAnchorBtc = useMemo(
    () => rowsForCharts.some((r) => r.symbol === ANCHOR_BTC_SYMBOL),
    [rowsForCharts],
  );
  const pinBtcActive = pinBtcFirst && hasAnchorBtc;

  /**
   * Elenco “congelato” per un giro completo di pagine: ogni simbolo compare una volta sola
   * anche se volume/% cambiano nel frattempo. Si riallinea all’ordinamento live a fine giro
   * o quando cambia la composizione dell’elenco (senza tornare alla prima pagina).
   */
  const [cycleSymbols, setCycleSymbols] = useState([]);

  useEffect(() => {
    setPageIndex(0);
  }, [sortMode, gridCount, minVol24hUSDT, currentMarketKey]);

  useEffect(() => {
    setCycleSymbols(sortedSymbolsRef.current.slice());
  }, [
    sortMode,
    minVol24hUSDT,
    currentMarketKey,
    sortedSymbols.length,
    pinBtcFirst,
  ]);

  /** Con BTC fisso la prima cella è occupata: le pagine scorrono solo gli altri simboli. */
  const pagedSymbols = useMemo(
    () =>
      pinBtcActive
        ? cycleSymbols.filter((s) => s !== ANCHOR_BTC_SYMBOL)
        : cycleSymbols,
    [cycleSymbols, pinBtcActive],
  );
  const perPage = pinBtcActive ? gridCount - 1 : gridCount;
  const pageCount = Math.max(1, Math.ceil(pagedSymbols.length / perPage));

  useEffect(() => {
    setPageIndex((i) => (i >= pageCount ? 0 : i));
  }, [pageCount]);

  const slotSymbols = useMemo(() => {
    if (cycleSymbols.length === 0) return [];
    const start = pageIndex * perPage;
    const page = pagedSymbols.slice(start, start + perPage);
    return pinBtcActive ? [ANCHOR_BTC_SYMBOL, ...page] : page;
  }, [cycleSymbols, pagedSymbols, pageIndex, perPage, pinBtcActive]);

  const goToPrevGroup = useCallback(() => {
    setPageIndex((pageIndex - 1 + pageCount) % pageCount);
  }, [pageIndex, pageCount]);

  const goToNextGroup = useCallback(() => {
    const next = (pageIndex + 1) % pageCount;
    if (next === 0) setCycleSymbols(sortedSymbolsRef.current.slice());
    setPageIndex(next);
  }, [pageIndex, pageCount]);

  /* Riparte da capo a ogni cambio pagina: dopo un passaggio manuale si ha tutto il tempo. */
  useEffect(() => {
    if (rotateSec <= 0 || pageCount <= 1 || rotationPaused) return undefined;
    const id = window.setTimeout(goToNextGroup, rotateSec * 1000);
    return () => window.clearTimeout(id);
  }, [rotateSec, pageCount, rotationPaused, goToNextGroup]);

  const pollMs = dataPollSec * 1000;

  const activeAlerts = priceAlerts.filter((a) => !a.triggeredAt).length;

  const gridControl = (
    <Segmented
      label={t("charts.grid")}
      value={gridCount}
      onChange={setGridCount}
      options={GRID_COUNTS.map((n) => ({
        value: n,
        label: String(n),
        title: t("charts.gridOption", { n }),
      }))}
    />
  );

  const sortControl = (
    <select
      className="field"
      value={sortMode}
      onChange={(e) => setSortMode(e.target.value)}
      aria-label={t("charts.sortAria")}
    >
      {SORT_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );

  const emaToggles = [
    { period: 10, on: ema10On, toggle: setEma10On },
    { period: 60, on: ema60On, toggle: setEma60On },
    { period: 223, on: ema223On, toggle: setEma223On },
  ];

  return (
    <div className="page charts-page">
      <div className="toolbar charts-toolbar">
        <Segmented
          label={t("charts.timeframe")}
          options={TIMEFRAMES}
          value={chartInterval}
          onChange={setChartInterval}
        />
        {!isPhone && (
          <>
            {gridControl}
            {sortControl}
          </>
        )}
        <div className="charts-actions">
          {pageCount > 1 && (
            <div className="seg" role="group" aria-label={t("layout.chartsNavGroup")}>
              <button
                type="button"
                className="seg-btn"
                onClick={goToPrevGroup}
                aria-label={t("layout.prevGroupAria")}
                title={t("layout.prevGroup")}
              >
                <Icon name="prev" />
              </button>
              <span
                className="charts-page-count"
                title={t("charts.rotateStatus", {
                  cur: pageIndex + 1,
                  total: pageCount,
                })}
              >
                {pageIndex + 1}/{pageCount}
              </span>
              <button
                type="button"
                className="seg-btn"
                onClick={goToNextGroup}
                aria-label={t("layout.nextGroupAria")}
                title={t("layout.nextGroup")}
              >
                <Icon name="next" />
              </button>
              {rotateSec > 0 && (
                <button
                  type="button"
                  className="seg-btn"
                  onClick={() => setRotationPaused((p) => !p)}
                  aria-label={
                    rotationPaused
                      ? t("layout.rotationResumeTitle")
                      : t("layout.rotationPauseTitle")
                  }
                  title={
                    rotationPaused
                      ? t("layout.rotationResumeTitle")
                      : t("charts.rotateNext", { sec: rotateSec })
                  }
                >
                  <Icon name={rotationPaused ? "play" : "pause"} />
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            className={`btn btn--icon${activeAlerts > 0 ? " btn--warn" : ""}`}
            onClick={() => setAlertsPanelOpen(true)}
            aria-label={t("charts.alertsAria")}
            title={t("charts.alertsTitle")}
          >
            <Icon name="bell" />
            {activeAlerts > 0 && <span className="btn-count">{activeAlerts}</span>}
          </button>
          <button
            type="button"
            className={`btn${settingsOpen ? " btn--on" : ""}`}
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
            aria-controls="charts-settings"
          >
            <Icon name="settings" />
            {t("charts.settings")}
          </button>
        </div>
      </div>

      {settingsOpen && (
        <section
          id="charts-settings"
          className="charts-settings"
          aria-label={t("charts.settingsTitle")}
        >
          <fieldset className="settings-group">
            <legend className="group-label">
              {t("charts.groupSymbols")}
              <span className="settings-count" title={t("charts.statsTitle")}>
                {t("charts.statsLine", { n: sortedSymbols.length })}
              </span>
            </legend>
            {isPhone && (
              <>
                <label className="settings-row">
                  <span>{t("charts.sortFilter")}</span>
                  {sortControl}
                </label>
                <div className="settings-row">
                  <span>{t("charts.grid")}</span>
                  {gridControl}
                </div>
              </>
            )}
            <label className="settings-row" title={t("charts.minVolTitle")}>
              <span>{t("charts.minVol")}</span>
              <select
                className="field"
                value={minVol24hUSDT}
                onChange={(e) => setMinVol24hUSDT(Number(e.target.value))}
              >
                {MIN_VOL_24H_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.value === 0 ? o.label : `${o.label} USDT`}
                  </option>
                ))}
              </select>
            </label>
            <label
              className="settings-row"
              title={hasAnchorBtc ? t("charts.btcIndexOn") : t("charts.btcIndexOff")}
            >
              <span>{t("charts.btcIndex")}</span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={pinBtcFirst}
                onChange={(e) => setPinBtcFirst(e.target.checked)}
                disabled={!hasAnchorBtc}
              />
            </label>
          </fieldset>

          <fieldset className="settings-group">
            <legend className="group-label">{t("charts.ema")}</legend>
            {emaToggles.map(({ period, on, toggle }) => (
              <label key={period} className="settings-row">
                <span className={`ema-name ema-name--${period}`}>EMA {period}</span>
                <input
                  type="checkbox"
                  role="switch"
                  className="switch"
                  checked={on}
                  onChange={(e) => toggle(e.target.checked)}
                />
              </label>
            ))}
          </fieldset>

          <fieldset className="settings-group">
            <legend className="group-label">{t("charts.groupUpdates")}</legend>
            <label className="settings-row">
              <span>{t("charts.rotateGrid")}</span>
              <select
                className="field"
                value={rotateSec}
                onChange={(e) => setRotateSec(Number(e.target.value))}
              >
                {ROTATE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="settings-row">
              <span>{t("charts.syncRest")}</span>
              <select
                className="field"
                value={dataPollSec}
                onChange={(e) => setDataPollSec(Number(e.target.value))}
              >
                {DATA_POLL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
        </section>
      )}

      <main className="charts-main">
        {sortedSymbols.length === 0 && rows.length === 0 ? (
          <div className="empty-state">{t("charts.loadingTicker")}</div>
        ) : sortedSymbols.length === 0 ? (
          <div className="empty-state">
            {sortMode === "favorites" && favorites.size === 0
              ? t("charts.emptyFavoritesHint")
              : sortMode === "favorites"
                ? t("charts.emptyFavoritesData")
                : minVol24hUSDT > 0 && rowsForCharts.length > 0
                  ? t("charts.emptyVol")
                  : t("charts.emptyNoData")}
          </div>
        ) : slotSymbols.length === 0 ? (
          <div className="empty-state">{t("charts.loadingTicker")}</div>
        ) : (
          <div className={`charts-grid charts-grid--${gridCount}`}>
            {slotSymbols.map((sym, cellIdx) => (
              <MiniCandleChart
                key={`${pageIndex}-${cellIdx}-${sym}`}
                symbol={sym}
                interval={chartInterval}
                pollMs={pollMs}
                ema223On={ema223On}
                ema60On={ema60On}
                ema10On={ema10On}
              />
            ))}
          </div>
        )}
      </main>

      {alertsPanelOpen && (
        <PriceAlertsPanel onClose={() => setAlertsPanelOpen(false)} />
      )}
    </div>
  );
}
