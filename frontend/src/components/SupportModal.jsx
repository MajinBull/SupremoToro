import { useId, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import Dialog from "./Dialog.jsx";
import { getFirestoreDb } from "../firebase/client.js";
import { useI18n } from "../i18n/I18nContext.jsx";

const REVOLUT_URL = "https://revolut.me/edoard8zf2";
const IDEA_MAX = 1000;

export default function SupportModal({ onClose, onOpenPrivacy }) {
  const { t, locale } = useI18n();
  const ideaId = useId();
  const [idea, setIdea] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error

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

  return (
    <Dialog title={t("support.title")} onClose={onClose}>
      <div className="dialog-body">
        <p>{t("support.p1")}</p>
        <p>{t("support.p2")}</p>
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
        <p>{t("support.p3")}</p>
        <p>{t("support.p4")}</p>
        <div className="support-actions">
          <a
            className="btn btn--solid support-cta"
            href={REVOLUT_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("support.cta")}
          </a>
          <button type="button" className="btn" onClick={onClose}>
            {t("support.later")}
          </button>
        </div>
        <p className="text-small">
          {t("support.payNote")}
        </p>

        <form className="support-idea" onSubmit={sendIdea}>
          <label className="support-idea-label" htmlFor={ideaId}>
            {t("support.ideaLabel")}
          </label>
          <textarea
            id={ideaId}
            className="field support-idea-input"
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
            <span className="text-small" role="status">
              {status === "sent" && t("support.ideaSent")}
              {status === "error" && t("support.ideaError")}
            </span>
            <button
              type="submit"
              className="btn"
              disabled={!idea.trim() || status === "sending"}
            >
              {status === "sending" ? "…" : t("support.ideaSend")}
            </button>
          </div>
        </form>
        <button
          type="button"
          className="link-btn support-privacy"
          onClick={onOpenPrivacy}
        >
          {t("layout.footerPrivacy")}
        </button>
      </div>
    </Dialog>
  );
}
