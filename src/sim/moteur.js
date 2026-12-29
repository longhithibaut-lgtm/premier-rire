// Le moteur : un monde sérialisable, un tour par mois, des commandes pour le joueur. Aucun affichage ici.
import { VERSION, DEPART, LIEUX, JOURS, FORMATS, PRIX, ECONOMIE, ARTISTES, POPULATION, NOTORIETE, OUVERTE, RECONDUCTION, CONTRATS, MEMOIRE, DATES_CLUB } from './params.js';
import { tire, borne, moyenne, chance, choix } from './alea.js';
import * as pop from './population.js';
import * as art from './artistes.js';
import * as eco from './economie.js';
import { repartir, prevoir, preparer, evoluerHabitudes } from './marche.js';
import { creerOrg, creerProgramme, reserver, liberer, programmerRivaux, deciderRivaux } from './acteurs.js';
import { locataire, soirsLibres, joursLibres, dansLieu, duLieu, duNom } from './lieux.js';
import { creerMairie, viePolitique, presse, peutDemander } from './institutions.js';
import { creerNational, evoluerNational, creerVilles, evoluerVilles } from './national.js';
import { tirerEvenement, evenementCourant, trancher, choixPrudent } from './evenements.js';
import { suivrePromesses, suivreLiens, complicite, promesses } from './dilemmes.js';
import { rancune } from './memoire.js';
import { satisfaction, expliquer, tousPassages } from './explications.js';
import { commandesSpectacle, enProduction, reserverTournees, representationLocale, vivreSpectacles, produireRivaux, terminer } from './spectacles.js';
import * as spectacles from './spectacles.js';
import { commandesFestival, offresFestivals, jouerFestival, vivreFestivals } from './festivals.js';
import * as festivals from './festivals.js';
import { biographie, recitAnnuel, choisirFaits, revelation } from './recits.js';
import { noter, carriere, archiver, dateTexte, moisCivil, annee } from './chronique.js';
import { serialiser, restaurer } from './sauvegarde.js';

export function nouveauMonde({ graine = Date.now() >>> 0, nom = 'Sam', asso = 'Les Rires de Mulhouse', couleur = '#c4264b', tresorerie = 800 } = {}) {
  const m = {
    version: VERSION, graine, rng: graine >>> 0, t: 0, prochainId: 1, joueur: { nom, asso, couleur, membres: 0 }, artistes: [], orgs: {}, duos: [], suites: [], spectacles: [], festivals: [], deplaces: {},
    des: { rng: (graine ^ 0x5bd1e995) >>> 0 }, // le hasard des métiers, à part : il ne dérange pas celui de la ville
    chronique: [], annales: {}, series: {}, evenementsVus: {}, dernierBide: null,
    ecole: 0, demographie: 0, scene: 0, habitudePrix: 1, usureOuverte: 0, rayonnement: 0, indiceVille: 4, rang: 16, meilleurRang: 16,
    marche: { spectateurs: 0, refuses: 0, remplissage: 0.5, datesOuvertes: 0, offres: [] }, tour: { extras: [], resultats: null, repetitions: [] },
  };
  m.national = creerNational(m); m.villes = creerVilles(m); m.mairie = creerMairie(m); m.population = pop.creerPopulation(m);
  m.orgs.joueur = creerOrg({ id: 'joueur', nom: asso, tresorerie, reputation: 45 });
  m.orgs.theatre = creerOrg({ id: 'theatre', nom: 'Le Grand Théâtre', type: 'institution', statut: 'institution', reputation: 66, notoriete: 0.5, tresorerie: 1e6 });
  for (let i = 0; i < ARTISTES.initiaux; i++) art.creerArtiste(m, { jeune: i < 2 ? true : null });
  noter(m, 'jalon', `${nom} se met en tête de faire rire Mulhouse.`, 3);
  return m;
}

// ---------- Commandes du joueur ----------
// Chacune renvoie { ok, motif? }. L’interface et les parties automatiques passent toutes par ici.
const non = (motif) => ({ ok: false, motif });
const moi = (m) => m.orgs.joueur;
const lance = (m) => (m.tour.resultats ? non('La soirée a déjà commencé.') : null); // une fois le public entré, on ne change plus rien
const entierEntre = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const datesMax = (m, lieu) => (eco.estBail(moi(m), lieu) ? DATES_CLUB : LIEUX[lieu].datesMax ?? 4);
export const programme = (m, lieu) => moi(m).programmes.find((p) => p.lieu === lieu && !p.spectacle);
const duSpectacle = (m, lieu, jour = null) => moi(m).programmes.reduce((s, p) => s + (p.spectacle && p.lieu === lieu && (!jour || p.jour === jour) ? p.dates : 0), 0);

export const commandes = {
  ...commandesSpectacle, ...commandesFestival,
  trancher,
  rallier(m) { m.joueur.membres++; return { ok: true }; },
  fonderAssociation(m) {
    if (moi(m).statut === 'association') return non('L’association existe déjà.'); if (m.joueur.membres < 6) return non('En Alsace, il faut être sept pour fonder une association.');
    moi(m).statut = 'association'; m.mairie.relation = borne(m.mairie.relation + 0.05); noter(m, 'jalon', `L’association ${moi(m).nom} est inscrite au registre du tribunal.`, 3); return { ok: true };
  },

  // ---------- Programmer ----------
  programmer(m, { lieu, dates = 1, prix = 0, jour = 'vendredi', format = 'plateau' }) {
    const L = LIEUX[lieu], o = moi(m); if (lance(m)) return lance(m); if (!L || L.type === 'festival') return non('Cette salle n’existe pas.');
    if (!JOURS.includes(jour) || !FORMATS.includes(format)) return non('Ce soir ou cette formule n’existe pas.');
    if (!entierEntre(dates, 1, 99)) return non('Il faut au moins une date, et un nombre entier de soirées.'); if (!(prix >= 0 && prix <= PRIX.max)) return non('Ce prix n’a pas de sens.');
    if (L.type === 'local' && !eco.estBail(o, lieu)) return non('Ce local n’est pas à toi.'); const max = datesMax(m, lieu) - duSpectacle(m, lieu); if (dates > max) return non(max < 1 ? 'Ton spectacle occupe déjà tous tes soirs ici.' : `La salle n’est libre que ${max} soir${max > 1 ? 's' : ''} par mois.`);
    const libres = soirsLibres(m, lieu, jour, 'joueur') - (L.type === 'local' ? 0 : duSpectacle(m, lieu, jour)); if (dates > libres) { if (duSpectacle(m, lieu, jour)) return non('Ton spectacle joue déjà ce soir-là.'); const occupant = Object.values(m.orgs).find((x) => x.id !== 'joueur' && !x.ferme && x.programmes.some((p) => p.lieu === lieu && p.jour === jour)); return non(libres ? `${occupant.nom} joue déjà ici le ${jour} : il ne reste que ${libres} soir${libres > 1 ? 's' : ''}.` : `${occupant.nom} occupe déjà la salle le ${jour}.`); }
    const existant = programme(m, lieu), cout = eco.coutLocation(m, o, { lieu, jour }) * dates; if (cout > o.tresorerie + 200) return non('Tu n’as pas de quoi payer la location.');
    if (existant) { const ids = [...existant.plateau]; ids.forEach((id) => liberer(m, existant, id)); Object.assign(existant, { dates, prix, jour, format }); if (format !== 'ouverte') ids.forEach((id) => reserver(m, existant, id)); return { ok: true, prog: existant }; }
    const p = creerProgramme({ lieu, dates, prix, jour, format }); o.programmes.push(p); return { ok: true, prog: p };
  },
  annuler(m, lieu) {
    if (lance(m)) return lance(m); const p = programme(m, lieu); if (!p) return non('Rien à annuler.');
    [...p.plateau].forEach((id) => { liberer(m, p, id); const a = art.trouver(m, id); if (a) a.lienJoueur = borne(a.lienJoueur - 0.04); }); moi(m).programmes = moi(m).programmes.filter((x) => x !== p); return { ok: true };
  },
  inviter(m, lieu, id) {
    if (lance(m)) return lance(m); const p = programme(m, lieu), a = art.trouver(m, id); if (!p) return non('Réserve d’abord une salle.'); if (!a) return non('Personne de ce nom.'); if (p.format === 'ouverte') return non('Une scène ouverte n’a pas d’affiche.');
    const max = art.placesAffiche(p); if (p.plateau.length >= max) return non(`${max} artistes, c’est le maximum pour ${p.dates} date${p.dates > 1 ? 's' : ''}.`);
    if (p.plateau.includes(id)) return non('Déjà à l’affiche.'); if (!art.joignable(a, moi(m))) return non(a.contrat && a.ville === 'Mulhouse' ? `Sous contrat avec ${m.orgs[a.contrat.org]?.nom}.` : a.statut === 'retraite' ? 'A arrêté la scène.' : 'N’est pas en ville.');
    const faute = rancune(m, a); if (faute) return non(faute.genre === 'contre' ? `« Demande à ${faute.detail}. ${art.ac(a, 'Lui', 'Elle')}, tu l’écoutes. »`.replace(/Lui, tu|Elle, tu/, 'Moi, tu ne').replace('tu ne l’écoutes', 'tu ne m’écoutes pas') : '« Tu m’avais promis de fermer la soirée. Rappelle-moi quand ta parole sera libre. »');
    if (a.perso.ambition > 0.6 && art.niveau(a) > 58 && moi(m).reputation < 40) return non('« Ta réputation me fait peur, désolé. »'.replace('désolé', art.ac(a, 'désolé', 'désolée')));
    const ennemi = p.plateau.map((x) => art.trouver(m, x)).find((x) => (x.liens[id] ?? 0) < -0.55); if (ennemi) return non(`Refuse de partager l’affiche avec ${ennemi.nom}.`);
    const d = reserver(m, p, id); return d ? { ok: true, dates: d } : non('N’a plus une date de libre ce mois-ci.');
  },
  retirer(m, lieu, id) { if (lance(m)) return lance(m); const p = programme(m, lieu); if (p?.plateau.includes(id)) liberer(m, p, id); return { ok: true }; },
  ordonner(m, lieu, id, sens) { if (lance(m)) return lance(m); const p = programme(m, lieu); if (!p) return non(''); const i = p.plateau.indexOf(id), j = i + sens; if (i < 0 || j < 0 || j >= p.plateau.length) return non(''); [p.plateau[i], p.plateau[j]] = [p.plateau[j], p.plateau[i]]; return { ok: true }; },
  // Réinvite les artistes de la dernière soirée jouée ici. Renvoie qui a dit oui, et pourquoi les autres ont dit non.
  refairePlateau(m, lieu) {
    const s = moi(m).memoire[lieu], p = programme(m, lieu), vide = { invites: [], absents: [] };
    if (!s?.plateau.length) return { ...non('Tu n’as pas encore joué ici avec une affiche.'), ...vide }; if (!p) return { ...non('Réserve d’abord une salle.'), ...vide }; if (p.format === 'ouverte') return { ...non('Une scène ouverte n’a pas d’affiche.'), ...vide }; if (lance(m)) return { ...lance(m), ...vide };
    const invites = [], absents = []; for (const id of s.plateau) { if (p.plateau.includes(id)) continue; const r = commandes.inviter(m, lieu, id); if (r.ok) invites.push(id); else absents.push({ id, motif: r.motif }); }
    return { ok: true, invites, absents };
  },
  communiquer(m, genre, cible) { // affiche : quartier ; tract : { q, a } ; radio
    if (lance(m)) return lance(m); const c = m.tour.com; if (genre === 'affiche') { c.affiches[cible] = (c.affiches[cible] ?? 0) + 1; c.nbAffiches++; } if (genre === 'tract') { const k = `${cible.q}/${cible.a}`; c.tracts[k] = (c.tracts[k] ?? 0) + 1; c.nbTracts++; } if (genre === 'radio') c.radio = true;
    return { ok: true };
  },
  payer(m, motif, montant) { if (!(montant >= 0 && montant < Infinity)) return non('Ce montant n’a pas de sens.'); if (moi(m).tresorerie < montant) return non('Pas assez d’argent.'); moi(m).tresorerie -= montant; m.tour.extras.push([motif, -montant]); return { ok: true }; },

  // ---------- Les gens ----------
  rencontrer(m, id) { const a = art.trouver(m, id); if (!a) return non('Personne de ce nom.'); const nouveau = !a.rencontre; a.rencontre = true; return { ok: true, nouveau }; },
  // Une conversation rapproche ou éloigne, un peu. On n’achète pas une amitié en un mois : les gains du mois sont plafonnés.
  rapprocher(m, id, { lien = 0, moral = 0 } = {}) {
    const a = art.trouver(m, id), G = MEMOIRE.geste; if (!a) return non('Personne de ce nom.'); if (!Number.isFinite(lien) || !Number.isFinite(moral)) return non('Cet effet n’a pas de sens.');
    const deja = m.tour.gestes?.[id] ?? 0, l = Math.min(borne(lien, ...G.lien), Math.max(0, G.parMois - deja)), v = borne(moral, ...G.moral), avant = { lien: a.lienJoueur, moral: a.moral };
    if (l > 0) (m.tour.gestes ??= {})[id] = deja + l; a.lienJoueur = borne(a.lienJoueur + l); a.moral = borne(a.moral + v); return { ok: true, lien: a.lienJoueur - avant.lien, moral: a.moral - avant.moral };
  },
  // Promettre la place de la tête d’affiche. Le moteur vérifie lui-même si la parole est tenue, et l’artiste s’en souvient.
  promettre(m, id) {
    const a = art.trouver(m, id); if (!a) return non('Personne de ce nom.'); if (!art.joignable(a, moi(m))) return non('N’est pas libre de jouer chez toi.'); if (a.promesse) return non('Tu lui as déjà promis.');
    if (rancune(m, a)) return non('« Une promesse ? Encore une ? »'); a.promesse = { t: m.t, fin: m.t + MEMOIRE.delaiPromesse }; return { ok: true, avant: a.promesse.fin };
  },
  repeter(m, id) { const a = art.trouver(m, id); if (!a || !art.enVille(a)) return non('N’est pas en ville.'); if (m.tour.repetitions.includes(id)) return non('Vous avez déjà travaillé ensemble ce mois-ci.'); m.tour.repetitions.push(id); a.attr.ecriture = borne(a.attr.ecriture + Math.max(0, a.plafond.ecriture - a.attr.ecriture) * 0.05, 0, 99); a.fraicheur = borne(a.fraicheur + 14, 0, 100); a.lienJoueur = borne(a.lienJoueur + 0.05 * (1 - a.lienJoueur)); a.moral = borne(a.moral + 0.04); return { ok: true }; },
  atelier(m) { if (m.tour.atelier) return non('Un atelier par mois, les élèves ont aussi des maths.'); m.tour.atelier = true; m.ecole = borne(m.ecole + 0.09 * (1 - m.ecole)); m.mairie.relation = borne(m.mairie.relation + 0.035 * (1 - m.mairie.relation)); moi(m).ateliers = [...moi(m).ateliers.slice(-23), m.t]; for (const s of m.population) if (s.a === 0) { s.conn = borne(s.conn + 0.01 * (1 - s.conn)); s.int = borne(s.int + 0.005 * (1 - s.int)); } return { ok: true }; },
  recevoir(m) { if (m.tour.recu) return non('Vous vous êtes déjà vus ce mois-ci.'); m.tour.recu = true; m.mairie.relation = borne(m.mairie.relation + 0.03 * (1 - m.mairie.relation)); return { ok: true }; },
  demanderSubvention(m) { const r = peutDemander(m, moi(m)); if (r) return non(r); m.mairie.demande = m.t; return { ok: true }; },
  soutenir(m, nom) { if (!m.mairie.candidats) return non('Pas de campagne en cours.'); m.mairie.soutien = nom; return { ok: true }; },
  signer(m, id, { mensualite, part = 0.15, mois = 24 }) {
    const a = art.trouver(m, id), K = CONTRATS; if (!a) return non('Personne de ce nom.'); if (!(mensualite >= 0 && mensualite < 1e6)) return non('Cette mensualité n’a pas de sens.');
    if (!(part >= K.partMin && part <= K.partMax)) return non(`Ta part doit rester entre ${K.partMin * 100} et ${K.partMax * 100} %.`); if (!entierEntre(mois, K.moisMin, K.moisMax)) return non(`Un contrat dure de ${K.moisMin} à ${K.moisMax} mois.`);
    if (m.artistes.filter((x) => x.contrat?.org === 'joueur').length >= K.suivis) return non(`Tu défends déjà ${K.suivis} carrières. Une de plus, et tu n’en défends aucune.`);
    const r = art.accepteContrat(m, a, moi(m), { mensualite, part }); if (!r.ok) return non(`${a.nom} ${r.motif}.`);
    a.contrat = { org: 'joueur', mensualite, part, fin: m.t + mois }; a.lienJoueur = borne(a.lienJoueur + 0.1); carriere(m, a, `Signe avec ${moi(m).nom}.`, 3); noter(m, 'jalon', `Tu signes ${a.nom}, ${art.age(m, a)} ans.`, 3, id); return { ok: true };
  },

  // ---------- Les murs ----------
  prendreBail(m, { lieu, emprunter, dates, prix, nom, jour = 'vendredi' }) {
    const o = moi(m); if (lance(m)) return lance(m); if (LIEUX[lieu]?.type !== 'local') return non('Ce lieu n’est pas à louer.'); if (!entierEntre(dates, 1, DATES_CLUB) || !(prix >= 0 && prix <= PRIX.max)) return non('Il faut un nombre de soirs et un prix d’entrée.'); if (locataire(m, lieu)) return non('Le local est déjà pris.');
    const av = eco.avisBanque(m, o, lieu, { dates, prix }), pret = emprunter ? av.montant : 0; if (emprunter && !pret) return non('La banque refuse.');
    const apport = av.travaux - pret - av.cagnotte; if (o.tresorerie < apport) return non(`Il te manque ${Math.ceil(apport - o.tresorerie)} €.`);
    o.tresorerie -= apport; if (pret) o.prets.push({ mensualite: av.mensualite, reste: ECONOMIE.pret.duree, lieu }); o.baux.push({ lieu, depuis: m.t, nom, etat: 1 }); o.nomClub = nom; o.notoriete = borne(o.notoriete + ECONOMIE.effetOuverture); o.spectateurs = Math.round(o.spectateurs * 0.3); // la cagnotte ne sert qu’une fois
    commandes.programmer(m, { lieu, dates, prix, jour }); noter(m, 'jalon', `${nom} ouvre ses portes dans ${LIEUX[lieu].nom.replace(/^L’/, 'l’')} : ${LIEUX[lieu].places} places.`, 3); return { ok: true };
  },
  rendreBail(m, lieu) { const o = moi(m); if (!eco.estBail(o, lieu)) return non('Ce local n’est pas à toi.'); commandes.annuler(m, lieu); o.programmes = o.programmes.filter((p) => p.lieu !== lieu); o.baux = o.baux.filter((b) => b.lieu !== lieu); o.nomClub = o.baux[0]?.nom ?? null; noter(m, 'jalon', `Tu rends les clés de ${LIEUX[lieu].nom.replace(/^L’/, 'l’')}.`, 3); return { ok: true }; },
  // Des travaux complets remettent la salle à neuf. Sans eux, le confort baisse, puis la commission de sécurité s’en mêle.
  renover(m, lieu) { const o = moi(m), b = o.baux.find((x) => x.lieu === lieu); if (!b) return non('Ce local n’est pas à toi.'); if (b.etat > 0.9) return non('La salle est encore en bon état.'); const cout = eco.coutRenovation(m, o, lieu), r = commandes.payer(m, `Travaux, ${b.nom ?? LIEUX[lieu].nom}`, cout); if (!r.ok) return r; b.etat = 1; noter(m, 'jalon', `Travaux terminés. ${b.nom ?? 'Le club'} sent la peinture fraîche.`, 2); return { ok: true, cout }; },
};

// ---------- Tour de jeu ----------
export function ouvrirMois(m) {
  const o = moi(m);
  m.tour = { extras: [], resultats: null, repetitions: [], atelier: false, com: { affiches: {}, nbAffiches: 0, tracts: {}, nbTracts: 0, radio: false, presse: o.presse && m.t - o.presse.t <= 1 ? o.presse.force : 0 } };
  reserverTournees(m);
  for (const p of o.programmes) if (!p.spectacle) { const ids = [...p.plateau]; p.plateau = []; p.reserve = {}; if (p.format !== 'ouverte') for (const id of ids) { const a = art.trouver(m, id); if (a && art.joignable(a, o) && !rancune(m, a)) reserver(m, p, id); } }
  const liberees = spectacles.garderDates(m); programmerRivaux(m); liberees(); if (m.t) tirerEvenement(m);
}

// Une scène ouverte fait monter les amateurs du coin : gratuit, inégal, et c’est là que tout commence. Il en faut assez.
function inscrireAmateurs(m, prog) {
  const besoin = prog.dates * OUVERTE.passages, l = []; let tenu = 0; prog.reserve = {};
  for (const [a] of art.amateursDisponibles(m).filter((a) => art.datesLibres(a) > 0).map((a) => [a, tire(m) + (a.sansScene > 2 ? 0.3 : 0)]).sort((x, y) => y[1] - x[1])) {
    if (tenu >= besoin) break; const d = Math.min(prog.dates, art.datesLibres(a), OUVERTE.datesParAmateur); prog.reserve[a.id] = d; a.datesPrises += d; tenu += d; l.push(a);
  }
  return { l, tenu: borne(tenu / besoin) };
}

// Répartit le public et fait jouer tout le monde. Appelé une fois, au début de la soirée.
// Le résultat garde une copie de chaque programme : la soirée jouée ne dépend plus de ce que l’on fait ensuite.
export function jouerSoirees(m) {
  if (m.tour.resultats) return m.tour.resultats;
  if (m.tour.evenement) trancher(m, choixPrudent(m)); // qui ne dit mot choisit la prudence
  const offres = Object.values(m.orgs).filter((o) => !o.ferme).flatMap((org) => org.programmes.map((prog) => ({ org, prog })));
  const ferme = m.national.fermeture > 0; // salles closes : personne ne joue, personne ne juge
  const fetes = offresFestivals(m), repartis = repartir(m, [...offres, ...fetes]); // un festival prend son public dans la même ville, le même mois
  m.tour.festivals = repartis.slice(offres.length).map((r) => jouerFestival(m, r));
  m.tour.resultats = repartis.slice(0, offres.length).map((r) => {
    if (ferme) return { ...r, prog: { ...r.prog, plateau: [...r.prog.plateau], reserve: {}, com: null }, passages: [], annule: true };
    const ouverte = r.prog.format === 'ouverte', inscrits = ouverte ? inscrireAmateurs(m, r.prog) : null, l = inscrits?.l ?? r.prog.plateau.map((id) => art.trouver(m, id)).filter(Boolean), poids = r.parSegment.reduce((a, b) => a + b, 0) || 1, duo = complicite(m, r.prog.plateau);
    const gout = (st) => m.population.reduce((s, x, i) => s + x.gouts[st] * r.parSegment[i], 0) / poids;
    const joues = l.map((a, i) => { const { qualite, trac } = art.passage(m, a, { remplissage: r.remplissage, dernier: i === l.length - 1, gout: gout(a.style), complicite: duo[a.id] ?? 0, solo: r.prog.solo }); return trac ? { id: a.id, qualite, trac } : { id: a.id, qualite }; });
    for (const i of r.prog.invites ?? []) joues.push({ nom: i.nom, invite: true, id: i.id, qualite: Math.round(borne(i.niveau * 0.85 + 12 + tire(m) * 8, 0, 99)) });
    // passages : la soirée que l’on montre, cinq au plus, tête d’affiche en dernier. suite : ceux des autres soirs du mois.
    const res = { ...r, prog: { ...r.prog, plateau: [...r.prog.plateau], reserve: { ...r.prog.reserve }, com: null }, passages: joues.slice(-ARTISTES.affiche.base) }; if (inscrits) res.tenu = inscrits.tenu; if (joues.length > ARTISTES.affiche.base) res.suite = joues.slice(0, -ARTISTES.affiche.base);
    return res;
  });
  return m.tour.resultats;
}
export const mesResultats = (m) => (m.tour.resultats ?? []).filter((r) => r.org === 'joueur');

// Une soirée jouée : l’argent, la réputation, le métier qui rentre, les liens qui se nouent.
function compterSoiree(m, r, bilan) {
  const org = m.orgs[r.org], mien = org.id === 'joueur', dates = r.prog.dates, lignes = [...eco.recettesProgramme(m, org, r.prog, r, r.satisfaction), ...eco.chargesProgramme(m, org, r.prog)], solde = eco.somme(lignes);
  const solo = r.prog.spectacle ? spectacles.spectacle(m, r.prog.spectacle) : null, titre = solo ? { spectacle: solo.id } : {};
  const populaire = r.parSegment.reduce((s, n, i) => s + (m.population[i].r === 0 || m.population[i].a === 0 ? n : 0), 0);
  if (r.annule) { org.tresorerie += solde; if (mien) { bilan.soirees.push({ lieu: r.prog.lieu, dates, parDate: 0, places: r.places, total: 0, refuses: 0, satisfaction: Math.round(org.reputation), solde, gratuit: r.prog.prix === 0, annule: true, causes: r.causes }); bilan.lignes.push(...lignes); delete r.causes; } return; }
  const bail = org.baux.find((b) => b.lieu === r.prog.lieu); if (bail) bail.recettes = (bail.recettes ?? 0) + lignes.filter(([n]) => n === 'Billetterie' || n === 'Bar').reduce((s, x) => s + x[1], 0);
  org.tresorerie += solde; org.spectateurs += r.total; org.dernierAtt = mien || org.id === 'theatre' ? null : r.att;
  org.reputation += (r.satisfaction - org.reputation) * Math.min(0.4, 0.08 + r.total / 900); org.notoriete = borne(org.notoriete + Math.sqrt(r.total) * NOTORIETE.parRacine * (1 - org.notoriete) * (0.6 + r.satisfaction / 130));
  if (r.refuses > r.places * 0.3) org.notoriete = borne(org.notoriete + NOTORIETE.complet * (1 - org.notoriete)); // « complet » fait parler
  const l = [];
  for (const p of tousPassages(r)) if (!p.invite) {
    const a = art.trouver(m, p.id); if (!a) continue; l.push(a); const d = r.prog.reserve[a.id] ?? dates; if (mien) a.rencontre = true;
    const gain = art.apresSoiree(m, a, { org, lieu: r.prog.lieu, dates: d, qualite: p.qualite, public: r.parDate, trac: p.trac, cachetTotal: solo ? representationLocale(m, solo, r, lignes) : r.prog.format === 'ouverte' ? 0 : art.cachet(m, a, org) * d });
    if (mien) { bilan.progres.push({ id: a.id, qualite: p.qualite, gain }); if (p.qualite < 34 && !(m.dernierBide?.t === m.t && m.dernierBide.qualite <= p.qualite)) m.dernierBide = { t: m.t, id: a.id, lieu: r.prog.lieu, qualite: p.qualite }; }
  }
  art.tisserLiens(m, l);
  org.historique.push({ t: m.t, lieu: r.prog.lieu, dates, public: r.total, remplissage: r.remplissage, satisfaction: r.satisfaction, solde, gratuit: r.prog.prix === 0, populaire: Math.round(populaire), ...titre });
  if (!mien) return;
  if (!solo) org.memoire[r.prog.lieu] = { plateau: r.prog.format === 'ouverte' ? org.memoire[r.prog.lieu]?.plateau ?? [] : [...r.prog.plateau], dates, prix: r.prog.prix, jour: r.prog.jour, format: r.prog.format };
  bilan.soirees.push({ lieu: r.prog.lieu, dates, parDate: r.parDate, places: r.places, total: r.total, refuses: r.refuses, satisfaction: r.satisfaction, solde, gratuit: r.prog.prix === 0, causes: r.causes, ...titre }); bilan.lignes.push(...lignes); delete r.causes;
  m.mairie.relation = borne(m.mairie.relation + (0.006 + (r.prog.prix === 0 ? 0.01 : 0) + Math.min(0.012, populaire / 9000)) * (1 - m.mairie.relation));
  if (org.historique.length === 1 && !org.moisJoues) noter(m, 'jalon', `Première soirée : ${r.parDate} personne${r.parDate > 1 ? 's' : ''}, satisfaction ${r.satisfaction} sur 100.`, 3);
}

// Loyers, salaires, contrats, impôts. Les charges se répartissent sur les soirées du mois, pour que chacune dise ce qu’elle a vraiment coûté.
function compterCharges(m, org, soldeSoirees, bilan) {
  const f = [...eco.chargesFixes(m, org), ...eco.chargesAnnuelles(m, org)]; for (const p of org.prets) p.reste--; org.prets = org.prets.filter((p) => p.reste > 0);
  for (const a of m.artistes) if (a.contrat?.org === org.id) {
    if (a.contrat.mensualite) f.push([`Contrat, ${a.nom}`, -a.contrat.mensualite]); a.revenus += a.contrat.mensualite; const com = Math.round(a.revenusExt * a.contrat.part); if (com) f.push([`Commission, ${a.nom}`, com]);
    if (a.contrat.fin <= m.t) { a.contrat = null; carriere(m, a, `Fin de contrat avec ${org.nom}.`, 1); if (org.id === 'joueur') noter(m, 'jalon', `Le contrat de ${a.nom} est terminé.`, 2, a.id); }
  }
  let total = eco.somme(f); if (org.ardoise > 0) { const s = Math.round(Math.min(org.ardoise, Math.max(0, soldeSoirees + total) * ECONOMIE.faillite.saisie)); if (s > 0) { f.push(['Créanciers de la faillite', -s]); org.ardoise -= s; total -= s; } }
  org.tresorerie += total; if (org.id === 'joueur') bilan.lignes.push(...f);
  const duMois = org.historique.filter((h) => h.t === m.t), dates = duMois.reduce((s, h) => s + h.dates, 0); let reste = total; duMois.forEach((h, i) => { const part = i === duMois.length - 1 ? reste : Math.round(total * h.dates / dates); h.solde += part; reste -= part; });
  org.historique = org.historique.filter((h) => h.t > m.t - ECONOMIE.historique).slice(-ECONOMIE.historiqueMax); if (duMois.length) org.moisJoues++; org.notoriete *= duMois.length || m.national.fermeture > 0 ? NOTORIETE.retenue : NOTORIETE.silence;
  eco.userLieux(org); for (const x of eco.reviserLoyers(m, org)) if (org.id === 'joueur') noter(m, 'jalon', x.apres > x.avant ? `Bail révisé : le propriétaire a compté la file d’attente. Le loyer ${duLieu(x.lieu)} passe à ${eco.eur(x.apres)}.` : `Bail révisé : le propriétaire a trouvé la salle un peu vide. Le loyer ${duLieu(x.lieu)} redescend à ${eco.eur(x.apres)}.`, 2);
  return soldeSoirees + total;
}
const tenirComptes = (m, org, solde) => { org.comptes.push({ t: m.t, solde: Math.round(solde) }); if (org.comptes.length > ECONOMIE.comptes) org.comptes.shift(); };

// Une salle louée se reconduit tant que le patron y croit. Un club est chez lui.
function reconduire(m, o, bilan) {
  bilan.reconduits = []; bilan.nonReconduits = [];
  o.programmes = o.programmes.filter((p) => {
    if (p.spectacle) return spectacles.spectacle(m, p.spectacle)?.phase === 'rodage' && LIEUX[p.lieu].type !== 'theatre' && eco.coutLocation(m, o, p) * p.dates <= o.tresorerie + 200; // le rodage continue jusqu’au départ en tournée
    const refuser = (motif) => { bilan.nonReconduits.push({ lieu: p.lieu, motif }); return false; }, L = LIEUX[p.lieu]; if (eco.estBail(o, p.lieu)) { bilan.reconduits.push(p.lieu); return true; }
    const v = o.historique.filter((h) => h.lieu === p.lieu && !h.spectacle).slice(-RECONDUCTION.patience), faibles = v.filter((h) => h.remplissage < RECONDUCTION.remplissage).length;
    if (L.type === 'theatre') return refuser('Le Grand Théâtre se réserve à chaque fois : l’affiche suivante est déjà annoncée.');
    if (L.type === 'municipale' && (v.at(-1)?.remplissage ?? 0) < RECONDUCTION.municipale) return refuser('La salle municipale n’était pas assez remplie : la mairie prête la date au club de bridge.');
    if (v.length >= RECONDUCTION.patience && faibles >= RECONDUCTION.patience) return refuser(`Deux mois de suite avec presque personne : ${L.patron} reprend ses soirs.`);
    if (eco.coutLocation(m, o, p) * p.dates > o.tresorerie + 200) return refuser('Tu n’as plus de quoi payer la location.');
    bilan.reconduits.push(p.lieu); return true;
  });
}

function faillite(m, o, bilan) {
  const F = ECONOMIE.faillite, club = o.baux.length, dette = o.prets.reduce((s, p) => s + p.mensualite * p.reste, 0) + Math.max(0, -o.tresorerie); bilan.faillite = true;
  for (const S of enProduction(m, 'joueur')) terminer(m, S, 'faillite');
  for (const b of [...o.baux]) commandes.rendreBail(m, b.lieu); for (const a of m.artistes) if (a.contrat?.org === 'joueur') { a.contrat = null; carriere(m, a, `Se retrouve libre après la faillite de ${o.nom}.`, 2); }
  Object.assign(o, { programmes: [], prets: [], tresorerie: F.reste, reputation: o.reputation * F.reputation, notoriete: o.notoriete * F.notoriete, rouge: 0, salaires: 1, ardoise: Math.round((o.ardoise + dette) * F.dette / 100) * 100, interdit: m.t + F.interdit });
  noter(m, 'jalon', club ? 'Faillite. Le club ferme, les chaises partent aux enchères. Le micro, tu l’as gardé.' : 'Les caisses sont vides. Tu repars de zéro, avec le carnet d’adresses.', 3);
}

// La commission de sécurité ferme une salle trop usée jusqu’aux travaux.
function commission(m, o) { for (const b of o.baux) if (b.etat < ECONOMIE.usure.fermeture) { b.etat = ECONOMIE.usure.fermeture + 0.12; m.tour.extras.push(['Mise aux normes imposée', -Math.round(LIEUX[b.lieu].travaux * 0.2 * m.national.prix)]); o.tresorerie -= Math.round(LIEUX[b.lieu].travaux * 0.2 * m.national.prix); o.reputation = borne(o.reputation - 6, 0, 100); noter(m, 'jalon', `La commission de sécurité est passée ${b.nom ? `voir l’état ${duNom(b.nom)}` : 'au club'}. Elle est repartie avec un casque.`, 2); } }

// En décembre, on choisit ce que l’on retiendra de l’année.
function cloreAnnee(m, bilan) {
  if (moisCivil(m.t) !== 11) return; const an = annee(m.t), v = revelation(m);
  if (v) { carriere(m, v.a, `Révélation de l’année ${an}.`, 3); v.a.revele = an; const Il = art.ac(v.a, 'Il', 'Elle');
    noter(m, 'artiste', `Révélation de l’année : ${v.a.nom}, ${art.age(m, v.a)} ans. ${choix(m, [`${Il} dit que rien n’a changé. Tout a changé.`, `En janvier, ${Il.toLowerCase()} jouait devant des manteaux.`, `Sa famille a enfin arrêté de demander quand ${Il.toLowerCase()} trouverait un vrai travail.`, `${Il} a remercié tout le monde, puis encore tout le monde.`, `Le Petit Klapper a écorché son nom. C’est la gloire.`, `Trois personnes affirment l’avoir ${art.ac(v.a, 'découvert', 'découverte')}. Elles ne se connaissent pas.`, `On lui a demandé un autographe à la boulangerie. ${Il} a signé le sachet.`, `« Et sinon, dans la vie ? » : plus personne ne lui pose la question.`])}`, 3, v.a.id); }
  m.annales[an] = choisirFaits(m, an); bilan.annee = { annee: an, faits: recitAnnuel(m, an) };
  for (const a of m.artistes) if (a.statut !== 'retraite') a.repere = { niveau: Math.round(art.niveau(a) * 10) / 10, local: Math.round(a.notoLocale), nat: Math.round(a.notoNat) }; else delete a.repere;
}

// Clôt le mois. bonus : effet des décisions prises en direct, par lieu.
export function cloreMois(m, bonus = {}) {
  jouerSoirees(m);
  const o = moi(m), etat = () => ({ culture: pop.cultureLocale(m), reputation: o.reputation, notoriete: o.notoriete, rang: m.rang, relation: m.mairie.relation });
  const bilan = { t: m.t, date: dateTexte(m.t), soirees: [], lignes: [], progres: [], avant: etat() }, res = m.tour.resultats, soldes = {};
  // D’abord ce que le public en a pensé, tant que le monde est celui de la soirée ; ensuite les conséquences.
  const vus = new Set(); // ce qui s’est passé en direct ne vaut que pour la soirée que l’on a vue
  for (const r of res) { const mien = r.org === 'joueur' && !vus.has(r.prog.lieu), b = mien && Number.isFinite(bonus[r.prog.lieu]) ? borne(bonus[r.prog.lieu], -30, 30) : 0, org = m.orgs[r.org]; if (mien) vus.add(r.prog.lieu); r.prix = r.prog.prix; r.satisfaction = satisfaction(m, org, r, b); if (r.org === 'joueur') r.causes = expliquer(m, org, r, b); }
  for (const r of res) { const avant = m.orgs[r.org].tresorerie; compterSoiree(m, r, bilan); soldes[r.org] = (soldes[r.org] ?? 0) + m.orgs[r.org].tresorerie - avant; }
  for (const vivre of [vivreSpectacles, vivreFestivals]) for (const [id, s] of Object.entries(vivre(m, bilan))) soldes[id] = (soldes[id] ?? 0) + s;
  for (const org of Object.values(m.orgs)) if (!org.ferme && org.id !== 'theatre') { const s = compterCharges(m, org, soldes[org.id] ?? 0, bilan); if (org.id !== 'joueur') tenirComptes(m, org, s); }

  m.marche = { spectateurs: res.reduce((s, r) => s + r.total, 0), refuses: res.reduce((s, r) => s + r.refuses, 0), remplissage: res.length ? moyenne(res.map((r) => r.remplissage)) : 0.5, datesOuvertes: res.filter((r) => r.prog.format === 'ouverte').reduce((s, r) => s + r.prog.dates, 0), offres: res.map((r) => ({ org: r.org, lieu: r.prog.lieu, dates: r.prog.dates, prix: r.prog.prix, parDate: r.parDate, places: r.places, total: r.total, satisfaction: r.satisfaction })) };
  if (!(m.national.fermeture > 0)) { pop.digererVisites(m, [...res, ...(m.tour.festivals ?? [])]); presse(m, res); } pop.deriver(m); pop.evoluerDemographie(m); pop.vieillir(m); evoluerHabitudes(m, res, art.amateursDisponibles(m).length); evoluerNational(m);
  suivrePromesses(m); suivreLiens(m); art.vieDesArtistes(m); viePolitique(m); deciderRivaux(m); produireRivaux(m); evoluerVilles(m); commission(m, o);

  if (o.tresorerie < -ECONOMIE.decouvert * m.national.prix || (o.tresorerie < -400 && !o.baux.length)) o.rouge++; else o.rouge = 0;
  if (o.rouge >= ECONOMIE.moisDecouvert) faillite(m, o, bilan);
  bilan.lignes.push(...m.tour.extras); bilan.solde = eco.somme(bilan.lignes); tenirComptes(m, o, bilan.solde); cloreAnnee(m, bilan);
  bilan.apres = etat(); bilan.nouvelles = m.chronique.filter((c) => c.t === m.t && (c.genre !== 'jalon' || c.poids >= 3)); bilan.tresorerie = o.tresorerie;
  archiver(m, { t: m.t, culture: bilan.apres.culture, national: m.national.popularite * 100, spectateurs: m.marche.spectateurs, miens: bilan.soirees.reduce((s, x) => s + x.total, 0), solde: bilan.solde, tresorerie: o.tresorerie, reputation: o.reputation, notoriete: o.notoriete * 100, artistes: m.artistes.filter(art.enVille).length, scenes: Object.values(m.orgs).filter((x) => !x.ferme && x.programmes.length).length, rang: m.rang });
  reconduire(m, o, bilan);
  m.t++; ouvrirMois(m);
  return bilan;
}

export { serialiser, restaurer, evenementCourant, promesses, biographie, recitAnnuel, joursLibres, soirsLibres, dansLieu, pop, art, eco, spectacles, festivals, prevoir, preparer, locataire, DEPART, POPULATION, chance };
