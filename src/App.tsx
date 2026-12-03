import { useLang } from './i18n/useLang';
import { TitleScreen } from './ui/screens/TitleScreen';

export function App() {
  const { lang, setLang, t } = useLang();
  return <TitleScreen lang={lang} onLangChange={setLang} t={t} />;
}
