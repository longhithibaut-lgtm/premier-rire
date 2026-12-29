// La mémoire du monde : la chronique (récit) et les séries statistiques.
import { DEPART, CHRONIQUE as K } from './params.js';

export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const moisCivil = (t) => (DEPART.mois + t) % 12;
export const annee = (t) => DEPART.annee + Math.floor((DEPART.mois + t) / 12);
export const dateTexte = (t) => `${MOIS[moisCivil(t)]} ${annee(t)}`;

// Les noms propres arrivent tels quels dans les phrases : « de Antoine » devient « d’Antoine », « à Les Rires » devient « aux Rires ».
export const enFrancais = (t) => t.replace(/\b([dD]|[qQ]u|[jJ]usqu)e (?=[AEIOUÀÂÉÈÊÎÔ]|Hé|Hu)/g, '$1’').replace(/\bde Le (?=[A-ZÀ-Ý])/g, 'du ').replace(/\bde Les (?=[A-ZÀ-Ý])/g, 'des ').replace(/(^|\s)à Le (?=[A-ZÀ-Ý])/g, '$1au ').replace(/(^|\s)à Les (?=[A-ZÀ-Ý])/g, '$1aux ');

// poids : 1 anecdote, 2 nouvelle, 3 tournant. Les anecdotes anciennes sont oubliées, jamais les tournants.
// ref : l’artiste ou l’organisateur dont on parle. Les récits s’en servent pour raconter une vie ou une année.
export function noter(m, genre, texte, poids = 1, ref = null) {
  m.chronique.push({ t: m.t, genre, texte: enFrancais(texte), poids, ref });
  if (m.chronique.length > K.max) m.chronique = m.chronique.filter((c) => c.poids >= 3 || c.t > m.t - K.anecdotes || (c.poids === 2 && c.t > m.t - K.nouvelles));
}
export const nouvellesDuMois = (m, t = m.t) => m.chronique.filter((c) => c.t === t);

// Le journal d’un artiste. Quand il déborde, seules les anecdotes disparaissent chez ceux que le joueur a rencontrés.
export function carriere(m, a, texte, poids = 1) {
  a.carriere.push({ t: m.t, texte: enFrancais(texte), poids });
  if (a.carriere.length <= K.carriereMax) return;
  let i = a.carriere.findIndex((c) => c.poids < 2);
  if (i < 0 && !a.rencontre) i = a.carriere.findIndex((c) => c.poids < 3);
  if (i >= 0) a.carriere.splice(i, 1);
}

export function archiver(m, ligne) {
  for (const k in ligne) (m.series[k] ??= []).push(Math.round(ligne[k] * 1000) / 1000);
}

// Chiffres par année civile, pour les tableaux.
export function bilanAnnuel(m) {
  const n = m.series.t?.length ?? 0, par = new Map();
  for (let i = 0; i < n; i++) {
    const a = annee(m.series.t[i]), l = par.get(a) ?? { annee: a, spectateurs: 0, miens: 0, solde: 0 };
    l.spectateurs += m.series.spectateurs[i]; l.miens += m.series.miens[i]; l.solde += m.series.solde[i];
    l.culture = m.series.culture[i]; l.artistes = m.series.artistes[i]; l.scenes = m.series.scenes[i]; l.rang = m.series.rang[i]; l.national = m.series.national[i];
    par.set(a, l);
  }
  return [...par.values()];
}
