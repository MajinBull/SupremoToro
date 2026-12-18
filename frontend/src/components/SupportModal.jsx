import { useEffect, useId, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { getFirestoreDb } from "../firebase/client.js";
import { useI18n } from "../i18n/I18nContext.jsx";

const REVOLUT_URL = "https://revolut.me/edoard8zf2";
const IDEA_MAX = 1000;

export default function SupportModal({ open, onClose, onOpenPrivacy }) {
  const { t, locale } = useI18n();
  const titleId = useId();
  const [idea, setIdea] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  async function sendIdea(e) {
    e.preventDefault();
    const text = idea.trim();
    const db = getFirestoreDb();
    if (!text || !db) {
      if (!db) setStatus("error");
      return;
    }
    setStatus("sending");
    try {
      await addDoc(collection(db, "ideas"), {
        text: text.slice(0, IDEA_MAX),
        lang: locale,
        createdAt: serverTimestamp(),
      });
      setIdea("");
      setStatus("sent");
    } catch (err) {
      console.warn("[ideas]", err);
      setStatus("error");
    }
  }

  if (!open) return null;

  return (
    <div
      className="privacy-modal-root"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="privacy-modal-dialog support-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="privacy-modal-header">
          <h2 id={titleId} className="privacy-modal-title">
            {t("support.title")}
          </h2>
          <button
            type="button"
            className="privacy-modal-close"
            onClick={onClose}
            aria-label={t("support.close")}
          >
            ×
          </button>
        </div>
        <div className="privacy-modal-body">
          <p className="privacy-modal-p">{t("support.p1")}</p>
          <p className="privacy-modal-p">{t("support.p2")}</p>
          <div className="support-facts">
            <div>
              <span>{t("support.expiresLabel")}</span>
              <strong>{t("support.expiresValue")}</strong>
            </div>
            <div>
              <span>{t("support.goalLabel")}</span>
              <strong>{t("support.goalValue")}</strong>
            </div>
          </div>
          <p className="privacy-modal-p">{t("support.p3")}</p>
          <p className="privacy-modal-p">{t("support.p4")}</p>
          <div className="support-actions">
            <a
              className="support-cta"
              href={REVOLUT_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("support.cta")}
            </a>
            <button type="button" className="support-later" onClick={onClose}>
              {t("support.later")}
            </button>
          </div>
          <p className="privacy-modal-p privacy-modal-muted">
            {t("support.payNote")}
          </p>

          <form className="support-idea" onSubmit={sendIdea}>
            <label className="support-idea-label" htmlFor={`${titleId}-idea`}>
              {t("support.ideaLabel")}
            </label>
            <textarea
              id={`${titleId}-idea`}
              className="support-idea-input"
              rows={3}
              maxLength={IDEA_MAX}
              value={idea}
              placeholder={t("support.ideaPlaceholder")}
              onChange={(e) => {
                setIdea(e.target.value);
                if (status !== "sending") setStatus("idle");
              }}
            />
            <div className="support-idea-row">
              <span className="support-idea-status" role="status">
                {status === "sent" && t("support.ideaSent")}
                {status === "error" && t("support.ideaError")}
              </span>
              <button
                type="submit"
                className="support-idea-send"
                disabled={!idea.trim() || status === "sending"}
              >
                {status === "sending" ? "…" : t("support.ideaSend")}
              </button>
            </div>
          </form>
          <button
            type="button"
            className="support-privacy-link"
            onClick={onOpenPrivacy}
          >
            {t("layout.footerPrivacy")}
          </button>
        </div>
      </div>
    </div>
  );
}
