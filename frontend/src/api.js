/**
 * Chiamate al backend.
 * - In dev: path relativi `/api` → proxy Vite → :3001.
 * - In produzione: imposta `VITE_API_BASE` (es. https://quota-api.onrender.com).
 */

const JSON_HEADERS = { Accept: "application/json" };

const API_BASE = String(import.meta.env.VITE_API_BASE ?? "").replace(/\/$/, "");

function apiUrl(path) {
  if (!path.startsWith("/")) path = `/${path}`;
  if (!API_BASE) return path;
  return `${API_BASE}${path}`;
}

/** Ogni refresh candele passa da Vercel (10 GB/mese): Bybit è già live via WebSocket, Binance no. */
export function defaultPollMs(exchange) {
  return exchange === "bybit" ? 60_000 : 10_000;
}

/** @param {{ exchange?: string, market?: string }} [params] */
export async function fetchPerpetuals(params = {}) {
  const exchange = params.exchange ?? "bybit";
  const market = params.market ?? "derivatives";
  const q = new URLSearchParams({ exchange, market });
  const res = await fetch(apiUrl(`/api/perpetuals?${q}`), {
    headers: JSON_HEADERS,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`perpetuals ${res.status}`);
  return res.json();
}

/** @param {{ exchange?: string, market?: string }} [params] */
export async function fetchTickers(params = {}) {
  const exchange = params.exchange ?? "bybit";
  const market = params.market ?? "derivatives";
  const q = new URLSearchParams({ exchange, market });
  const res = await fetch(apiUrl(`/api/tickers?${q}`), {
    headers: JSON_HEADERS,
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) {
    const msg = data.error || `tickers ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

function parseBybitKlineBody(body, symbol, interval) {
  if (body.retCode !== 0) {
    throw new Error(body.retMsg || `Bybit retCode ${body.retCode}`);
  }
  const result = body.result;
  const raw = result.list || [];
  const sorted = [...raw].sort((a, b) => Number(a[0]) - Number(b[0]));
  const candles = sorted.map((row) => ({
    time: Math.floor(Number(row[0]) / 1000),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
  }));
  return {
    symbol: String(result.symbol || symbol).toUpperCase(),
    interval: String(result.interval || interval),
    candles,
  };
}

/** Fallback: proxy CORS (IP del proxy; può fallire se anche lì Bybit blocca). */
async function fetchKlinesViaAllOrigins(symbol, interval) {
  const q = new URLSearchParams({
    category: "linear",
    symbol: symbol.toUpperCase(),
    interval: String(interval),
    limit: "500",
  });
  const target = `https://api.bybit.com/v5/market/kline?${q}`;
  const proxied = `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`;
  const res = await fetch(proxied, {
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`proxy klines ${res.status}`);
  const body = await res.json();
  return parseBybitKlineBody(body, symbol, interval);
}

/**
 * @param {string} symbol
 * @param {string} interval
 * @param {{ exchange?: string, market?: string }} [options]
 */
async function fetchKlines(symbol, interval, options = {}) {
  const exchange = options.exchange ?? "bybit";
  const market = options.market ?? "derivatives";
  const q = new URLSearchParams({
    symbol,
    interval,
    limit: "500",
    exchange,
    market,
  });
  try {
    const res = await fetch(apiUrl(`/api/klines?${q}`), {
      headers: JSON_HEADERS,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.error || `klines ${res.status}`;
      throw new Error(msg);
    }
    return data;
  } catch (e) {
    if (exchange === "bybit" && market === "derivatives") {
      try {
        return await fetchKlinesViaAllOrigins(symbol, interval);
      } catch {
        throw e;
      }
    }
    throw e;
  }
}

/**
 * Carica le candele e le tiene aggiornate. Gli errori momentanei (rete, risveglio del PC)
 * vengono ritentati in silenzio dopo 3 s, 6 s, …; `onError` arriva solo dal terzo di fila.
 * @returns {() => void} stop
 */
export function pollKlines({ symbol, interval, marketQuery, pollMs, onCandles, onError }) {
  let stopped = false;
  let failures = 0;
  let timer;

  async function load() {
    try {
      const { candles } = await fetchKlines(symbol, interval, marketQuery);
      if (stopped) return;
      onCandles(candles);
      failures = 0;
    } catch (e) {
      if (stopped) return;
      failures += 1;
      console.warn("[klines]", symbol, e);
      if (failures >= 3) onError();
    }
    const delay = failures ? Math.min(pollMs, 3000 * 2 ** (failures - 1)) : pollMs;
    timer = setTimeout(load, delay);
  }

  load();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
