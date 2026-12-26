"use client";

import { localizedPath } from "~/helpers/page-urls";
import { Locale } from "~/enums/locale";
import { cn } from "~/helpers/cn";

interface Language {
  code: Locale;
  name: string;
  label: string;
}

const LANGUAGES: Language[] = [
  { code: Locale.EN, name: "English", label: "Switch to English" },
  { code: Locale.KOK, name: "ಕೊಂಕಣಿ", label: "Switch to Konkani" },
];

interface Props {
  currentLocale: Locale;
  pathname: string;
  search: string;
}

export function LanguageSwitcher({ currentLocale, pathname, search }: Props) {
  return (
    <div className="inline-flex rounded-full bg-yellow-400 p-0.5 shadow-sm">
      <div className="flex gap-0 rounded-full text-sm font-semibold">
        {LANGUAGES.map((language) => (
          <a
            key={language.code}
            href={localizedPath(pathname, language.code) + search}
            hrefLang={language.code}
            onClick={(event) => {
              event.currentTarget.hash = window.location.hash;
            }}
            className={cn(
              "px-3 py-2 rounded-full transition-all duration-300 cursor-pointer font-medium",
              currentLocale === language.code
                ? "bg-white text-black shadow-md"
                : "text-black hover:text-black/90",
              language.code === Locale.KOK
                ? "font-noto-sans-kannada pt-2.75 pb-1.25"
                : "font-roboto",
            )}
            aria-label={language.label}
            aria-current={currentLocale === language.code ? "page" : undefined}
          >
            {language.name}
          </a>
        ))}
      </div>
    </div>
  );
}
