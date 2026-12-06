import { berthSchedule, dayToDate, type GameState, type Project } from '../../engine';
import { formatGameDate } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { shipLabel } from '../format';

const MIN_SPAN_DAYS = 120;

/** Gantt per slipway/dock: bar kontrak (tanda tangan → tenggat) + garis hari ini. */
export function BerthGantt({ game }: { game: GameState }) {
  const { lang, t } = useLang();
  const { rows, waiting } = berthSchedule(game);
  const all = [...rows.flatMap((r) => r.projects), ...waiting];
  const start = Math.min(game.day, ...all.map((p) => p.signedDay));
  const end = Math.max(start + MIN_SPAN_DAYS, ...all.map((p) => p.deadlineDay + 7));
  const span = end - start;
  const pct = (day: number) => `${String(((day - start) / span) * 100)}%`;
  const date = (day: number) => formatGameDate(lang, dayToDate(day));

  if (rows.length === 0) return <p className="text-sm text-steel-400">{t('gantt.empty')}</p>;

  const lanes: { key: string; label: string; projects: Project[] }[] = [
    ...rows.map((r) => ({
      key: r.berth.id,
      label: t(`facility.${r.berth.kind}`),
      projects: r.projects,
    })),
    ...(waiting.length > 0
      ? [{ key: 'waiting', label: t('gantt.waiting'), projects: waiting }]
      : []),
  ];

  return (
    <div data-testid="gantt">
      <div className="mb-1 flex justify-between pl-36 font-mono text-xs text-steel-400">
        <span>{date(start)}</span>
        <span>{date(end)}</span>
      </div>
      <ul className="flex flex-col gap-1">
        {lanes.map((lane) => (
          <li key={lane.key} className="flex items-center gap-2 text-sm">
            <span className="w-34 shrink-0 truncate text-steel-300">{lane.label}</span>
            <div className="relative h-7 flex-1 rounded bg-navy-950">
              {lane.projects.length === 0 && (
                <span className="absolute inset-y-0 left-2 flex items-center text-xs text-steel-500">
                  {t('gantt.idle')}
                </span>
              )}
              {lane.projects.map((p) => {
                const label = t('gantt.bar', {
                  ship: shipLabel(t, p.shipType),
                  from: date(p.signedDay),
                  to: date(p.deadlineDay),
                });
                const late = game.day > p.deadlineDay;
                return (
                  <div
                    key={p.id}
                    title={label}
                    aria-label={label}
                    className={`absolute inset-y-1 overflow-hidden rounded px-1 text-xs leading-5 text-navy-950 ${
                      late ? 'bg-danger-400' : p.kind === 'repair' ? 'bg-sea-500' : 'bg-safety-500'
                    }`}
                    style={{
                      left: pct(p.signedDay),
                      width: pct(start + Math.max(1, p.deadlineDay - p.signedDay)),
                    }}
                  >
                    {shipLabel(t, p.shipType)}
                  </div>
                );
              })}
              <div
                role="img"
                aria-label={t('gantt.today')}
                className="absolute inset-y-0 w-0.5 bg-white"
                style={{ left: pct(game.day) }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
