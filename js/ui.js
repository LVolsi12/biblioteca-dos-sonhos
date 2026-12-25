// Pequenos utilitários de interface: criação de elementos, ícones e formatação.

/** Cria um elemento. Textos entram como nós de texto, nunca como HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return el;
}

const stroke = (d) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;

const ICONS = {
  play: '<path d="M7 4.200v15.600a.8.8 0 0 0 1.220.68l12.600-7.800a.8.8 0 0 0 0-1.360L8.220 3.520A.8.8 0 0 0 7 4.200Z" fill="currentColor"/>',
  pause: '<path d="M6 4h4.200v16H6zM13.800 4H18v16h-4.200z" fill="currentColor"/>',
  playCircle: '<circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M9.500 7v10l8-5z" fill="#101C2C"/>',
  pauseCircle: '<circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M8 7h3v10H8zM13 7h3v10h-3z" fill="#101C2C"/>',
  retry: stroke('M4.500 11a7.700 7.700 0 0 1 14-3.500M19 3.500v4.300h-4.300M19.500 13a7.700 7.700 0 0 1-14 3.500M5 20.500v-4.300h4.300'),
  back: stroke('M4.500 12a7.500 7.500 0 1 0 2.600-5.700M7.500 2.500v4.300h4.300'),
  forward: stroke('M19.500 12a7.500 7.500 0 1 1-2.600-5.700M16.500 2.500v4.300h-4.300'),
  arrowLeft: stroke('M19 12H5M11 6l-6 6 6 6'),
  chevronRight: stroke('M9 5l7 7-7 7'),
  chevronDown: stroke('M5 9l7 7 7-7'),
  phone: stroke('M8 2.500h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2ZM11 18.500h2'),
  alert: stroke('M12 3.500 22 20.500H2ZM12 10v4.500M12 17.500v.01'),
  compass: stroke('M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19ZM15.800 8.200l-2.200 5.400-5.400 2.200 2.200-5.400Z'),
  share: stroke('M8.500 9H6v12h12V9h-2.500M12 15V2.500M8 6.200l4-3.700 4 3.700'),
  addSquare: stroke('M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM12 8v8M8 12h8'),
  check: stroke('M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19ZM7.500 12.300l3.200 3.200 6-6.500'),
};

/** Ícones são sempre decorativos: o significado está no texto ao lado ou no rótulo do botão. */
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.dataset.name = name;
  svg.innerHTML = ICONS[name];
  return svg;
}

/** Troca o ícone apenas quando ele muda. */
export function setIcon(container, name) {
  if (container.firstElementChild?.dataset.name !== name) container.replaceChildren(icon(name));
}

export function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

/** 754 → "12:34" */
export function clock(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** 1800 → "30 minutos" */
export function approxDuration(seconds) {
  if (seconds < 45) return 'menos de 1 minuto';
  return plural(Math.round(seconds / 60), 'minuto', 'minutos');
}

/** 130 → "2 minutos e 10 segundos" (para leitores de tela) */
export function spokenTime(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  if (!minutes) return plural(secs, 'segundo', 'segundos');
  if (!secs) return plural(minutes, 'minuto', 'minutos');
  return `${plural(minutes, 'minuto', 'minutos')} e ${plural(secs, 'segundo', 'segundos')}`;
}

export function roman(number) {
  const table = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let rest = number;
  let out = '';
  for (const [value, symbol] of table) while (rest >= value) { out += symbol; rest -= value; }
  return out;
}
