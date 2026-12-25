// Small helpers for reading and building the page.
// `el.play` is the element with id "play".
export const el = new Proxy({}, { get: (_, id) => document.getElementById(id) });
export function make(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  for (const name in props)
    if (name.startsWith('aria'))
      element.setAttribute(name.replace(/([A-Z])/, '-$1').toLowerCase(), props[name]);
  element.append(...children);
  return element;
}
export const icon = path =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';

// Draws the filled part of a slider up to its value.
export const fill = slider =>
  slider.style.setProperty(
    '--at',
    ((slider.value - slider.min) / (slider.max - slider.min)) * 100 + '%',
  );
document.addEventListener('input', e => {
  if (e.target.type === 'range') fill(e.target);
});

export const calm = matchMedia('(prefers-reduced-motion:reduce)');
