// Motor de áudio: uma única instância de HTMLAudioElement, sem depender de nenhuma tela.
// Quem quiser acompanhar escuta "state" (mudanças relevantes) e "time" (progresso).

import { getProgress, saveProgress, resumePosition, getRate, saveRate } from './storage.js';

export const SKIP = 15;
const SAVE_EVERY = 5; // segundos de áudio

export const MESSAGES = {
  missing: 'Este áudio ainda não está disponível. Tente novamente mais tarde.',
  connection: 'Não foi possível carregar o áudio. Verifique sua conexão e tente novamente.',
};

const audio = document.getElementById('audio');
const events = new EventTarget();
const mediaSession = navigator.mediaSession ?? null;

let track = null;
let error = null;       // chave de MESSAGES
let waiting = false;    // pediu para tocar e o som ainda não saiu
let started = false;    // já houve reprodução nesta faixa: decide se a barra compacta aparece
let pendingSeek = null; // posição a aplicar assim que o áudio permitir
let lastSaved = 0;

const emit = (type) => events.dispatchEvent(new Event(type));

/* Leitura ------------------------------------------------------------------ */

export const player = {
  on: (type, listener) => events.addEventListener(type, listener),
  get track() { return track; },
  get error() { return error; },
  get rate() { return audio.playbackRate; },
  get duration() { return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null; },
  get position() { return pendingSeek ?? audio.currentTime; },
  /** idle | error | ended | loading | playing | paused — sempre derivado do elemento de áudio. */
  get status() {
    if (!track) return 'idle';
    if (error) return 'error';
    if (audio.ended) return 'ended';
    if (audio.paused) return 'paused';
    return waiting ? 'loading' : 'playing';
  },
  /** Há algo em andamento que justifique a barra compacta? */
  get active() { return started && ['loading', 'playing', 'paused'].includes(this.status); },
  isCurrent: (key) => track?.key === key,

  prepare, play, toggle, seekTo, skip, setRate,
};

/* Comandos ------------------------------------------------------------------ */

function load(nextTrack, from) {
  save();
  track = nextTrack;
  error = null;
  waiting = false;
  started = false;
  pendingSeek = from > 0 ? from : null;
  lastSaved = from || 0;
  audio.src = track.src;
  audio.load();
  setMetadata();
}

/** Deixa a faixa pronta, sem tocar (ex.: página recarregada na tela do reprodutor). */
function prepare(nextTrack) {
  if (track?.key === nextTrack.key) return;
  load(nextTrack, resumePosition(nextTrack.key) ?? 0);
  emit('state');
}

/** Toca uma faixa. Deve ser chamada diretamente em um toque do usuário (exigência do Safari). */
function play(nextTrack, { restart = false } = {}) {
  const same = track?.key === nextTrack.key && !error;
  if (!same) load(nextTrack, restart ? 0 : resumePosition(nextTrack.key) ?? 0);
  else if (restart) seekTo(0);
  start();
}

function start() {
  if (error) load(track, player.position || resumePosition(track.key) || 0);
  started = true;
  waiting = audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA;
  const attempt = audio.play();
  emit('state');
  attempt?.catch((reason) => {
    // AbortError: outra ação chegou antes. NotAllowedError: o navegador pediu novo toque;
    // o botão já mostra "Reproduzir". Nos demais casos a faixa não pôde ser carregada.
    if (reason.name === 'AbortError') return;
    if (reason.name === 'NotSupportedError') {
      fail();
      return;
    }
    waiting = false;
    emit('state');
  });
}

function toggle() {
  if (!track) return;
  if (audio.paused || error) start();
  else audio.pause();
}

function seekTo(seconds) {
  const { duration } = player;
  if (duration === null) {
    pendingSeek = seconds > 0 ? seconds : null;
    return;
  }
  pendingSeek = null;
  audio.currentTime = Math.min(Math.max(0, seconds), duration);
  emit('time');
}

function skip(seconds) {
  if (player.duration !== null && !error) seekTo(player.position + seconds);
}

function setRate(rate) {
  audio.defaultPlaybackRate = rate; // sobrevive ao carregamento de outra faixa
  audio.playbackRate = rate;
  saveRate(rate);
}

/* Progresso ------------------------------------------------------------------ */

function save() {
  // Com uma retomada pendente, currentTime ainda é 0: salvar agora apagaria o progresso.
  if (!track || !started || error || pendingSeek !== null || audio.ended || player.duration === null) return;
  lastSaved = audio.currentTime;
  saveProgress(track, { position: audio.currentTime, duration: player.duration, playedAt: Date.now() });
}

function applyPendingSeek() {
  if (pendingSeek === null) return;
  const { duration } = player;
  if (duration === null) return;
  // O arquivo pode ter sido trocado por outro mais curto: nesse caso, começa do início.
  if (pendingSeek >= duration - 0.5) {
    pendingSeek = null;
    return;
  }
  audio.currentTime = pendingSeek;
}

/* Falhas ---------------------------------------------------------------------- */

async function fail() {
  if (!track || error) return;
  const failed = track;
  const position = pendingSeek ?? (audio.currentTime || lastSaved);
  waiting = false;
  error = 'connection';
  if (navigator.onLine !== false) {
    // O elemento de áudio não diz o motivo; uma consulta leve distingue "não existe" de "sem rede".
    try {
      const response = await fetch(failed.src, { method: 'HEAD', cache: 'no-store' });
      if (track !== failed || error === null) return;
      const gone = response.status === 404 || response.status === 410;
      const unplayable = response.ok && audio.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED;
      if (gone || unplayable) error = 'missing';
    } catch {
      if (track !== failed || error === null) return;
    }
  }
  pendingSeek = position > 0 ? position : null;
  emit('state');
}

/* Eventos reais do áudio -------------------------------------------------------- */

const handlers = {
  loadedmetadata() {
    applyPendingSeek();
    if (getProgress(track.key)?.duration !== player.duration) saveProgress(track, { duration: player.duration });
    emit('state');
  },
  durationchange: () => emit('time'),
  canplay() {
    applyPendingSeek(); // alguns Safari ignoram a busca feita cedo demais
    if (waiting && audio.paused) waiting = false;
    emit('state');
  },
  play: () => emit('state'),
  playing() {
    waiting = false;
    emit('state');
  },
  waiting() {
    waiting = true;
    emit('state');
  },
  pause() {
    waiting = false;
    save();
    emit('state');
  },
  seeking: () => emit('time'),
  seeked() {
    pendingSeek = null;
    save();
    emit('state');
  },
  timeupdate() {
    if (pendingSeek !== null) return;
    if (Math.abs(audio.currentTime - lastSaved) >= SAVE_EVERY) save();
    emit('time');
  },
  ratechange: () => emit('state'),
  ended() {
    waiting = false;
    lastSaved = 0;
    saveProgress(track, { position: 0, duration: player.duration, completed: true, playedAt: Date.now() });
    emit('state');
  },
  error: () => fail(),
};
for (const [type, handler] of Object.entries(handlers)) {
  audio.addEventListener(type, () => { if (track) handler(); });
}

document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
addEventListener('pagehide', save);

audio.preservesPitch = true;
audio.webkitPreservesPitch = true;
audio.defaultPlaybackRate = getRate();
audio.playbackRate = getRate();

/* Tela bloqueada (Media Session) --------------------------------------------------- */

function setMetadata() {
  if (!mediaSession || !('MediaMetadata' in window)) return;
  mediaSession.metadata = new MediaMetadata({
    title: track.displayTitle,
    artist: track.narrator,
    album: 'Biblioteca dos Sonhos',
    artwork: [{ src: track.artwork, type: 'image/png' }],
  });
}

function syncMediaSession() {
  if (!mediaSession || !track) return;
  mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
  const { duration, position } = player;
  if (duration === null) return;
  try {
    mediaSession.setPositionState?.({ duration, position: Math.min(position, duration), playbackRate: audio.playbackRate });
  } catch {
    // Valores momentaneamente incoerentes durante o carregamento: a próxima mudança corrige.
  }
}
player.on('state', syncMediaSession);

const actions = {
  play: () => { if (track && audio.paused) start(); },
  pause: () => audio.pause(),
  // O sistema informa o salto que está desenhado no botão dele (10 ou 15 s); respeitamos.
  seekbackward: (details) => skip(-(details?.seekOffset || SKIP)),
  seekforward: (details) => skip(details?.seekOffset || SKIP),
  seekto: (details) => { if (Number.isFinite(details?.seekTime)) seekTo(details.seekTime); },
};
for (const [action, handler] of Object.entries(actions)) {
  try {
    mediaSession?.setActionHandler(action, handler);
  } catch {
    // Ação não suportada neste navegador.
  }
}
