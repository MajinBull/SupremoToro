import { useCallback, useEffect, useState } from "react";
import { Outlet, NavLink, useLocation } from "react-router-dom";
import { PriceAlertsTickerSync } from "../PriceAlertsContext.jsx";
import MultiChartsPage from "../pages/MultiChartsPage.jsx";
import { SYMBOLS_ERROR_FALLBACK, useTickers } from "../TickerContext.jsx";
import AuthBar from "./AuthBar.jsx";
import Dialog from "./Dialog.jsx";
import Icon from "./Icon.jsx";
import LanguageSwitcher from "./LanguageSwitcher.jsx";
import PrivacyModal from "./PrivacyModal.jsx";
import SeoHead from "./SeoHead.jsx";
import SupportModal from "./SupportModal.jsx";
import { useI18n } from "../i18n/I18nContext.jsx";
import { useMarket } from "../MarketContext.jsx";

const SUPPORT_SEEN_KEY = "quota:supportSeen:v1";

const NAV_ITEMS = [
  { to: "/", key: "dashboard" },
  { to: "/listings", key: "listings" },
  { to: "/charts", key: "charts" },
  { to: "/signals", key: "signals" },
];

const MARKET_PRESETS = [
  { value: "bybit-derivatives", labelKey: "layout.marketPresetBybitDerivatives" },
  { value: "bybit-spot", labelKey: "layout.marketPresetBybitSpot" },
  { value: "binance-derivatives", labelKey: "layout.marketPresetBinanceDerivatives" },
  { value: "binance-spot", labelKey: "layout.marketPresetBinanceSpot" },
];

function supportNotSeenYet() {
  try {
    return localStorage.getItem(SUPPORT_SEEN_KEY) !== "1";
  } catch {
    return false;
  }
}

export default function Layout() {
  const { t } = useI18n();
  const { exchange, setExchange, marketType, setMarketType } = useMarket();
  const { tickerError, symbolsError } = useTickers();
  const location = useLocation();
  const isCharts = location.pathname === "/charts";
  const [chartsEverVisited, setChartsEverVisited] = useState(isCharts);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(supportNotSeenYet);
  const closeSupport = useCallback(() => {
    setSupportOpen(false);
    try {
      localStorage.setItem(SUPPORT_SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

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
        <h1 className="app-title">Quota</h1>
        {/* In alto da 1024px; sotto diventa la barra di schede in basso. */}
        <nav className="main-nav" aria-label={t("layout.mainNav")}>
          {NAV_ITEMS.map(({ to, key }) => (
            <NavLink key={key} to={to} end className="nav-link">
              <Icon name={key} />
              <span>{t(`nav.${key}`)}</span>
            </NavLink>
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
          <button
            type="button"
            className="btn btn--warn"
            onClick={() => setSupportOpen(true)}
            aria-label={t("support.headerButton")}
          >
            <span aria-hidden>💛</span>
            <span className="hide-phone">{t("support.headerButton")}</span>
          </button>
          <div className="header-desktop">
            <LanguageSwitcher />
            <AuthBar />
          </div>
          <button
            type="button"
            className="btn btn--icon header-menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label={t("layout.menuOpen")}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>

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
      {supportOpen && (
        <SupportModal
          onClose={closeSupport}
          onOpenPrivacy={() => {
            closeSupport();
            setPrivacyOpen(true);
          }}
        />
      )}
    </div>
  );
}
