// Catálogo (data/stories.json) e as telas Biblioteca e História.

import { h, icon, setIcon, setText, clock, approxDuration, roman } from './ui.js';
import { getProgress, resumePosition, resumableKeys } from './storage.js';
import { player } from './player.js';
import { go, paths } from './router.js';
import { isStandalone } from './install.js';

/* Catálogo ------------------------------------------------------------------ */

const url = (path) => new URL(path, document.baseURI).href;
const isFilled = (value) => typeof value === 'string' && value.trim() !== '';

function buildTrack(story, raw, chapterNumber) {
  const isFull = chapterNumber === null;
  return {
    key: `${story.id}/${raw.id}`,
    id: raw.id,
    storyId: story.id,
    title: raw.title,
    displayTitle: isFull ? story.title : raw.title,
    // "label" é opcional no JSON; sem ele, os capítulos são numerados pela ordem.
    label: isFull ? 'História completa' : raw.label || `Capítulo ${chapterNumber}`,
    isFull,
    narrator: story.narrator,
    src: url(raw.src),
    cover: story.cover,
    playerArt: story.playerArt,
    artwork: story.lockScreenCover,
    estimatedDuration: raw.estimatedDuration,
  };
}

const validTrack = (raw) => raw && isFilled(raw.id) && isFilled(raw.src) && isFilled(raw.title);

function buildStory(raw, library) {
  const story = {
    id: raw.id,
    volume: raw.volume,
    title: raw.title,
    narrator: raw.narrator || library.narrator,
    cover: url(raw.cover),
    playerArt: url(raw.playerArt || raw.cover),
    lockScreenCover: url(raw.lockScreenCover || './assets/icons/icon-512.png'),
  };
  story.full = buildTrack(story, { estimatedDuration: raw.estimatedDuration, ...raw.fullAudio }, null);
  story.chapters = (raw.chapters ?? []).filter(validTrack).map((chapter, index) => buildTrack(story, chapter, index + 1));
  return story;
}

export async function loadCatalog() {
  const response = await fetch('./data/stories.json');
  if (!response.ok) throw new Error('catalog');
  const data = await response.json();
  const stories = data.stories
    .filter((raw) => raw && isFilled(raw.id) && isFilled(raw.title) && isFilled(raw.cover) && validTrack(raw.fullAudio))
    .map((raw) => buildStory(raw, data.library));
  if (!stories.length) throw new Error('catalog');
  return {
    ...data.library,
    stories,
    findStory: (id) => stories.find((story) => story.id === id),
    findTrack(key) {
      for (const story of stories) {
        const track = [story.full, ...story.chapters].find((item) => item.key === key);
        if (track) return track;
      }
      return undefined;
    },
  };
}

/** Duração real, se o arquivo já foi carregado alguma vez; senão, a estimativa. */
const durationOf = (track) => approxDuration(getProgress(track.key)?.duration ?? track.estimatedDuration);

function listen(track, options) {
  player.play(track, options);
  go(paths.player(track));
}

/* Tela 1: Biblioteca ----------------------------------------------------------- */

export function libraryScreen(catalog) {
  const resume = h('div');

  function sync() {
    // A barra compacta já oferece a retomada quando há algo carregado.
    const key = player.active ? null : resumableKeys().find((item) => catalog.findTrack(item));
    if (!key) return resume.replaceChildren();
    const track = catalog.findTrack(key);
    const position = resumePosition(key);
    resume.replaceChildren(
      h('button', { class: 'resume', type: 'button', onclick: () => listen(track) },
        icon('playCircle'),
        h('span', {},
          h('strong', {}, 'Continuar ouvindo'),
          h('span', { class: 'resume__title' }, track.displayTitle),
          h('span', { class: 'resume__where' }, `${track.label} · parou em\u00a0${clock(position)}`))));
  }

  const el = h('div', {},
    h('header', { class: 'library-header' },
      h('img', { class: 'library-logo', src: './assets/icons/logo.svg', alt: '', width: 160, height: 180 }),
      h('h1', { tabindex: -1 }, catalog.name),
      h('p', {}, catalog.dedication),
      h('img', { class: 'fleuron', src: './assets/illustrations/fleuron.svg', alt: '', width: 140, height: 28 })),
    resume,
    h('div', { class: 'volumes' }, catalog.stories.map((story) =>
      h('article', { class: 'volume' },
        h('img', { class: 'volume__cover', src: story.cover, alt: '', width: 320, height: 190 }),
        h('div', { class: 'volume__body' },
          h('p', { class: 'volume__number' }, `Volume ${roman(story.volume)}`),
          h('h2', {}, story.title),
          h('p', { class: 'meta' }, `${durationOf(story.full)} · Narrado por ${story.narrator}`),
          h('a', { class: 'button', href: paths.story(story.id), 'data-nav': 'push', 'aria-label': `Abrir história: ${story.title}` },
            'Abrir história', icon('chevronRight')))))),
    !isStandalone() && h('footer', { class: 'library-footer' },
      h('a', { class: 'text-link', href: paths.install, 'data-nav': 'push' }, icon('phone'), 'Adicionar à tela inicial')));

  return { el, sync, title: null };
}

/* Tela 2: História --------------------------------------------------------------- */

export function storyScreen(story) {
  const { full } = story;
  const mainIcon = h('span', { class: 'icon-slot' });
  const mainText = h('span', {});
  const mainHint = h('small', {});
  const mainLabel = h('span', {}, mainText, mainHint);
  const main = h('button', { class: 'button', type: 'button', onclick: () => listen(full) }, mainIcon, mainLabel);
  const restart = h('button', { class: 'button button--quiet', type: 'button', onclick: () => listen(full, { restart: true }) },
    'Ouvir desde o início');

  const rows = story.chapters.map((track) => {
    const rowIcon = h('span', { class: 'icon-slot' });
    const meta = h('span', { class: 'chapter__meta' });
    const button = h('button', { class: 'chapter', type: 'button', onclick: () => listen(track) },
      rowIcon, h('span', {}, h('span', { class: 'chapter__title' }, track.title), meta));
    return { track, rowIcon, meta, button };
  });

  /** O que dizer sobre uma faixa: em andamento agora, interrompida, concluída ou nada. */
  function situation(track) {
    if (player.active && player.isCurrent(track.key)) {
      return player.status === 'paused'
        ? { current: true, text: `Em pausa em ${clock(player.position)}` }
        : { current: true, playing: true, text: 'Tocando agora' };
    }
    const position = resumePosition(track.key);
    if (position !== null) return { resume: true, text: `Parou em ${clock(position)}` };
    if (getProgress(track.key)?.completed) return { text: '✓ Já ouvido' };
    return {};
  }

  function sync() {
    const state = situation(full);
    const inProgress = Boolean(state.current || state.resume);
    setIcon(mainIcon, 'play');
    setText(mainText, state.playing ? 'Voltar a ouvir' : inProgress ? 'Continuar história completa' : 'Ouvir história completa');
    setText(mainHint, inProgress ? state.text : '');
    mainHint.hidden = !inProgress;
    restart.hidden = !inProgress || Boolean(state.playing);

    for (const { track, rowIcon, meta, button } of rows) {
      const row = situation(track);
      setIcon(rowIcon, 'playCircle');
      setText(meta, [durationOf(track), row.text].filter(Boolean).join(' · '));
      button.classList.toggle('chapter--current', Boolean(row.current));
    }
  }

  const el = h('div', {},
    h('nav', { 'aria-label': 'Voltar' },
      h('a', { class: 'text-link', href: paths.library, 'data-nav': 'up' }, icon('arrowLeft'), 'Biblioteca')),
    h('header', { class: 'story-head' },
      h('h1', { tabindex: -1 }, story.title),
      h('p', { class: 'meta' }, `Volume ${roman(story.volume)} · ${durationOf(full)}`),
      h('p', { class: 'meta' }, `Narrado por ${story.narrator}`)),
    h('div', { class: 'story-actions' }, main, restart),
    rows.length > 0 && h('section', { class: 'chapters', 'aria-labelledby': 'chapters-title' },
      h('h2', { id: 'chapters-title' }, 'Ouvir por capítulos'),
      h('ol', { role: 'list' }, rows.map(({ button }) => h('li', {}, button)))));

  return { el, sync, title: story.title };
}
