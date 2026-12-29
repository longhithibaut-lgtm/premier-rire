// Ce dont un artiste se souvient. Une promesse tenue ou trahie pèse encore des années plus tard.
import { MEMOIRE as M } from './params.js';
import { borne } from './alea.js';

export function souvenir(m, a, genre, detail = null) {
  a.memoire.push({ t: m.t, genre, detail });
  if (a.memoire.length > M.max) a.memoire.splice(Math.max(0, a.memoire.findIndex((x) => Math.abs(M.poids[x.genre] ?? 0) < 0.25)), 1); // les détails d’abord, sinon le plus ancien
  a.lienJoueur = borne(a.lienJoueur + (M.poids[genre] ?? 0) * 0.6);
}
// L’attachement que laissent les souvenirs, entre -1 et 1.
export const attachement = (m, a) => borne(a.memoire.reduce((s, x) => {
  const p = M.poids[x.genre] ?? 0; return s + p * Math.pow(0.5, (m.t - x.t) / (p < -0.25 ? M.demiVieTrahison : M.demiVie));
}, 0), -1, 1);
export const seSouvient = (a, genre) => a.memoire.findLast((x) => x.genre === genre) ?? null;
// Une promesse trahie ferme la porte quelques mois, sauf si l’on s’est expliqué depuis.
export function rancune(m, a) {
  const faute = a.memoire.findLast((x) => x.genre === 'promesse-trahie' || x.genre === 'contre'), pardon = seSouvient(a, 'pardon');
  return faute && m.t - faute.t < M.rancune && !(pardon && pardon.t >= faute.t) ? faute : null;
}
// Certaines décisions reviennent frapper à la porte : « Un an, jour pour jour. »
export function prevoirSuite(m, id, mois, a = null) { m.suites.push({ t: m.t + mois, id, a: a?.id ?? null }); }
