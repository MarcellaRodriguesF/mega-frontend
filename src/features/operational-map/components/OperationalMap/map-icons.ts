/**
 * Ícones dos marcadores (SVG estático, `currentColor`). Usados tanto nos
 * marcadores do mapa (DOM puro) quanto na legenda e nos controles (React).
 */
const svg = (body: string) =>
  `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;

/** Unidade: edificação. */
export const UNIT_ICON = svg('<path d="M3 14V3.5L9 2v12"/><path d="M9 6h4v8"/><path d="M2 14h12"/><path d="M5.5 5.5v.01M5.5 8v.01M5.5 10.5v.01"/>');

/** Implantação: bandeira de projeto. */
export const IMPLEMENTATION_ICON = svg('<path d="M3.5 14V2.5"/><path d="M3.5 3h8l-1.6 2.75L11.5 8.5h-8"/>');

/** Atividade: item de lista concluível. */
export const ACTIVITY_ICON = svg('<rect x="2.5" y="2.5" width="11" height="11" rx="2.5"/><path d="m5.5 8 1.75 1.75L10.75 6.25"/>');
