// Hasard reproductible. L’état vit dans le monde : même graine et mêmes décisions donnent la même histoire.
export function tire(m) {
  m.rng = (m.rng + 0x6d2b79f5) >>> 0;
  let r = Math.imul(m.rng ^ (m.rng >>> 15), 1 | m.rng);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
}
export const entre = (m, a, b) => a + tire(m) * (b - a);
export const entier = (m, a, b) => Math.floor(entre(m, a, b + 1));
export const chance = (m, p) => tire(m) < p;
export const choix = (m, l) => l[Math.floor(tire(m) * l.length)];
export const normale = (m, mu = 0, sigma = 1) => mu + sigma * (tire(m) + tire(m) + tire(m) + tire(m) - 2) * 1.73;
export function pondere(m, valeurs, poids) {
  let t = tire(m) * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < valeurs.length; i++) if ((t -= poids[i]) <= 0) return valeurs[i];
  return valeurs[valeurs.length - 1];
}
export const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const moyenne = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
// Un hasard à part, tiré de la graine et d’une clé. Il ne consomme rien : la même question a toujours la même réponse.
export function aPart(m, ...cles) { let h = (m.graine ^ 0x9e3779b9) >>> 0; for (const c of cles.join('/')) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return { rng: h }; }
