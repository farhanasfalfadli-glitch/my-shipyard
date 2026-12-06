import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { syncDocumentLang } from './i18n/langStore';
import { NotFoundScreen } from './ui/screens/NotFoundScreen';
import './index.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Elemen #root tidak ditemukan');
}

/** Game ini hanya punya satu halaman; alamat lain menampilkan 404 (hosting memakai fallback SPA). */
const isHome = ['/', '/index.html'].includes(window.location.pathname);
if (!isHome) {
  syncDocumentLang();
  document.title = '404 · My Shipyard';
}

createRoot(root).render(<StrictMode>{isHome ? <App /> : <NotFoundScreen />}</StrictMode>);
