// Tela 3: Reprodutor, e a barra compacta exibida nas outras telas.
// Aqui só se desenha o estado de player.js; nada decide o que está tocando.

import { h, icon, setIcon, setText, clock, spokenTime } from './ui.js';
import { player, SKIP, MESSAGES } from './player.js';
import { RATES } from './storage.js';
import { paths } from './router.js';

const RATE_NAMES = { 0.75: 'Mais devagar', 1: 'Normal', 1.25: 'Mais rápido' };
const rateText = (rate) => `${String(rate).replace('.', ',')}×`;

const MAIN = {
  playing: ['pause', 'Pausar'],
  loading: ['pause', 'Pausar'],
  paused: ['play', 'Reproduzir'],
  ended: ['play', 'Ouvir novamente'],
  error: ['retry', 'Tentar novamente'],
};

export function playerScreen(track) {
  let scrubbing = false;
  let spokenAt = null;

  /* Barra de progresso */
  const slider = h('input', { type: 'range', min: 0, max: 1, step: 1, value: 0, 'aria-label': 'Posição da história' });
  const elapsed = h('span', {}, '0:00');
  const total = h('span', {}, '--:--');

  function drawPosition(position) {
    const duration = player.duration ?? 0;
    setText(elapsed, clock(position));
    slider.style.setProperty('--progress', duration ? `${(position / duration) * 100}%` : '0%');
    // O texto falado muda em passos largos, para o leitor de tela não narrar cada segundo.
    const step = Math.floor(position / 15);
    if (scrubbing || step !== spokenAt) {
      spokenAt = step;
      slider.setAttribute('aria-valuetext', `${spokenTime(position)} de ${spokenTime(duration)}`);
    }
  }

  function syncTime() {
    const { duration, position } = player;
    slider.disabled = duration === null || player.error !== null;
    if (duration !== null) {
      const max = String(Math.max(1, Math.floor(duration)));
      if (slider.max !== max) { slider.max = max; spokenAt = null; }
    }
    setText(total, duration === null ? '--:--' : clock(duration));
    if (scrubbing) return;
    slider.value = Math.round(position);
    drawPosition(position);
  }

  function commit(value) {
    scrubbing = false;
    player.seekTo(value);
    spokenAt = null;
    syncTime();
  }

  slider.addEventListener('input', () => { scrubbing = true; drawPosition(Number(slider.value)); });
  slider.addEventListener('change', () => commit(Number(slider.value)));
  slider.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
    if (!step) return;
    event.preventDefault();
    commit(player.position + step);
  });
  // No iPhone, tocar na barra não move o controle nativo. Um toque curto e parado passa a mover.
  let touchStart = null;
  slider.addEventListener('pointerdown', (event) => {
    touchStart = event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY, value: slider.value } : null;
  });
  slider.addEventListener('pointercancel', () => { touchStart = null; scrubbing = false; syncTime(); });
  slider.addEventListener('pointerup', (event) => {
    if (!touchStart || slider.disabled) return;
    const still = Math.hypot(event.clientX - touchStart.x, event.clientY - touchStart.y) < 8;
    const box = slider.getBoundingClientRect();
    const thumb = 30;
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left - thumb / 2) / (box.width - thumb)));
    const onThumb = Math.abs(ratio * (box.width - thumb) - (touchStart.value / slider.max) * (box.width - thumb)) < 24;
    touchStart = null;
    if (still && !onThumb) commit(ratio * player.duration);
  });

  /* Controles */
  const skipButton = (name, seconds, label) => h('button', {
    class: 'control control--skip', type: 'button', 'aria-label': `${label} ${SKIP} segundos`, onclick: () => player.skip(seconds),
  }, icon(name), h('span', {}, label, h('br'), `${SKIP} s`));
  const back = skipButton('back', -SKIP, 'Voltar');
  const forward = skipButton('forward', SKIP, 'Avançar');
  const mainIcon = h('span', { class: 'control__disc' });
  const mainText = h('span', {});
  const main = h('button', { class: 'control control--main', type: 'button', onclick: () => player.toggle() }, mainIcon, mainText);

  /* Avisos: só mudanças relevantes passam por aqui */
  const status = h('div', { class: 'player__status', role: 'status' });
  let statusShown = '';
  function showStatus(text, isError) {
    if (text === statusShown) return;
    statusShown = text;
    status.classList.toggle('is-error', isError);
    status.replaceChildren(...(isError ? [icon('alert'), h('span', {}, text)] : [text]));
  }

  /* Velocidade */
  const speedText = h('span', {});
  const speedOptions = h('fieldset', { class: 'speed__options', id: 'speed-options', hidden: true },
    h('legend', { class: 'visually-hidden' }, 'Velocidade da narração'),
    RATES.map((rate) => h('label', { class: 'speed__option' },
      h('input', { type: 'radio', name: 'rate', value: rate, onchange: () => player.setRate(rate) }),
      h('span', {}, `${RATE_NAMES[rate]} (${rateText(rate)})`))));
  const speedToggle = h('button', {
    class: 'speed__toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'speed-options',
    onclick() {
      speedOptions.hidden = !speedOptions.hidden;
      speedToggle.setAttribute('aria-expanded', String(!speedOptions.hidden));
    },
  }, speedText, icon('chevronDown'));

  function sync() {
    const state = player.status;
    const [mainName, mainLabel] = MAIN[state] ?? MAIN.paused;
    setIcon(mainIcon, mainName);
    setText(mainText, mainLabel);

    const canSkip = player.duration !== null && !player.error;
    for (const button of [back, forward]) button.setAttribute('aria-disabled', String(!canSkip));

    if (player.error) showStatus(MESSAGES[player.error], true);
    else if (state === 'loading') showStatus('Preparando o áudio…', false);
    else if (state === 'ended') showStatus(track.isFull ? 'Fim da história.' : 'Fim do capítulo.', false);
    else showStatus('', false);

    setText(speedText, `Velocidade: ${rateText(player.rate)}`);
    for (const input of speedOptions.querySelectorAll('input')) input.checked = Number(input.value) === player.rate;
    syncTime();
  }

  const el = h('div', { class: 'player' },
    h('nav', { class: 'player__back', 'aria-label': 'Voltar' },
      h('a', { class: 'text-link', href: paths.story(track.storyId), 'data-nav': 'up' }, icon('arrowLeft'), 'Voltar à história')),
    h('img', { class: 'player__art', src: track.playerArt, alt: '', width: 320, height: 190 }),
    h('p', { class: 'meta' }, track.label),
    h('h1', { tabindex: -1 }, track.displayTitle),
    h('p', { class: 'meta' }, `Narrado por ${track.narrator}`),
    h('div', { class: 'progress' }, slider, h('div', { class: 'progress__times', 'aria-hidden': 'true' }, elapsed, total)),
    h('div', { class: 'controls', role: 'group', 'aria-label': 'Controles de reprodução' }, back, main, forward),
    status,
    h('div', { class: 'speed' }, speedToggle, speedOptions),
    h('p', { class: 'player__note' }, 'Você pode bloquear a tela enquanto ouve.'));

  return { el, sync, syncTime, title: track.displayTitle };
}

/* Barra compacta ------------------------------------------------------------------ */

export function createMiniPlayer(root) {
  const title = h('span', { class: 'mini__title' });
  const open = h('a', { class: 'mini__open', 'data-nav': 'push' }, title, h('span', { class: 'mini__hint' }, 'Abrir reprodutor'));
  const toggle = h('button', { class: 'mini__toggle', type: 'button', onclick: () => player.toggle() });
  root.append(h('div', { class: 'mini__row' }, open, toggle));

  return function sync(allowed) {
    const visible = allowed && player.active;
    root.hidden = !visible;
    document.body.classList.toggle('has-mini', visible);
    if (!visible) return;
    setText(title, player.track.displayTitle);
    open.setAttribute('href', paths.player(player.track));
    const [name, label] = MAIN[player.status];
    setIcon(toggle, name);
    toggle.setAttribute('aria-label', label);
  };
}
