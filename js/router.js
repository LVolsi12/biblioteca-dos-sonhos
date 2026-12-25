// Navegação por hash. Os botões "voltar" da interface e do navegador contam a mesma história:
// subir um nível usa history.back() quando a tela anterior é a esperada, sem acumular entradas.

let onChange = () => {};
let shown = null;

const here = () => location.hash || '#/';

function show() {
  if (here() === shown) return;
  const previous = shown;
  shown = here();
  onChange(shown, previous);
}

export function go(hash, { replace = false } = {}) {
  if (hash === here() && !replace) return;
  const from = replace ? history.state?.from ?? null : here();
  history[replace ? 'replaceState' : 'pushState']({ from }, '', hash);
  show();
}

export function up(hash) {
  if (history.state?.from === hash) history.back();
  else go(hash, { replace: true });
}

export function startRouter(callback) {
  onChange = callback;
  history.scrollRestoration = 'manual';
  addEventListener('popstate', show);
  addEventListener('hashchange', show);
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-nav]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    (link.dataset.nav === 'up' ? up : go)(link.getAttribute('href'));
  });
  show();
}

export const paths = {
  library: '#/',
  install: '#/instalar',
  story: (storyId) => `#/historia/${encodeURIComponent(storyId)}`,
  player: (track) => `#/ouvir/${encodeURIComponent(track.storyId)}/${encodeURIComponent(track.id)}`,
};

export function parse(hash) {
  try {
    const [name, ...params] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    return { name: name || 'biblioteca', params };
  } catch {
    return { name: '', params: [] };
  }
}
