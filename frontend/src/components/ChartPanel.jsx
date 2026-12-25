import { useEffect, useRef, useState } from "react";
import { createChart, ColorType } from "lightweight-charts";
import Dialog from "./Dialog.jsx";
import Segmented from "./Segmented.jsx";
import { defaultPollMs, pollKlines } from "../api.js";
import { subscribePublicTrade } from "../bybitPublicWs.js";
import { TIMEFRAMES } from "../timeframes.js";
import {
  applyKlineCandles,
  CHART_RIGHT_OFFSET_BARS,
  priceFormatForCandles,
  safeCandlestickUpdate,
} from "../chartKlineUpdate.js";
import { loadHistoryOnScroll } from "../klineHistory.js";
import { candleFromTrade } from "../tradeBarUpdate.js";
import { useI18n } from "../i18n/I18nContext.jsx";
import { useMarket } from "../MarketContext.jsx";

/**
 * Finestra del grafico singolo: candlestick con refresh al cambio simbolo/intervallo.
 */
export default function ChartPanel({
  symbol,
  open,
  onClose,
  liveTrades = true,
}) {
  const { t } = useI18n();
  const { marketQuery } = useMarket();
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const klineMetaRef = useRef(null);
  const formingBarRef = useRef(null);
  const [chartInterval, setChartInterval] = useState(TIMEFRAMES[2].value);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    if (!open || !symbol || !containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "#161a22" },
        textColor: "#94a3b8",
      },
      grid: {
        vertLines: { color: "#2a3140" },
        horzLines: { color: "#2a3140" },
      },
      rightPriceScale: { borderColor: "#2a3140" },
      timeScale: {
        borderColor: "#2a3140",
        rightOffset: CHART_RIGHT_OFFSET_BARS,
      },
      crosshair: { mode: 0 },
    });

    const series = chart.addCandlestickSeries({
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderVisible: false,
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const ro = new ResizeObserver(() => {
      if (!containerRef.current) return;
      const { width, height } = containerRef.current.getBoundingClientRect();
      chart.applyOptions({ width, height });
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [open, symbol]);

  useEffect(() => {
    klineMetaRef.current = null;
    formingBarRef.current = null;
    if (!open || !symbol || !seriesRef.current) return;

    let cancelled = false;
    setLoading(true);
    setErr(false);

    const stopPolling = pollKlines({
      symbol,
      interval: chartInterval,
      marketQuery,
      pollMs: defaultPollMs(marketQuery.exchange),
      onCandles: (candles, full) => {
        if (!seriesRef.current) return;
        if (full) klineMetaRef.current = null;
        setLoading(false);
        setErr(false);
        const data = candles.map((c) => ({
          time: c.time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }));
        applyKlineCandles(
          seriesRef.current,
          chartRef.current,
          data,
          klineMetaRef,
          priceFormatForCandles,
          120
        );
        const last = data[data.length - 1];
        if (last) {
          formingBarRef.current = {
            time: last.time,
            open: last.open,
            high: last.high,
            low: last.low,
            close: last.close,
          };
        }
      },
      onError: () => {
        setLoading(false);
        setErr(true);
      },
    });

    const stopHistory = loadHistoryOnScroll({
      chart: chartRef.current,
      series: seriesRef.current,
      symbol,
      interval: chartInterval,
      marketQuery,
      isReady: () => klineMetaRef.current !== null,
    });

    let unsubTrade = () => {};
    const bybitTradeCategory =
      marketQuery.exchange === "bybit"
        ? marketQuery.market === "spot"
          ? "spot"
          : "linear"
        : null;
    if (liveTrades && bybitTradeCategory && typeof WebSocket !== "undefined") {
      const sym = symbol.toUpperCase();
      unsubTrade = subscribePublicTrade(
        symbol,
        (rows) => {
          if (cancelled || !seriesRef.current) return;
          let state = formingBarRef.current;
          if (!state) return;
          const sorted = [...rows].sort(
            (a, b) => Number(a.T ?? 0) - Number(b.T ?? 0)
          );
          for (const row of sorted) {
            if (row.s && String(row.s).toUpperCase() !== sym) continue;
            const c = candleFromTrade(state, row.p, row.T, chartInterval);
            if (!c) continue;
            const next = {
              time: c.time,
              open: c.open,
              high: c.high,
              low: c.low,
              close: c.close,
            };
            if (!safeCandlestickUpdate(seriesRef.current, c)) continue;
            state = next;
          }
          formingBarRef.current = state;
          if (klineMetaRef.current) {
            klineMetaRef.current = {
              firstT: klineMetaRef.current.firstT,
              lastT: state.time,
            };
          }
        },
        { category: bybitTradeCategory },
      );
    }

    return () => {
      cancelled = true;
      stopPolling();
      stopHistory();
      unsubTrade();
    };
  }, [
    open,
    symbol,
    chartInterval,
    liveTrades,
    marketQuery.exchange,
    marketQuery.market,
  ]);

  if (!open || !symbol) return null;

  return (
    <Dialog wide title={symbol} onClose={onClose}>
      <div className="chart-panel-bar">
        <Segmented
          label={t("charts.timeframe")}
          options={TIMEFRAMES}
          value={chartInterval}
          onChange={setChartInterval}
        />
      </div>
      {err && <div className="error-banner">{t("chartPanel.loadError")}</div>}
      <div className="chart-container" ref={containerRef}>
        {loading && <div className="chart-loading">{t("chartPanel.loading")}</div>}
      </div>
    </Dialog>
  );
}
