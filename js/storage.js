// Progresso e preferências no LocalStorage.
// Se o armazenamento falhar, os dados vivem na memória e a reprodução segue normalmente.

const PROGRESS_KEY = 'biblioteca-dos-sonhos:progress:v1';
const PREFERENCES_KEY = 'biblioteca-dos-sonhos:preferences:v1';
export const RATES = [0.75, 1, 1.25];

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isTime = (value) => Number.isFinite(value) && value >= 0;

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return isObject(value) ? value : {};
  } catch {
    return {};
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem espaço ou navegação privada: continua só na memória.
  }
}

function validRecords(raw) {
  const valid = {};
  for (const [key, record] of Object.entries(raw)) {
    if (!isObject(record) || typeof record.storyId !== 'string' || typeof record.trackId !== 'string') continue;
    valid[key] = {
      storyId: record.storyId,
      trackId: record.trackId,
      position: isTime(record.position) ? record.position : 0,
      duration: isTime(record.duration) && record.duration > 0 ? record.duration : null,
      completed: record.completed === true,
      playedAt: isTime(record.playedAt) ? record.playedAt : 0,
    };
  }
  return valid;
}

const progress = validRecords(read(PROGRESS_KEY));
const preferences = read(PREFERENCES_KEY);

export function getProgress(key) {
  return progress[key] ?? null;
}

export function saveProgress(track, changes) {
  progress[track.key] = {
    position: 0,
    duration: null,
    completed: false,
    playedAt: 0,
    ...progress[track.key],
    ...changes,
    storyId: track.storyId,
    trackId: track.id,
  };
  write(PROGRESS_KEY, progress);
}

/** Posição de onde vale a pena continuar, ou null. Ignora os primeiros e os últimos instantes. */
export function resumePosition(key) {
  const record = progress[key];
  if (!record) return null;
  const { position, duration } = record;
  const margin = duration ? Math.min(5, duration * 0.1) : 5;
  if (position < margin) return null;
  if (duration && position > duration - margin) return null;
  return position;
}

/** Chaves com progresso a retomar, da mais recente para a mais antiga. */
export function resumableKeys() {
  return Object.keys(progress)
    .filter((key) => resumePosition(key) !== null)
    .sort((a, b) => progress[b].playedAt - progress[a].playedAt);
}

export function getRate() {
  return RATES.includes(preferences.rate) ? preferences.rate : 1;
}

export function saveRate(rate) {
  preferences.rate = rate;
  write(PREFERENCES_KEY, preferences);
}
