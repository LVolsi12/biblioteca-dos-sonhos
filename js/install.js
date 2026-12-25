// Instalação: detecção do modo standalone e tela de instruções.

import { h, icon } from './ui.js';
import { paths } from './router.js';

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

// Melhoria progressiva (Android e desktop). O iPhone não dispara este evento.
let installPrompt = null;
let onPromptChange = () => {};
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  onPromptChange();
});
addEventListener('appinstalled', () => {
  installPrompt = null;
  onPromptChange();
});

export function installScreen() {
  const now = h('button', {
    class: 'button install__now', type: 'button',
    async onclick() {
      const prompt = installPrompt;
      installPrompt = null;
      await prompt?.prompt();
      sync();
    },
  }, 'Instalar neste aparelho');

  function sync() {
    now.hidden = !installPrompt;
  }
  onPromptChange = sync;

  const step = (name, text, hint) => h('li', {}, icon(name), h('span', {}, text, hint && h('small', {}, hint)));

  const el = h('div', { class: 'install' },
    h('nav', { 'aria-label': 'Voltar' },
      h('a', { class: 'text-link', href: paths.library, 'data-nav': 'up' }, icon('arrowLeft'), 'Biblioteca')),
    h('h1', { tabindex: -1 }, 'Sua biblioteca sempre por perto'),
    h('p', {}, 'Adicione a biblioteca à tela inicial do seu iPhone.'),
    now,
    h('ol', { class: 'steps', role: 'list' },
      step('compass', '1. Abra a biblioteca no Safari.'),
      step('share', '2. Toque no botão Compartilhar.', 'Se ele não estiver visível, toque antes nos três pontinhos (•••).'),
      step('addSquare', '3. Escolha Adicionar à Tela de Início.', 'A opção fica na lista de ações. Role para baixo se for preciso.'),
      step('check', '4. Toque em Adicionar.')),
    h('a', { class: 'button', href: paths.library, 'data-nav': 'up' }, 'Voltar à biblioteca'));

  return { el, sync, title: 'Adicionar à tela inicial' };
}
