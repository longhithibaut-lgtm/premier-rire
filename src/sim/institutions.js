// Mairie, élections, subventions, presse. Des acteurs avec leurs intérêts, pas des distributeurs.
import { MAIRIE as M } from './params.js';
import { tire, entre, chance, choix, normale, pondere, borne } from './alea.js';
import { noter, annee } from './chronique.js';
import { cultureLocale } from './population.js';
import { F, H, NOMS } from './noms.js';

const figure = (m) => { const femme = chance(m, 0.5); return { nom: `${choix(m, femme ? F : H)} ${choix(m, NOMS)}`, femme }; };
export function creerMairie(m) {
  return { maire: { ...figure(m), priorite: pondere(m, M.priorites, [1, 2, 1.5, 1.5]) }, adjointe: 'Odile Wendling', relation: 0.12, popularite: 0.52, tramNuit: false, prochaine: M.premiereElection, candidats: null, soutien: null, derniereAide: -99, demande: null, budget: 1 };
}
export const generosite = (m) => M.generosite[m.mairie.maire.priorite] * m.mairie.budget;

// Ce que la mairie retient d’un dossier : douze mois d’impact réel, et une caisse qui a besoin d’aide.
export function evaluerSubvention(m, org) {
  const recents = (l) => l.filter((x) => x > m.t - M.bilan), h = org.historique.filter((x) => x.t > m.t - M.bilan), mois = new Set(h.map((x) => x.t)).size;
  const gratuits = h.reduce((s, x) => s + (x.gratuit ? x.public : 0), 0), pop = h.reduce((s, x) => s + (x.populaire ?? 0), 0), tous = h.reduce((s, x) => s + x.public, 0);
  const assidu = Math.min(1, mois / M.moisActifs), base = (M.subventionBase + recents(org.ateliers).length * M.subventionAtelier) * assidu + tous * M.subventionParSpectateur + gratuits * M.subventionGratuit + pop * M.subventionPopulaire;
  const besoin = borne(1 - org.tresorerie / (M.reserve * m.national.prix), M.reserveMin, 1);
  return Math.round(Math.min(M.subventionMax, base * generosite(m) * (0.55 + m.mairie.relation * 0.95)) * besoin * m.national.prix / 50) * 50;
}
export function peutDemander(m, org) {
  if (org.statut !== 'association') return 'Seule une association peut demander une subvention.';
  if (m.mairie.demande != null) return 'Ton dossier est déjà à l’étude.';
  if (m.t - m.mairie.derniereAide < M.delai) return `Une seule aide par an. Reviens dans ${M.delai - (m.t - m.mairie.derniereAide)} mois.`;
  if (!org.historique.length) return 'La mairie veut voir au moins une soirée avant d’aider.';
  if (m.t - org.historique[org.historique.length - 1].t > M.recence) return 'La mairie aide ceux qui jouent. Remonte d’abord une soirée.';
  return null;
}

export function viePolitique(m) {
  const V = m.mairie, joueur = m.orgs.joueur;
  V.relation = borne(V.relation - 0.002); V.budget = borne(V.budget + (m.national.conjoncture - V.budget) * 0.04, 0.6, 1.25); V.popularite = borne(V.popularite + normale(m, 0, 0.012) + (m.national.conjoncture - 1) * 0.01, 0.2, 0.8);
  if (V.demande != null) {
    const montant = evaluerSubvention(m, joueur); V.demande = null; V.derniereAide = m.t;
    if (chance(m, borne(0.5 + V.relation + (generosite(m) - 1) * 0.5, 0.25, 0.97)) && montant > 0) { joueur.tresorerie += montant; m.tour.extras.push(['Subvention municipale', montant]); noter(m, 'mairie', `Le conseil municipal vote une subvention de ${montant} € à ${joueur.nom}.`, V.aides ? 1 : 2); V.aides = (V.aides ?? 0) + 1; }
    else { V.derniereAide = m.t - M.delai + 4; noter(m, 'mairie', `Subvention refusée : la majorité préfère ${{ culture: 'un festival de musique', finances: 'rembourser la dette', sport: 'un terrain synthétique', 'proximité': 'refaire les trottoirs' }[V.maire.priorite]}. Tu pourras retenter dans quatre mois.`, 2); }
  }
  if (!V.tramNuit && cultureLocale(m) > 30 && m.marche.spectateurs > 1800 && V.maire.priorite !== 'finances' && chance(m, 0.04)) { V.tramNuit = true; noter(m, 'mairie', 'Le tram roulera jusqu’à 1 h les soirs de spectacle. Les quartiers se rapprochent du centre.', 3); }
  const reste = V.prochaine - m.t;
  if (reste === 6) { const p = M.priorites.filter((x) => x !== V.maire.priorite); V.candidats = [{ ...V.maire, sortant: true }, { ...figure(m), priorite: choix(m, p) }, { ...figure(m), priorite: choix(m, p) }]; noter(m, 'mairie', `Municipales dans six mois. ${V.candidats.map((c) => `${c.nom} (priorité : ${c.priorite})`).join(', ')}.`, 2); }
  if (reste <= 0) {
    // Le public de l’humour pèse dans les urnes quand il est nombreux.
    const poids = V.candidats.map((c) => (c.sortant ? V.popularite * 1.3 : 0.45) + entre(m, 0, 0.35) + (c.priorite === 'culture' ? cultureLocale(m) / 170 : 0) + (V.soutien === c.nom ? joueur.notoriete * 0.4 : 0)), i = poids.indexOf(Math.max(...poids)), elu = V.candidats[i], change = !elu.sortant;
    if (V.soutien) V.relation = borne(V.relation + (V.soutien === elu.nom ? 0.25 : -0.2)); else if (change) V.relation = borne(V.relation * 0.6);
    noter(m, 'mairie', `${elu.nom} ${change ? 'remporte la mairie' : `est ${elu.femme ? 'réélue' : 'réélu'}`} en ${annee(m.t)}. Priorité affichée : ${elu.priorite}.`, 3);
    if (elu.priorite === 'finances' && V.tramNuit && chance(m, 0.5)) { V.tramNuit = false; noter(m, 'mairie', 'La nouvelle majorité supprime le tram de nuit.', 2); }
    V.maire = { nom: elu.nom, femme: elu.femme, priorite: elu.priorite }; V.popularite = 0.55; V.candidats = null; V.soutien = null; V.prochaine = m.t + M.mandat;
  }
}

// La presse choisit ce qui fait un bon papier : l’excellent, le raté, et l’inédit.
export function presse(m, resultats) {
  for (const r of resultats) {
    const org = m.orgs[r.org]; if (!org) continue;
    const interet = Math.abs(r.satisfaction - 55) / 45 * 0.35 + Math.min(1, r.total / 500) * 0.35 + (org.moisJoues < 2 ? 0.25 : 0) + org.notoriete * 0.1;
    if (tire(m) > interet * 0.75) continue;
    const bon = r.satisfaction >= 55, force = borne(interet + 0.3, 0.3, 1.2); org.presse = { force: bon ? force : force * 0.5, t: m.t }; org.notoriete = borne(org.notoriete + 0.035 * force * (1 - org.notoriete)); org.reputation = borne(org.reputation + (bon ? 2 : -3) * force, 0, 100);
    noter(m, 'presse', bon ? choix(m, [`Le Petit Klapper : « ${org.nom}, on rit et on ne regarde pas sa montre. »`, `Le Petit Klapper consacre sa une locale à ${org.nom}.`, `« Il se passe quelque chose » : Le Petit Klapper a aimé la soirée ${org.nom}.`]) : choix(m, [`Le Petit Klapper : « ${org.nom}, une soirée longue comme un dimanche. »`, `« Sincère, mais long » : Le Petit Klapper n’a pas ri chez ${org.nom}.`]), org.id === 'joueur' ? 2 : 1, org.id);
  }
}
