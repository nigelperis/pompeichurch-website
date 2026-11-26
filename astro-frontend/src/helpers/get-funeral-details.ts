import { Locale } from "~/enums/locale";
import { useTranslations } from "~/i18n/utils";

const WEEKDAY_KEYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

function formatTimeTo12Hour(time: string, lang: Locale) {
  const [hour, minute] = time.split(":").map(Number);
  const t = useTranslations(lang);
  const period = hour >= 12 ? t("time.pm") : t("time.am");
  const h = hour % 12 || 12;
  return `${h}:${minute.toString().padStart(2, "0")} ${period}`;
}

export function getFuneralDetails(
  lang: Locale,
  funeralDate: string | null,
  homeTime: string | null,
  massTime: string | null,
  startsFromChurch?: boolean,
) {
  const t = useTranslations(lang);
  const dateObj = funeralDate ? parseDateOnly(funeralDate) : null;

  const weekdayKey = dateObj ? WEEKDAY_KEYS[dateObj.getDay()] : null;

  const formattedDate = dateObj
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
        .format(dateObj)
        .replace(/\//g, "-")
    : null;

  const datePrefix = weekdayKey
    ? `${t(`funeral.weekday.${weekdayKey}`)} (${formattedDate}), `
    : "";
  const homeT = homeTime ? formatTimeTo12Hour(homeTime, lang) : null;
  const massT = massTime ? formatTimeTo12Hour(massTime, lang) : null;
  const withTime = (key: string, time: string) =>
    t(key).replace("{time}", time);

  if (lang === Locale.KOK) {
    if (!homeT && !massT) {
      return `${datePrefix}${t("funeral.informed-soon")}`;
    }

    if (startsFromChurch) {
      return `${datePrefix}${
        homeT ? withTime("funeral.church-arrival", homeT) : ""
      }${homeT && massT ? ", " : ""}${
        massT ? withTime("funeral.mass", massT) : ""
      }`;
    }

    return `${datePrefix}${
      homeT ? withTime("funeral.cortege-leaves", homeT) : ""
    }${homeT && massT ? ", " : ""}${
      massT ? withTime("funeral.mass-at-church", massT) : ""
    }`;
  }
  if (!homeT && !massT) {
    return `${datePrefix}${t("funeral.informed-soon")}`;
  }

  if (startsFromChurch) {
    return `${datePrefix}${
      homeT ? withTime("funeral.church-arrival", homeT) : ""
    }${homeT && massT ? ", followed by " : ""}${
      massT ? withTime("funeral.mass", massT) : ""
    }.`;
  }

  return `${datePrefix}${
    homeT ? withTime("funeral.cortege-leaves", homeT) : ""
  }${homeT && massT ? ", followed by " : ""}${
    massT ? withTime("funeral.mass-at-church", massT) : ""
  }.`;
}

export function parseDateOnly(date?: string | null): Date | null {
  if (!date || typeof date !== "string") return null;

  const parts = date.split("-");
  if (parts.length !== 3) return null;

  const [y, m, d] = parts.map(Number);
  if (!y || !m || !d) return null;

  const parsed = new Date(y, m - 1, d);
  return isNaN(parsed.getTime()) ? null : parsed;
}
