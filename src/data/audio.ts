/** Pengaturan audio (sintesis Web Audio, tanpa berkas suara luar). */
export const AUDIO_MUTE_KEY = 'my-shipyard.muted';
export const AMBIENCE_GAIN = 0.035;
export const AMBIENCE_LOWPASS_HZ = 420;
/** Jeda acak antar bunyi "dentang" logam di ambience (detik). */
export const CLANK_INTERVAL_S = { min: 4, max: 11 } as const;
export const CLANK_GAIN = 0.025;
export const NOTIFY_GAIN = 0.08;
