import { fetchKlines, KLINE_FIRST_LOAD } from "./api.js";
import { chartTimeToUnixSec, finalizePriceScaleForUserPan } from "./chartKlineUpdate.js";

const MAX_BARS = 5000;
const CHUNK = 1000;
/** Candele ancora fuori schermo a sinistra quando si chiede il blocco precedente. */
const PRELOAD_BARS = 100;
const RETRY_MS = 5000;

/** La scala prezzi è libera: se le candele visibili ne escono quasi del tutto, la riallinea. */
function refitPriceIfOffscreen(chart, series, range) {
  const visible = series.data().slice(Math.max(0, Math.floor(range.from)), Math.max(0, Math.ceil(range.to) + 1));
  const top = series.coordinateToPrice(0);
  const bottom = series.coordinateToPrice(chart.paneSize().height);
  if (!visible.length || top === null || bottom === null) return;
  const high = Math.max(...visible.map((c) => c.high));
  const low = Math.min(...visible.map((c) => c.low));
  const overlap = Math.min(high, top) - Math.max(low, bottom);
  if (overlap < 0.25 * Math.min(high - low, top - bottom)) finalizePriceScaleForUserPan(chart);
}

/**
 * Scorrendo indietro antepone le candele più vecchie, a blocchi, fino a MAX_BARS.
 * `isReady` è false finché la serie contiene ancora i dati del simbolo/timeframe precedente.
 * @returns {() => void} stop
 */
export function loadHistoryOnScroll({
  chart, series, symbol, interval, marketQuery, isReady, onPrepend,
}) {
  const timeScale = chart.timeScale();
  let stopped = false;
  let busy = false;
  let exhausted = false;
  let retryAt = 0;

  async function onRange(range) {
    if (!range || stopped || !isReady()) return;
    refitPriceIfOffscreen(chart, series, range);
    if (range.from > PRELOAD_BARS || busy || exhausted || Date.now() < retryAt) return;
    const loaded = series.data();
    // Meno candele del primo caricamento: simbolo recente, non c'è altro storico.
    if (loaded.length < KLINE_FIRST_LOAD || loaded.length >= MAX_BARS) return;

    busy = true;
    const firstTime = chartTimeToUnixSec(loaded[0].time);
    const limit = Math.min(CHUNK, MAX_BARS - loaded.length);
    try {
      const { candles } = await fetchKlines(symbol, interval, {
        ...marketQuery,
        limit,
        end: firstTime * 1000 - 1,
      });
      if (stopped) return;
      const current = series.data();
      // Nel frattempo la serie è stata ricaricata da capo: blocco non più contiguo.
      if (!current.length || chartTimeToUnixSec(current[0].time) !== firstTime) return;
      const older = candles.filter((c) => c.time < firstTime);
      exhausted = older.length < limit;
      if (older.length) {
        series.setData([...older, ...current]);
        onPrepend?.();
      }
    } catch (e) {
      console.warn("[klines storico]", symbol, e);
      retryAt = Date.now() + RETRY_MS;
    } finally {
      busy = false;
    }
  }

  timeScale.subscribeVisibleLogicalRangeChange(onRange);
  return () => {
    stopped = true;
    timeScale.unsubscribeVisibleLogicalRangeChange(onRange);
  };
}
