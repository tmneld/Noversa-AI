import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

const STORAGE_KEY = "noversa-lang";
const VALID_LANGS = ["ar", "en", "fr", "es"] as const;
type Language = (typeof VALID_LANGS)[number];

function isValidLang(v: string | null): v is Language {
  return VALID_LANGS.includes(v as Language);
}

export function useLanguage() {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((v) => {
      if (isValidLang(v)) setLangState(v);
    });
  }, []);

  const setLang = (l: Language) => {
    setLangState(l);
    AsyncStorage.setItem(STORAGE_KEY, l);
  };

  return { lang, setLang };
}
