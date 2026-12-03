import { useCallback } from 'react';
import { create } from 'zustand';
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

interface LangState {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

const useLangStore = create<LangState>()((set) => ({
  lang: typeof window === 'undefined' ? DEFAULT_LANG : readStoredLang(),
  setLang: (lang) => {
    set({ lang });
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Penyimpanan bisa diblokir (mode privat); bahasa tetap berlaku untuk sesi ini.
    }
  },
}));

export type Translate = (
  key: MessageKey,
  params?: Readonly<Record<string, string | number>>,
) => string;

export function useLang(): { lang: Lang; setLang: (lang: Lang) => void; t: Translate } {
  const lang = useLangStore((s) => s.lang);
  const setLang = useLangStore((s) => s.setLang);
  const translate = useCallback<Translate>((key, params) => t(lang, key, params), [lang]);
  return { lang, setLang, t: translate };
}

export function syncDocumentLang(): void {
  document.documentElement.lang = useLangStore.getState().lang;
}
