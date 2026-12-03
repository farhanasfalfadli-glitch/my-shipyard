import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_LANG, isLang, t, type Lang, type MessageKey } from './index';

const STORAGE_KEY = 'my-shipyard.lang';

function readStoredLang(): Lang {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLang(stored) ? stored : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

export function useLang() {
  const [lang, setLangState] = useState<Lang>(readStoredLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Penyimpanan bisa diblokir (mode privat); bahasa tetap berlaku untuk sesi ini.
    }
  }, [lang]);

  const translate = useCallback(
    (key: MessageKey, params?: Readonly<Record<string, string | number>>) => t(lang, key, params),
    [lang],
  );

  return { lang, setLang: setLangState, t: translate };
}
