/** Tutorial interaktif 7 langkah (brief §5): terima tender pertama → serahkan tugboat pertama. */
export type TutorialStepId =
  'bid' | 'win' | 'materials' | 'workforce' | 'build' | 'outfitting' | 'deliver';

/** Layar yang disarankan pada tiap langkah (id layar UI). */
export type TutorialScreen = 'tenders' | 'projects' | 'warehouse' | 'workforce' | 'shipyard';

export const TUTORIAL_STEPS: readonly { id: TutorialStepId; screen: TutorialScreen }[] = [
  { id: 'bid', screen: 'tenders' },
  { id: 'win', screen: 'tenders' },
  { id: 'materials', screen: 'warehouse' },
  { id: 'workforce', screen: 'workforce' },
  { id: 'build', screen: 'shipyard' },
  { id: 'outfitting', screen: 'projects' },
  { id: 'deliver', screen: 'projects' },
];

/** `tutorialStep` = indeks langkah aktif; FINISHED = semua selesai (kartu ucapan); -1 = ditutup/dilewati. */
export const TUTORIAL_FINISHED = TUTORIAL_STEPS.length;
export const TUTORIAL_OFF = -1;
