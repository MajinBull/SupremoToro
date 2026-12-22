import Dialog from "./Dialog.jsx";
import { useI18n } from "../i18n/I18nContext.jsx";

export default function PrivacyModal({ onClose }) {
  const { t } = useI18n();
  return (
    <Dialog title={t("privacy.title")} onClose={onClose}>
      <div className="dialog-body">
        <p>{t("privacy.p1")}</p>
        <p>{t("privacy.p2")}</p>
        <p className="text-small">{t("privacy.footer")}</p>
      </div>
    </Dialog>
  );
}
