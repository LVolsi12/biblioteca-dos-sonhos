// Ponto de partida: carrega o catálogo, liga as rotas às telas e registra o Service Worker.

import { h } from './ui.js';
import { startRouter, go, parse, paths } from './router.js';
import { player } from './player.js';
import { loadCatalog, libraryScreen, storyScreen } from './library.js';
import { playerScreen, createMiniPlayer } from './player-screen.js';
import { installScreen } from './install.js';

const root = document.getElementById('screen');
const syncMini = createMiniPlayer(document.getElementById('mini-player'));
const scrollPositions = new Map();

let catalog = null;
let screen = null;
let onPlayer = false;

/** Escolhe a tela de um endereço. Devolve null quando o endereço leva a outro lugar. */
function resolve(hash) {
  const { name, params } = parse(hash);
  if (name === 'biblioteca') return libraryScreen(catalog);
  if (name === 'instalar') return installScreen();

  const story = catalog.findStory(params[0]);
  if (name === 'historia' && story) return storyScreen(story);

  const track = catalog.findTrack(params.join('/'));
  if (name === 'ouvir' && track) {
    // Só existe um reprodutor. Voltar pelo histórico até outra faixa não interrompe a atual.
    if (player.active && !player.isCurrent(track.key)) {
      go(paths.player(player.track), { replace: true });
      return null;
    }
    player.prepare(track);
    return playerScreen(track);
  }
  go(paths.library, { replace: true });
  return null;
}

function show(hash, previous) {
  if (previous !== null) scrollPositions.set(previous, window.scrollY);
  const next = resolve(hash);
  if (!next) return;

  screen = next;
  onPlayer = parse(hash).name === 'ouvir';
  screen.sync();
  root.replaceChildren(screen.el);
  syncMini(!onPlayer);

  document.title = screen.title ? `${screen.title} · ${catalog.name}` : catalog.name;
  window.scrollTo(0, onPlayer ? 0 : scrollPositions.get(hash) ?? 0);
  if (previous !== null) root.querySelector('h1')?.focus({ preventScroll: true });
}

player.on('state', () => {
  screen?.sync();
  syncMini(!onPlayer);
});
player.on('time', () => screen?.syncTime?.());

async function open() {
  root.replaceChildren(h('p', { class: 'notice', role: 'status' }, 'Abrindo a biblioteca…'));
  try {
    catalog = await loadCatalog();
  } catch {
    root.replaceChildren(
      h('p', { class: 'notice', role: 'alert' }, 'Não foi possível abrir a biblioteca.'),
      h('button', { class: 'button', type: 'button', onclick: open }, 'Tentar novamente'));
    return;
  }
  startRouter(show);
}

open();

if ('serviceWorker' in navigator && window.isSecureContext) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).catch(() => {
      // Sem Service Worker a biblioteca funciona igual, apenas não abre offline.
    });
  });
}
