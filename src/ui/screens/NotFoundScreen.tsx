import { useLang } from '../../i18n/langStore';

/** Halaman 404: alamat selain beranda (game ini tidak punya rute lain). */
export function NotFoundScreen() {
  const { t } = useLang();
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <p className="text-sm font-semibold tracking-[0.3em] text-safety-400 uppercase">404</p>
      <h1 className="text-3xl font-extrabold text-white">{t('notFound.title')}</h1>
      <p className="max-w-md text-steel-300">{t('notFound.body')}</p>
      <a
        href="/"
        className="rounded-md bg-safety-500 px-4 py-2 font-semibold text-navy-950 hover:bg-safety-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {t('notFound.back')}
      </a>
    </main>
  );
}
