import Segmented from "./Segmented.jsx";
import { useI18n } from "../i18n/I18nContext.jsx";

export default function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return (
    <Segmented
      label={t("lang.label")}
      value={locale}
      onChange={setLocale}
      options={[
        { value: "it", label: "IT", title: t("lang.it") },
        { value: "en", label: "EN", title: t("lang.en") },
      ]}
    />
  );
}
