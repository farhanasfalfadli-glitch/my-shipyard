import { useRef, useState } from 'react';
import { AUTOSAVE_SLOT, type SaveSlot } from '../../data/saves';
import { dayToDate, serializeGame, type SaveError } from '../../engine';
import { formatGameDate, formatMoney } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import {
  deleteSlot,
  exportFileName,
  listSlots,
  parseText,
  readSlot,
  writeSlot,
  type LoadResult,
} from '../../store/saves';
import { useUi } from '../../store/uiStore';
import { Button } from './Button';
import { Modal } from './Modal';

type Message = { kind: 'ok' | 'error'; text: string } | null;

/** Dialog simpan/muat: 3 slot + autosave, ekspor/impor `.json`. */
export function SaveDialog() {
  const { lang, t } = useLang();
  const dialog = useUi((s) => s.dialog);
  const setDialog = useUi((s) => s.setDialog);
  const resetUi = useUi((s) => s.reset);
  const game = useGame((s) => s.game);
  const loadGame = useGame((s) => s.loadGame);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState<Message>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  if (dialog === null) return null;

  const mode = dialog;
  const slots = listSlots();
  const close = () => {
    setDialog(null);
  };
  const slotName = (slot: SaveSlot) =>
    slot === AUTOSAVE_SLOT ? t('save.auto') : t('save.slot', { n: slot });
  const errorText = (error: SaveError | 'storage') => t(`save.error.${error}`);
  const refresh = () => {
    setVersion((v) => v + 1);
  };

  const applyLoad = (result: LoadResult) => {
    if (!result.ok) {
      setMessage({ kind: 'error', text: errorText(result.error) });
      return;
    }
    resetUi();
    loadGame(result.state);
  };

  const exportGame = () => {
    if (!game) return;
    const blob = new Blob([serializeGame(game, Date.now())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(game);
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      title={mode === 'save' ? t('save.heading') : t('load.heading')}
      onClose={close}
      testId="save-dialog"
      wide
    >
      <ul className="flex flex-col gap-2" data-version={version}>
        {slots.map((info) => {
          const isAuto = info.slot === AUTOSAVE_SLOT;
          return (
            <li
              key={info.slot}
              data-testid={`slot-${info.slot}`}
              className="flex flex-wrap items-center gap-3 rounded border border-navy-700 bg-navy-800 p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-white">{slotName(info.slot)}</p>
                <p className="truncate text-sm text-steel-400">
                  {info.status === 'empty' && t('save.empty')}
                  {info.status === 'error' && (
                    <span className="text-danger-400">{errorText(info.error)}</span>
                  )}
                  {info.status === 'ok' && (
                    <>
                      {t('save.meta', {
                        company: info.meta.companyName,
                        date: formatGameDate(lang, dayToDate(info.meta.day)),
                        cashUsd: formatMoney(lang, info.meta.cash),
                      })}
                      <br />
                      {t('save.savedAt', {
                        time: new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(info.meta.savedAt)),
                      })}
                    </>
                  )}
                </p>
              </div>
              {mode === 'save' && !isAuto && game && (
                <Button
                  className="!px-3 !py-1.5 text-sm"
                  aria-label={`${t('save.saveHere')} — ${slotName(info.slot)}`}
                  onClick={() => {
                    const ok = writeSlot(info.slot, game);
                    setMessage(
                      ok
                        ? { kind: 'ok', text: t('save.saved', { slot: slotName(info.slot) }) }
                        : { kind: 'error', text: errorText('storage') },
                    );
                    refresh();
                  }}
                >
                  {t('save.saveHere')}
                </Button>
              )}
              {mode === 'load' && info.status === 'ok' && (
                <Button
                  className="!px-3 !py-1.5 text-sm"
                  aria-label={`${t('save.load')} — ${slotName(info.slot)}`}
                  onClick={() => {
                    applyLoad(readSlot(info.slot));
                  }}
                >
                  {t('save.load')}
                </Button>
              )}
              {info.status !== 'empty' && (
                <Button
                  variant="secondary"
                  className="!px-3 !py-1.5 text-sm"
                  aria-label={`${t('save.delete')} — ${slotName(info.slot)}`}
                  onClick={() => {
                    if (!window.confirm(t('save.deleteConfirm'))) return;
                    deleteSlot(info.slot);
                    refresh();
                  }}
                >
                  {t('save.delete')}
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {message && (
        <p
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`mt-3 text-sm ${message.kind === 'error' ? 'text-danger-400' : 'text-steel-300'}`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {mode === 'save' && game && (
          <Button variant="secondary" className="!px-4 !py-2 text-sm" onClick={exportGame}>
            {t('save.export')}
          </Button>
        )}
        {mode === 'load' && (
          <>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              data-testid="import-file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                void file.text().then((text) => {
                  applyLoad(parseText(text));
                });
              }}
            />
            <Button
              variant="secondary"
              className="!px-4 !py-2 text-sm"
              onClick={() => fileInput.current?.click()}
            >
              {t('save.import')}
            </Button>
          </>
        )}
        <Button variant="secondary" className="!px-4 !py-2 text-sm" onClick={close}>
          {t('save.close')}
        </Button>
      </div>
    </Modal>
  );
}
