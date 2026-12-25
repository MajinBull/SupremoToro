import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { PriceAlertsTickerSync } from "../PriceAlertsContext.jsx";
import MultiChartsPage from "../pages/MultiChartsPage.jsx";
import { SYMBOLS_ERROR_FALLBACK, useTickers } from "../TickerContext.jsx";
import AuthBar from "./AuthBar.jsx";
import Dialog from "./Dialog.jsx";
import Icon from "./Icon.jsx";
import LanguageSwitcher from "./LanguageSwitcher.jsx";
import PrivacyModal from "./PrivacyModal.jsx";
import SeoHead from "./SeoHead.jsx";
import { useI18n } from "../i18n/I18nContext.jsx";
import { useMarket } from "../MarketContext.jsx";
import { localizedPath, pageSeo, splitPath } from "../seo.js";

const NAV_ITEMS = [
  { to: "/", key: "dashboard" },
  { to: "/listings", key: "listings" },
  { to: "/charts", key: "charts" },
];

const MARKET_PRESETS = [
  { value: "bybit-derivatives", labelKey: "layout.marketPresetBybitDerivatives" },
  { value: "bybit-spot", labelKey: "layout.marketPresetBybitSpot" },
  { value: "binance-derivatives", labelKey: "layout.marketPresetBinanceDerivatives" },
  { value: "binance-spot", labelKey: "layout.marketPresetBinanceSpot" },
];

export default function Layout() {
  const { locale, t } = useI18n();
  const { exchange, setExchange, marketType, setMarketType } = useMarket();
  const { tickerError, symbolsError } = useTickers();
  const { path } = splitPath(useLocation().pathname);
  const { heading, description } = pageSeo(path, locale);
  const isCharts = path === "/charts";
  const [chartsEverVisited, setChartsEverVisited] = useState(isCharts);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (isCharts) setChartsEverVisited(true);
  }, [isCharts]);

  function handleMarketChange(e) {
    const [ex, type] = e.target.value.split("-");
    setExchange(ex);
    setMarketType(type);
  }

  return (
    <div className="app-shell">
      <SeoHead />
      <PriceAlertsTickerSync />
      <header className="app-header">
        <div className="app-title">Quota</div>
        {/* In alto da 1024px; sotto diventa la barra di schede in basso. */}
        <nav className="main-nav" aria-label={t("layout.mainNav")}>
          {NAV_ITEMS.map(({ to, key }) => (
            <Link
              key={key}
              to={localizedPath(to, locale)}
              className={`nav-link${path === to ? " active" : ""}`}
              aria-current={path === to ? "page" : undefined}
            >
              <Icon name={key} />
              <span>{t(`nav.${key}`)}</span>
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <select
            className="field header-market"
            value={`${exchange}-${marketType}`}
            onChange={handleMarketChange}
            aria-label={t("layout.marketPresetLabel")}
          >
            {MARKET_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {t(p.labelKey)}
              </option>
            ))}
          </select>
          <div className="header-desktop">
            <LanguageSwitcher />
            <AuthBar />
          </div>
          <button
            type="button"
            className="btn btn--icon"
            onClick={() => setMenuOpen(true)}
            aria-label={t("layout.menuOpen")}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>

      <div className="page-intro">
        <h1>{heading}</h1>
        <p>{description}</p>
      </div>

      {(tickerError || symbolsError) && (
        <div className="error-banner" role="alert">
          {tickerError && <div>{tickerError}</div>}
          {symbolsError && (
            <div>
              {t("layout.symbolsPrefix")}:{" "}
              {symbolsError === SYMBOLS_ERROR_FALLBACK
                ? t("errors.symbolsUnavailable")
                : symbolsError}
            </div>
          )}
        </div>
      )}

      <div className="app-outlet" hidden={isCharts}>
        <Outlet />
      </div>
      {/* Resta montata: stato e filtri dei grafici sopravvivono al cambio sezione. */}
      {chartsEverVisited && (
        <div className="app-outlet" hidden={!isCharts}>
          <MultiChartsPage />
        </div>
      )}

      {menuOpen && (
        <Dialog title={t("layout.menuHeading")} onClose={() => setMenuOpen(false)}>
          <div className="dialog-body menu-body">
            <h3 className="group-label">{t("layout.account")}</h3>
            <AuthBar />
            <h3 className="group-label">{t("lang.label")}</h3>
            <LanguageSwitcher />
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setMenuOpen(false);
                setPrivacyOpen(true);
              }}
            >
              {t("layout.footerPrivacy")}
            </button>
          </div>
        </Dialog>
      )}
      {privacyOpen && <PrivacyModal onClose={() => setPrivacyOpen(false)} />}
    </div>
  );
}
