// Les ponts vers le moteur que plusieurs écrans partagent. Chaque nouveauté est facultative : sans elle, le jeu se passe de l’information.
import * as S from '../sim/moteur.js';
import * as chronique from '../sim/chronique.js';
import { LIEUX } from '../sim/params.js';
import { contracter } from './francais.js';
const { art, eco, commandes: C } = S;

// ---------- Noms ----------
export const pct = (v) => `${Math.round(v * 100)} %`;
/** Le nom d’une salle : celui de ton club s’il l’occupe. */
export const nomLieu = (m, id) => m.orgs.joueur.baux.find((b) => b.lieu === id)?.nom ?? LIEUX[id].nom;

// ---------- Récits ----------
export const biographieDe = (m, a) => (S.biographie?.(m, a) ?? []).map(contracter);
/** Les faits marquants d’une année. Sans récit du moteur, on retient les nouvelles les plus fortes de la chronique. */
export function recitDeLAnnee(m, annee, combien = 8) {
  const recit = S.recitAnnuel?.(m, annee) ?? m.chronique.filter((c) => chronique.annee(c.t) === annee && c.poids >= 2).sort((x, y) => y.poids - x.poids).slice(0, combien).sort((x, y) => x.t - y.t);
  return recit.map((x) => (typeof x === 'string' ? { t: null, texte: contracter(x), poids: 2 } : { ...x, texte: contracter(x.texte) }));
}

// ---------- Refaire ce qui a marché ----------
const souvenirDe = (m, lieu) => m.orgs.joueur.memoire?.[lieu] ?? null;
const derniere = (m, lieu) => m.orgs.joueur.historique.findLast((h) => h.lieu === lieu)?.t ?? -1;
/** Les salles déjà jouées qui n’ont rien ce mois-ci : [{ lieu, plateau, dates, prix, jour, format }]. */
export function reprenables(m) {
  const o = m.orgs.joueur; if (!C.refairePlateau || !o.memoire) return [];
  return Object.entries(o.memoire).filter(([lieu]) => !S.programme(m, lieu) && (!S.locataire(m, lieu) || eco.estBail(o, lieu))).map(([lieu, x]) => ({ lieu, ...x })).sort((x, y) => derniere(m, y.lieu) - derniere(m, x.lieu));
}
/** Vrai si la salle est réservée, mais que des artistes de la dernière affiche manquent encore. */
export function plateauARefaire(m, lieu) {
  const p = S.programme(m, lieu), x = souvenirDe(m, lieu); if (!C.refairePlateau || !p || !x || p.format === 'ouverte') return false;
  return x.plateau?.some((id) => !p.plateau.includes(id) && art.trouver(m, id) && art.joignable(art.trouver(m, id), m.orgs.joueur)) ?? false;
}
/** Réserve les mêmes dates si besoin, puis rappelle les mêmes artistes. { ok, motif, invites: [id], absents: [{ id, motif }] } */
export function reprendre(m, lieu) {
  const x = souvenirDe(m, lieu); if (!x) return { ok: false, motif: 'Rien à reprendre ici.', invites: [], absents: [] };
  if (!S.programme(m, lieu)) {
    const r = C.programmer(m, { lieu, dates: Math.min(x.dates, S.datesMax(m, lieu)), prix: x.prix, jour: x.jour, format: x.format });
    if (!r.ok) return { ok: false, motif: r.motif, invites: [], absents: [] };
  }
  if (x.format === 'ouverte') return { ok: true, invites: [], absents: [] };
  return { invites: [], absents: [], ...C.refairePlateau(m, lieu) };
}

// ---------- Le lien avec un artiste ----------
export const rapprocher = (m, a, lien, moral = 0) => C.rapprocher(m, a.id, { lien, moral });
export const honorer = (m, a, tenue) => rapprocher(m, a, tenue ? 0.1 : -0.18, tenue ? 0.05 : -0.08);
/** Promettre une dernière place dans les quatre mois : le moteur vérifie lui-même, et l’artiste s’en souvient des années. */
export const promettreLaFin = (m, a) => C.promettre(m, a.id);
