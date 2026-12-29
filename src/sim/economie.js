// L’argent : ce que coûte et rapporte une programmation, les prêts, les comptes, l’entretien des lieux.
import { ECONOMIE as E, LIEUX, MARCHE, OUVERTE, CONCURRENCE, ARTISTES, COMMUNICATION, SPECTACLE } from './params.js';
import { cachet, trouver, niveau, joignable, placesAffiche } from './artistes.js';
import { prevoir } from './marche.js';
import { cultureLocale } from './population.js';
import { borne, moyenne } from './alea.js';
import { moisCivil } from './chronique.js';
import { estBail, etatLieu, locataire } from './lieux.js';
export { estBail };

export const eur = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;
export const auPrixDuJour = (m, n) => Math.round(n * m.national.prix / 10) * 10; // un montant de 2015, à l’époque où l’on est
export const somme = (l) => l.reduce((s, x) => s + x[1], 0);
// Le loyer suit le succès du quartier, et celui du club quand le bail a été révisé.
const loyerDuMarche = (m, lieu) => (LIEUX[lieu].loyer + LIEUX[lieu].charges) * m.national.prix * (1 + E.loyerCulture * cultureLocale(m) / 100);
export const loyerReel = (m, lieu) => Math.round(loyerDuMarche(m, lieu) * (locataire(m, lieu)?.baux.find((b) => b.lieu === lieu).hausse ?? 1));
// Bail triennal : le propriétaire revoit ses prétentions d’après la recette. Renvoie les lieux dont le loyer change.
export function reviserLoyers(m, org) {
  const R = E.revision, changes = [];
  for (const b of org.baux) if (m.t > b.depuis && (m.t - b.depuis) % R.mois === 0) {
    const avant = loyerReel(m, b.lieu); b.hausse = Math.round(borne(R.part * (b.recettes ?? 0) / R.mois / loyerDuMarche(m, b.lieu), 1, R.max) * 100) / 100; b.recettes = 0; const apres = loyerReel(m, b.lieu); if (Math.abs(apres - avant) > avant * 0.05) changes.push({ lieu: b.lieu, avant, apres });
  }
  return changes;
}
const SAISON_MOYENNE = moyenne(MARCHE.saison); // un bail se juge sur l’année, pas sur le mois où l’on signe
const entretien = (m, lieu) => Math.round(LIEUX[lieu].travaux * E.usure.entretien * m.national.prix);

export function coutLocation(m, org, prog) {
  const L = LIEUX[prog.lieu]; if (!L.cout || estBail(org, prog.lieu)) return 0;
  let c = L.cout * E.coefJour[prog.jour] * m.national.prix;
  if (L.type === 'municipale' && org.statut === 'association') c *= org.id === 'joueur' ? borne(1.05 - m.mairie.relation, 0.45, 1) : 0.6;
  return Math.round(c);
}
const totalCachets = (m, org, prog) => prog.plateau.reduce((s, id) => { const a = trouver(m, id); return a ? s + (prog.garantie ?? cachet(m, a, org)) * Math.min(prog.dates, prog.reserve?.[id] ?? prog.dates) : s; }, 0) + (prog.invites ?? []).reduce((s, i) => s + i.cachet, 0) + (prog.cachetsPrevus ?? 0);

// On tient soi-même quelques soirées par mois. Au-delà, il faut payer quelqu’un pour ouvrir, régler le son et fermer.
function regie(m, org, prog) {
  const autres = org.programmes.filter((p) => p.lieu !== prog.lieu && !estBail(org, p.lieu)).reduce((s, p) => s + p.dates, 0), total = autres + prog.dates, seul = org.baux.length ? 2 : E.datesSoiMeme;
  return total > seul ? E.regie * m.national.prix * prog.dates * (total - seul) / total : 0;
}

// Détail des coûts qui ne dépendent pas du public.
export function chargesProgramme(m, org, prog) {
  if (m.national.fermeture > 0) return estBail(org, prog.lieu) ? [['Chômage partiel', -Math.round(E.fermeture.equipe * m.national.prix)]] : []; // pas de soirée, pas de facture
  const lignes = [], L = LIEUX[prog.lieu], loc = coutLocation(m, org, prog), px = m.national.prix, chezSoi = estBail(org, prog.lieu), cachets = totalCachets(m, org, prog);
  if (loc) lignes.push(['Location de salle', -loc * prog.dates]);
  if (!chezSoi && L.type !== 'bar') lignes.push(['Technique et sécurité', -Math.round(L.places * E.techniqueLocation * px * prog.dates)]);
  if (cachets) lignes.push(['Cachets', -Math.round(cachets)]);
  if (chezSoi) {
    const parDate = (E.equipeBase + L.places * E.equipeParPlace) * px * (org.salaires ?? 1), aidees = prog.spectacle ? 0 : org.statut === 'association' || org.type === 'club' ? Math.min(prog.dates, E.datesBenevoles) : 0; // des bénévoles, ou la famille du gérant
    lignes.push(['Équipe et technique', -Math.round(parDate * (prog.dates - aidees) + parDate * E.benevoles * aidees)]);
    if (prog.dates > E.permanents.des) lignes.push(['Salariés permanents', -Math.round(E.permanents.cout * px * (org.salaires ?? 1) * (prog.dates - E.permanents.des) / 10 * (E.permanents.base + L.places / E.permanents.parPlaces))]);
  } else if (org.id !== 'theatre') {
    lignes.push(['Frais de soirée', -Math.round(E.fraisDate * px * prog.dates)]);
    const r = regie(m, org, prog); if (r >= 1) lignes.push(['Régie et accueil', -Math.round(r)]);
    if (org.statut !== 'association') lignes.push(['Assurance sans association', -Math.round(E.assuranceSansAsso * px * prog.dates)]);
  }
  if (prog.budgetCom) lignes.push(['Affiches', -Math.round(prog.budgetCom)]);
  return lignes;
}

// Ce que rapporte le public. Quand la salle marche, les artistes sont payés à la recette plutôt qu’au cachet.
export function recettesProgramme(m, org, prog, resultat, satisfaction) {
  const lignes = [], n = resultat.total, px = m.national.prix, chezSoi = estBail(org, prog.lieu), ouverte = prog.format === 'ouverte';
  if (prog.prix > 0) {
    const billets = n * prog.prix, l = prog.plateau.map((id) => trouver(m, id)).filter(Boolean);
    lignes.push(['Billetterie', Math.round(billets)], ['Droits et taxes', -Math.round(billets * E.taxes)]);
    if (!ouverte && org.id !== 'theatre') {
      const lies = l.length ? moyenne(l.map((a) => (a.contrat?.org === org.id ? ARTISTES.cachet.contrat : 1))) : 1, du = billets * (prog.part ?? (E.partArtistes + E.partVedette * Math.min(1, resultat.att?.vedette ?? 0)) * lies) - totalCachets(m, org, prog);
      if (du >= 1) lignes.push(['Artistes, part de la recette', -Math.round(du)]);
    }
  } else lignes.push(['Chapeau', Math.round(n * E.chapeau * px * (ouverte ? OUVERTE.chapeau : 1) * borne(satisfaction / 60, 0.2, 1.4))]);
  if (chezSoi) lignes.push(['Bar', Math.round(n * E.barClub * px)]);
  else if (LIEUX[prog.lieu].type === 'bar') lignes.push(['Part du bar', Math.round(n * E.barParTete * px)]);
  return lignes;
}

const datesDuMois = (org) => org.programmes.reduce((s, p) => s + p.dates, 0);
const productions = (m, org) => m.spectacles.filter((s) => s.org === org.id && s.phase !== 'fini');
// Tenir un lieu, jouer deux soirs par semaine ou faire tourner un spectacle : c’est un métier, et il faut en vivre.
const datesDeMetier = (m, org) => datesDuMois(org) + productions(m, org).reduce((s, x) => s + (x.phase === 'tournee' && x.tournee.depuis <= m.t ? x.tournee.dates : 0), 0);
const enActivite = (m, org) => org.baux.length > 0 || org.programmes.length > 0 || (org.historique.length > 0 && m.t - org.historique[org.historique.length - 1].t <= E.sommeilAsso);
// Ton salaire suit ta réussite, et fond avec la caisse : on se paye en dernier.
const salaireJoueur = (m, org) => Math.round((E.salaireGerant + E.salaireNotoriete * org.notoriete) * m.national.prix * borne(org.tresorerie / (E.salairePlein * m.national.prix), E.salaireMini, 1));
export function chargesFixes(m, org) {
  const l = [], px = m.national.prix;
  if (org.statut === 'association' && enActivite(m, org)) l.push(['Assurance et banque', -Math.round(E.fraisAsso * px)]);
  for (const b of org.baux) l.push([`Loyer et charges, ${LIEUX[b.lieu].nom}`, -loyerReel(m, b.lieu)], [`Entretien, ${LIEUX[b.lieu].nom}`, -entretien(m, b.lieu)]);
  if (m.national.fermeture > 0) for (const b of org.baux) l.push(['Aide d’urgence de l’État', Math.round(loyerReel(m, b.lieu) * E.fermeture.aide)]);
  if (org.id === 'joueur' && (org.baux.length || datesDeMetier(m, org) >= E.datesMetier)) l.push(['Ton salaire', -salaireJoueur(m, org)]);
  const plannings = productions(m, org).length - (org.id === 'joueur' ? 1 : 0); // toi, tu tiens le premier planning toi-même ; un club, lui, paie quelqu’un
  if (plannings > 0) l.push(['Bureau de production', -Math.round(SPECTACLE.bureau * px * plannings)]);
  if (org.type === 'bar') l.push(['Temps du patron', -Math.round(CONCURRENCE.tempsPatron * px * datesDuMois(org))]);
  if (org.type === 'club') l.push(['Salaire du gérant', -Math.round(CONCURRENCE.salairePatron * px * (org.serre ? CONCURRENCE.salaireReduit : 1))]);
  if (org.voisins && org.baux.length) l.push(['Places des voisins', -Math.round(E.voisins * px)]);
  for (const p of org.prets) l.push(['Remboursement du prêt', -p.mensualite]);
  return l;
}

// Une fois l’an : l’impôt en mai sur le bénéfice, la prime de l’équipe en décembre sur ce qui dort en caisse.
export function chargesAnnuelles(m, org) {
  const l = [], px = m.national.prix, mois = moisCivil(m.t);
  if (mois === 4) { const b = org.comptes.slice(-12).reduce((s, x) => s + x.solde, 0), i = Math.round((b - E.impot.franchise * px) * E.impot.taux); if (i > 0) l.push(['Impôt sur les bénéfices', -i]); }
  if (mois === 11 && (org.baux.length || datesDeMetier(m, org) >= E.datesMetier)) { const p = Math.round((org.tresorerie - E.prime.reserve * px) * E.prime.taux); if (p > 0) l.push(['Prime de l’équipe', -p]); }
  return l;
}

// ---------- L’usure des lieux ----------
export const coutRenovation = (m, org, lieu) => Math.round(LIEUX[lieu].travaux * E.usure.renovation * (1 - etatLieu(org, lieu)) * m.national.prix / 50) * 50;
export function userLieux(org) { for (const b of org.baux) { const dates = org.programmes.reduce((s, p) => s + (p.lieu === b.lieu ? p.dates : 0), 0); b.etat = Math.round(borne((b.etat ?? 1) - E.usure.fixe - dates * E.usure.parDate) * 1e4) / 1e4; } }

// ---------- Prévisions ----------
export const offresRivales = (m) => Object.values(m.orgs).filter((o) => o.id !== 'joueur' && !o.ferme).flatMap((org) => org.programmes.map((prog) => ({ org, prog })));

// L’affiche que l’on pourrait raisonnablement tenir : les meilleurs que l’on connaît, dans la limite de la recette.
export function plateauProbable(m, org, { lieu, dates, prix }) {
  const prog = { dates }, max = placesAffiche(prog), besoin = dates * ARTISTES.placesParSoiree, plateau = [], reserve = {}; let reste = 100 * m.national.prix * dates + LIEUX[lieu].places * prix * dates * E.partArtistes, tenu = 0;
  const l = m.artistes.filter((a) => (org.id !== 'joueur' || a.rencontre) && joignable(a, org)).sort((x, y) => niveau(y) - niveau(x));
  for (const a of l) { if (plateau.length >= max || tenu >= besoin) break; const d = Math.min(dates, ARTISTES.datesMax[a.statut]), c = cachet(m, a, org) * d; if (c > reste) continue; plateau.push(a.id); reserve[a.id] = d; reste -= c; tenu += d; }
  return { plateau, reserve };
}

// Prévision d’une exploitation dans un local, avec les artistes et le public d’aujourd’hui.
// seuil : public par soir qui équilibre les comptes, ou null si même une salle pleine n’y suffit pas.
export function previsionBail(m, org, lieu, { dates, prix, jour = 'vendredi', plateau = [], format = 'plateau' }) {
  const px = m.national.prix, choix = plateau.length || format === 'ouverte' ? { plateau, reserve: Object.fromEntries(plateau.map((id) => [id, Math.min(dates, ARTISTES.datesMax[trouver(m, id)?.statut] ?? 0)])) } : plateauProbable(m, org, { lieu, dates, prix });
  const nb = 4, prog = { lieu, dates, prix, jour, format, ...choix, com: { nbAffiches: nb, affiches: { [LIEUX[lieu].quartier]: 2, centre: 2 }, tracts: {} }, budgetCom: nb * COMMUNICATION.coutAffiche * px };
  const futur = { ...org, notoriete: borne(org.notoriete + (estBail(org, lieu) ? 0 : E.effetOuverture / 2)), baux: [...org.baux.filter((b) => b.lieu !== lieu), { lieu, etat: 1 }], programmes: org.programmes.filter((p) => p.lieu !== lieu) };
  const r = prevoir(m, futur, prog, offresRivales(m), { saison: SAISON_MOYENNE }), fixe = somme(chargesProgramme(m, futur, prog)) - loyerReel(m, lieu) - entretien(m, lieu) - (org.id === 'joueur' && !org.baux.length ? salaireJoueur(m, org) : 0);
  const soldePour = (total) => fixe + somme(recettesProgramme(m, futur, prog, { total, att: r.att }, 60));
  // Chaque spectateur de plus rapporte : on cherche le premier équilibre par dichotomie.
  let bas = 0, haut = LIEUX[lieu].places; while (haut - bas > 1) { const n = (bas + haut) >> 1; if (soldePour(n * dates) >= 0) haut = n; else bas = n; }
  const seuil = soldePour(haut * dates) >= 0 ? haut : null;
  return { ...r, plateau: prog.plateau, solde: Math.round(soldePour(r.total) / 10) * 10, seuil };
}

// La banque regarde l’apport, l’historique et sa propre prévision, prudente. Elle peut refuser ; on peut aussi se passer d’elle.
export function avisBanque(m, org, lieu, { dates, prix }) {
  const P = E.pret, T = Math.round(LIEUX[lieu].travaux * m.national.prix / 100) * 100, h = org.comptes.slice(-6), prev = previsionBail(m, org, lieu, { dates, prix }), motifs = [], interdit = (org.interdit ?? -1) > m.t;
  const experience = borne(org.moisJoues / 8), regularite = h.length ? borne(0.5 + moyenne(h.map((x) => x.solde)) / 600) : 0.2, projet = borne(0.5 + (prev.solde * P.prudence) / 3000), confiance = interdit ? 0 : experience * 0.35 + regularite * 0.25 + projet * 0.4;
  if (interdit) motifs.push('ta faillite est encore dans tous les fichiers');
  if (!prev.plateau.length) motifs.push('aucun artiste à mettre sur scène');
  if (experience < 0.5) motifs.push('peu de soirées derrière toi');
  if (regularite < 0.5) motifs.push('des comptes encore fragiles');
  if (projet < 0.4) motifs.push(prev.seuil === null ? 'un projet qui perd de l’argent même complet' : 'une salle qui paraît trop grande pour ton public');
  const dette = org.prets.reduce((s, p) => s + p.mensualite * p.reste, 0) + (org.ardoise ?? 0), voulu = Math.round(Math.max(0, T * Math.min(1 - P.apportMin, P.projetMax * confiance * 1.15) - dette * 0.3) / 100) * 100;
  const montant = confiance < 0.3 ? 0 : voulu, cagnotte = Math.round(Math.min(T * E.cagnottePart, org.spectateurs * E.cagnotteParSpectateur) / 50) * 50;
  return { travaux: T, montant, cagnotte, apport: T - montant - cagnotte, mensualite: Math.round(montant * (1 + P.taux) / P.duree), confiance, motifs, prevision: prev, seuil: prev.seuil };
}
