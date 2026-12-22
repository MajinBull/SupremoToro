import { useMemo } from "react";
import {
  fmtFunding,
  fmtOpenInterest,
  fmtPrice,
  fmtPriceChange24h,
  fmtVolume,
} from "../formatters.js";
import { useI18n } from "../i18n/I18nContext.jsx";
import FavoriteStar from "./FavoriteStar.jsx";

/**
 * Tabella perpetual con ordinamento su colonna e selezione riga.
 */
export default function CryptoTable({
  rows,
  sortKey,
  sortDir,
  onSort,
  selectedSymbol,
  onSelectSymbol,
}) {
  const { t } = useI18n();

  const columns = useMemo(
    () => [
      { key: "symbol", label: t("cryptoTable.symbol") },
      { key: "lastPrice", label: t("cryptoTable.price") },
      {
        key: "price24hPcnt",
        label: t("cryptoTable.pct24h"),
        title: t("cryptoTable.pct24hTitle"),
      },
      { key: "volume24h", label: t("cryptoTable.vol24h") },
      { key: "fundingRate", label: t("cryptoTable.funding") },
      { key: "openInterestValue", label: t("cryptoTable.oi") },
    ],
    [t],
  );

  return (
    <>
    {/* Su telefono le righe diventano schede e l’intestazione non c’è: si ordina da qui. */}
    <div className="table-sort">
      <select
        className="field"
        value={sortKey}
        onChange={(e) => onSort(e.target.value)}
        aria-label={t("cryptoTable.sortBy")}
      >
        {columns.map((c) => (
          <option key={c.key} value={c.key}>
            {t("cryptoTable.sortBy")}: {c.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn btn--icon"
        onClick={() => onSort(sortKey)}
        aria-label={t("cryptoTable.sortDir")}
      >
        {sortDir === "asc" ? "▲" : "▼"}
      </button>
    </div>
    <div className="table-scroll">
      <table className="data-table data-table--cards">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                title={c.title}
                aria-sort={
                  sortKey === c.key
                    ? sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : undefined
                }
              >
                <button type="button" onClick={() => onSort(c.key)}>
                  {c.label}
                  {sortKey === c.key ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.symbol}
              className={row.symbol === selectedSymbol ? "selected" : ""}
              onClick={() => onSelectSymbol(row.symbol)}
            >
              <td>
                <span className="symbol-cell">
                  <span className="symbol-cell-name">{row.symbol}</span>
                  <FavoriteStar symbol={row.symbol} stopRowClick />
                </span>
              </td>
              <td>
                {row.missing ? (
                  <span className="cell-muted">—</span>
                ) : (
                  fmtPrice(row.lastPrice)
                )}
              </td>
              <td
                style={{
                  color:
                    row.price24hPcnt > 0
                      ? "var(--positive)"
                      : row.price24hPcnt < 0
                        ? "var(--negative)"
                        : undefined,
                }}
                title={t("cryptoTable.pct24hRowTitle")}
              >
                {row.missing ? (
                  <span className="cell-muted">—</span>
                ) : (
                  fmtPriceChange24h(row.price24hPcnt)
                )}
              </td>
              <td data-label={t("cryptoTable.vol24h")}>{fmtVolume(row.volume24h)}</td>
              <td
                data-label={t("cryptoTable.funding")}
                style={{
                  color:
                    row.fundingRate > 0
                      ? "var(--positive)"
                      : row.fundingRate < 0
                        ? "var(--negative)"
                        : undefined,
                }}
              >
                {fmtFunding(row.fundingRate)}
              </td>
              <td data-label={t("cryptoTable.oi")}>{fmtOpenInterest(row.openInterestValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
