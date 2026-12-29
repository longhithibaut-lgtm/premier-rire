// La France autour : mode du stand-up, numérique, conjoncture, crises. Et le classement des villes.
import { NATIONAL as N, VILLES, ECONOMIE, CLASSEMENT as K } from './params.js';
import { entre, entier, chance, choix, normale, borne } from './alea.js';
import { noter } from './chronique.js';
import { cultureLocale } from './population.js';

export const creerNational = (m) => ({
  popularite: N.popularite, elan: 0, numerique: N.numerique, conjoncture: 1, prix: 1, fermeture: 0, vagues: [],
  sommet: entre(m, 0.6, N.plafond + 0.1), // jusqu’où montera la mode : différent à chaque partie
});
const JALONS = [
  [0.3, 'Une plateforme de streaming commande ses premiers spectacles d’humour français.'],
  [0.37, 'Lyon, Lille, Nantes : les comedy clubs sortent de Paris.'],
  [0.45, 'Le stand-up remplit des Zénith. Les théâtres commencent à appeler ça « un vrai genre ».'],
  [0.53, 'Une école de commerce propose un module « stand-up ». Les humoristes ne commentent pas.'],
  [0.61, 'Le ministère reconnaît le stand-up parmi les arts de la scène aidés par l’État.'],
  [0.69, 'Un Français sur trois a vu du stand-up en salle cette année.'],
];
export function evoluerNational(m) {
  const n = m.national;
  n.elan = n.elan * 0.93 + normale(m, 0, N.cycle * 0.12);
  n.popularite = borne(n.popularite + N.croissance * n.popularite * (1 - n.popularite / n.sommet) + n.elan * 0.5, 0.08, 0.92);
  JALONS.forEach(([s, t], i) => { if (n.popularite >= s && !n.vagues.includes(i)) { n.vagues.push(i); noter(m, 'national', t, 2); } });
  if (n.elan < -0.007 && chance(m, 0.08)) noter(m, 'national', choix(m, ['Trop de spectacles se ressemblent, écrit la presse nationale. La mode du stand-up s’essouffle.', 'Plusieurs tournées annulées faute de réservations.']), 2);
  n.numerique = borne(n.numerique + N.croissanceNumerique * (1 - n.numerique));
  const c0 = n.conjoncture; n.conjoncture = borne(1 + (c0 - 1) * N.conjoncture.inertie + normale(m, 0, N.conjoncture.choc), 0.65, 1.25);
  if (c0 >= 0.88 && n.conjoncture < 0.88) noter(m, 'national', 'La récession s’installe. Les ménages coupent d’abord dans les sorties.', 2);
  if (c0 <= 1.1 && n.conjoncture > 1.1) noter(m, 'national', 'L’économie repart. Les salles de spectacle le sentent les premières.', 2);
  n.prix *= 1 + ECONOMIE.inflation;
  if (n.fermeture > 0) { if (--n.fermeture === 0) noter(m, 'national', 'Les salles rouvrent. Le public, lui, se demande encore comment on s’habille.', 3); } else if (m.t > 24 && chance(m, N.crise)) { n.fermeture = entier(m, ...N.fermeture); noter(m, 'national', 'Crise sanitaire : toutes les salles de spectacle ferment jusqu’à nouvel ordre.', 3); }
}

export const creerVilles = (m) => Object.entries(VILLES).map(([nom, base]) => ({ nom, base, indice: base * entre(m, 0.9, 1.1), elan: 0 }));
export function evoluerVilles(m) {
  const k = m.national.popularite / N.popularite;
  for (const v of m.villes) { v.elan = v.elan * 0.95 + normale(m, 0, 0.12); v.indice = borne(v.indice + (Math.min(94, v.base * (0.55 + k * 0.45)) - v.indice) * 0.02 + v.elan, 2, 98); }
  const act = m.artistes.filter((a) => a.statut !== 'retraite' && a.ville === 'Mulhouse'), stars = m.artistes.filter((a) => a.origine === 'Mulhouse' && a.statut === 'star').length;
  const cible = cultureLocale(m) * K.culture + Math.min(1, m.marche.spectateurs / K.publicPlein) * K.public + Math.min(1, act.length / K.artistesPlein) * K.artistes + Math.min(K.etoilesMax, stars * K.parEtoile) + Math.min(K.rayonnementMax, m.rayonnement * K.rayonnement);
  m.indiceVille += (cible - m.indiceVille) * K.inertie; m.rayonnement *= 0.992;
  const rang = 1 + m.villes.filter((v) => v.indice > m.indiceVille).length;
  if (rang < m.meilleurRang) { m.meilleurRang = rang; if (rang <= 10) noter(m, 'ville', rang === 1 ? 'C’est officiel : Mulhouse est la capitale française de l’humour. Paris demande à recompter.' : `Mulhouse entre à la ${rang}ᵉ place des villes françaises de l’humour.`, 3); }
  m.rang = rang;
}
