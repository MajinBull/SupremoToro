import Dialog from "./Dialog.jsx";
import { fmtPrice } from "../formatters.js";
import { usePriceAlerts } from "../PriceAlertsContext.jsx";
import { useI18n } from "../i18n/I18nContext.jsx";

export default function PriceAlertsPanel({ onClose }) {
  const { t } = useI18n();
  const { alerts, removePriceAlert, clearTriggeredAlerts } = usePriceAlerts();
  const triggeredCount = alerts.filter((a) => a.triggeredAt).length;

  return (
    <Dialog title={t("priceAlerts.title")} onClose={onClose}>
      <div className="dialog-body">
        <p>{t("priceAlerts.hint")}</p>
        {triggeredCount > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() => clearTriggeredAlerts()}
          >
            {t("priceAlerts.clearTriggered", { n: triggeredCount })}
          </button>
        )}
        <ul className="alerts-list">
          {alerts.length === 0 && (
            <li className="alerts-empty">{t("priceAlerts.empty")}</li>
          )}
          {alerts.map((a) => (
            <li
              key={a.id}
              className={`alerts-item${a.triggeredAt ? " alerts-item--triggered" : ""}`}
            >
              <span className="alerts-symbol">{a.symbol}</span>
              <span className="alerts-price">{fmtPrice(a.price)}</span>
              {a.triggeredAt && (
                <span className="text-small" title={a.triggeredAt}>
                  {t("priceAlerts.triggered")}
                </span>
              )}
              <button
                type="button"
                className="btn alerts-remove"
                onClick={() => removePriceAlert(a.id)}
                aria-label={t("priceAlerts.removeAria", {
                  symbol: a.symbol,
                  price: fmtPrice(a.price),
                })}
              >
                {t("priceAlerts.remove")}
              </button>
            </li>
          ))}
        </ul>
        <p className="text-small">
          {t("priceAlerts.footerActive")}{" "}
          <strong>{alerts.length - triggeredCount}</strong>
          {triggeredCount > 0 && (
            <>
              {" · "}
              {t("priceAlerts.footerTriggered")} <strong>{triggeredCount}</strong>
            </>
          )}
        </p>
      </div>
    </Dialog>
  );
}
