import { useId, useLayoutEffect, useRef } from "react";
import { useI18n } from "../i18n/I18nContext.jsx";

/**
 * Finestra modale unica del sito, su <dialog> nativo (focus, Esc e sfondo inerte inclusi).
 * `side` la ancora a destra a tutta altezza. Montarla solo quando è aperta.
 */
export default function Dialog({ title, onClose, side = false, children }) {
  const { t } = useI18n();
  const ref = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el.open) el.showModal();
    // Chiudere prima della rimozione dal DOM restituisce il focus a chi l'ha aperta.
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog${side ? " dialog--side" : ""}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-head">
          <h2 id={titleId} className="dialog-title">
            {title}
          </h2>
          <button
            type="button"
            className="btn btn--icon"
            onClick={onClose}
            aria-label={t("layout.close")}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
