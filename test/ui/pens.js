// Drawing helpers shared by the backdrop and the orbits.
export const TAU = 2 * Math.PI;
export const SANS = '"Avenir Next",Avenir,"Nunito Sans",system-ui,sans-serif';

export function dot(g, x, y, r, paint) {
  g.fillStyle = paint;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}
// Fades from a color to nothing. The color is six hex digits and an opacity.
export function glow(g, x, y, r, color) {
  const fade = g.createRadialGradient(x, y, 0, x, y, r);
  fade.addColorStop(0, color);
  fade.addColorStop(1, color.slice(0, 7) + '00');
  dot(g, x, y, r, fade);
}
