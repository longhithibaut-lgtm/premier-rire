// Le festival : un rendez-vous annuel que l’on prépare des mois à l’avance, et que le ciel peut défaire en une heure.
// Un festival appartient à une organisation. Il a une renommée, une équipe qui fatigue, une mémoire de ses éditions, et parfois un projet en cours.
// Le public d’ici vient du même marché que toutes les soirées du mois ; les visiteurs viennent pour la renommée et les têtes d’affiche.
import { FESTIVAL as K, SCENES_FESTIVAL, MARCHE, ECONOMIE } from './params.js';
import { aPart, tire, entre, normale, chance, choix, borne, moyenne } from './alea.js';
import { age, niveau, vedette, trouver, enVille, joignable, cachet, ac, passage, apresSoiree, creerArtiste } from './artistes.js';
import { creerProgramme, actifs } from './acteurs.js';
import { offresRivales } from './economie.js';
import { prevoir } from './marche.js';
import { generosite } from './institutions.js';
import { noter, carriere, moisCivil, annee, dateTexte, MOIS } from './chronique.js';
import { souvenir, attachement, prevoirSuite } from './memoire.js';
import { TETES, FESTIVALS, VOISINS } from './noms.js';

const non = (motif) => ({ ok: false, motif }), arrondir = (n) => Math.round(n / 10) * 10, commence = (m) => (m.tour.resultats ? non('La soirée a déjà commencé.') : null);
export const festivalDe = (m, org) => m.festivals.find((f) => f.org === org && !f.fini) ?? null;
export const festival = (m, id) => m.festivals.find((f) => f.id === id) ?? null;
export const enPreparation = (m) => m.festivals.filter((f) => f.projet && !f.fini);

// ---------- Têtes d’affiche et concurrence ----------
// Ceux que tout le pays s’arrache montent et redescendent, année après année. Fonction pure de la graine et de la date.
function gloire(m, nom, t) { const d = aPart(m, 'gloire', nom), base = entre(d, 0.35, 0.8), phase = tire(d) * 6.283, periode = entre(d, 60, 150); return borne(base + 0.28 * Math.sin(t / periode * 6.283 + phase), 0.15, 1.05); }
/** Qui pourrait fermer la soirée en t : les vedettes du pays, et les enfants de Mulhouse que la France connaît. Les agents savent lire une affluence. */
export function tetesPossibles(m, t, f = festivalDe(m, 'joueur')) {
  const T = K.tetes, px = m.national.prix * (1 + (f?.renommee ?? 0) * T.affluence), avance = t - m.t, k = avance >= 6 ? T.tot : avance <= 2 ? T.tard : 1, d = aPart(m, 'dispo', Math.floor(t / 2));
  const venues = TETES.map((nom) => { const g = gloire(m, nom, t), libre = tire(d) < 0.5 + avance * 0.05; return { id: `t:${nom}`, nom, vedette: Math.round(g * 100) / 100, niveau: Math.round(66 + g * 20), style: ['absurde', 'quotidien', 'noir'][nom.length % 3], cachet: arrondir((T.base + Math.pow(g, T.puissance) * T.coef) * px * k), libre }; }).filter((x) => x.libre);
  const pays = m.artistes.filter((a) => a.statut !== 'retraite' && a.notoNat > 22 && (a.rencontre || a.origine === 'Mulhouse')).map((a) => ({ id: a.id, nom: a.nom, vedette: Math.round(vedette(a) * 100) / 100, niveau: Math.round(niveau(a)), style: a.style, pays: true, cachet: arrondir(Math.max(300 * px, cachet(m, a) * T.pays * (1 - borne(attachement(m, a) + a.lienJoueur * 0.5) * T.attache))) }));
  return [...pays, ...venues].sort((x, y) => y.vedette - x.vedette);
}
/** Les festivals d’humour des autres villes : { ville, nom, mois, force }. Leur mois ne change presque jamais. */
export const voisins = (m) => VOISINS.map(([ville, nom]) => { const d = aPart(m, 'voisin', ville), mois = m.deplaces?.[ville] ?? 3 + Math.floor(tire(d) * 8); return { ville, nom, mois, force: Math.round(borne(entre(d, 0.25, 0.8) * (0.55 + m.national.popularite), 0.1, 1) * 100) / 100 }; });
const gene = (m, mois) => voisins(m).reduce((s, v) => s + (v.mois === mois ? v.force : Math.abs(v.mois - mois) === 1 ? v.force * 0.25 : 0), 0);

// ---------- Prévoir ----------
const portee = (p) => K.com[p.com].portee, places = (p) => (p.replie ? Math.min(SCENES_FESTIVAL.rues.places, Math.round(SCENES_FESTIVAL[p.scene].places / 2)) : SCENES_FESTIVAL[p.scene].places);
const fraichir = (f) => 1 - (f?.usure ?? 0) * K.usure.effet;
function affiche(m, f, p, troupe) { // ce que le programme promet : une moyenne, un sommet
  const n = p.jours * K.passages, jeunes = Math.min(n - p.tetes.length, p.jeunes), reste = Math.max(0, n - jeunes - p.tetes.length), l = [...p.tetes.map((x) => x.niveau), ...troupe.slice(0, reste).map(niveau), ...Array(jeunes).fill(38), ...Array(Math.max(0, reste - troupe.length)).fill(30)], v = p.tetes.map((x) => x.vedette).sort((x, y) => y - x);
  return { styles: { absurde: 0.25, quotidien: 0.25, local: 0.25, noir: 0.25 }, niveau: moyenne(l), vedette: (v[0] ?? 0) * 0.75 + (v[1] ?? 0) * 0.2 + (v[2] ?? 0) * 0.1, fraicheur: 80 * fraichir(f), couverture: 1 };
}
const troupeProbable = (m, org) => m.artistes.filter((a) => enVille(a) && a.statut !== 'retraite' && a.notoNat < 45 && joignable(a, org) && (org.id !== 'joueur' || a.rencontre)).sort((x, y) => niveau(y) - niveau(x));
function programmeDe(m, f, p, org) {
  const S = K.scenes[p.scene], mois = moisCivil(p.t), renommee = (f?.renommee ?? K.renommee.depart) / 100;
  return creerProgramme({ lieu: p.scene, jour: 'samedi', dates: p.jours, prix: p.prix, format: 'festival', festival: f?.id ?? 'projet', att: affiche(m, f, p, troupeProbable(m, org)), com: { base: portee(p) + renommee * 0.4 }, curieux: 1 + (K.curieux - 1) * S.air * K.saison[mois], elan: (K.elan.base + K.elan.renommee * renommee) * K.saison[mois] / MARCHE.saison[mois] });
}
// Ceux qui viennent d’ailleurs, sur tout le festival, avant de regarder le ciel et la taille de la scène.
function visiteursAttendus(m, f, p) {
  const V = K.visiteurs, r = (f?.renommee ?? K.renommee.depart) / 100, v = p.tetes.reduce((s, x, i) => s + x.vedette * [1, 0.45, 0.25, 0.15][i], 0), juste = (V.juste[0] + V.juste[1] * r + V.juste[2] * v) * m.national.prix;
  return V.base * Math.pow(r + portee(p) * 0.06 + v * 0.05, V.puissance) * (1 + V.vedette * v) * Math.pow(p.jours, 0.6) * (0.55 + m.national.popularite) * m.national.conjoncture * K.saison[moisCivil(p.t)] * fraichir(f) / (1 + V.concurrence * gene(m, moisCivil(p.t))) * Math.exp(-V.prix * Math.max(0, p.prix / juste - 0.8));
}
const abriCout = (m, p) => (p.abri ? Math.round(places(p) * K.abri * K.scenes[p.scene].air * m.national.prix) : 0);
const comCout = (m, p) => K.com[p.com].cout * Math.pow(places(p) / 260, K.puissanceCom) * m.national.prix;
/** Ce que le festival coûtera, sauf ce qui dépend du nombre de gens. */
export function couts(m, p, org) {
  const S = K.scenes[p.scene], px = m.national.prix, asso = org.statut === 'association', n = p.jours * K.passages, jeunes = Math.min(p.jeunes, n - p.tetes.length), l = troupeProbable(m, org).slice(0, Math.max(0, n - jeunes - p.tetes.length));
  return [['Scène, son et sécurité', arrondir((S.fixe + S.jour * p.jours) * px * (asso ? 0.9 : 1))], ['Têtes d’affiche', p.tetes.reduce((s, x) => s + x.cachet, 0)], ['Artistes d’ici', arrondir(l.reduce((s, a) => s + Math.max(30 * px, cachet(m, a, org) * 0.8), 0))], ['Jeunes à découvrir', arrondir(jeunes * K.defraiement * px)], ['Affiches et annonces', arrondir(comCout(m, p))], ...(p.abri ? [['Chapiteaux', abriCout(m, p)]] : [])].filter((x) => x[1]);
}
const somme = (l) => l.reduce((s, x) => s + x[1], 0);
// Ce que chacun promet d’apporter, si tout le monde dit oui.
export function sponsorAttendu(m, f, p, attendus) { const P = K.partenaires[p.partenaire]; if (!P) return 0; const r = f?.renommee ?? K.renommee.depart; return arrondir((P.base + r * P.renommee + attendus * P.public) * m.national.prix * m.national.conjoncture); }
export function aideAttendue(m, f, p, org) { const M = K.mairie, total = somme(couts(m, p, org)); return arrondir(Math.min(M.max * m.national.prix, total * M.part * generosite(m) * (0.5 + m.mairie.relation) * (p.prix ? 1 : M.gratuit)) * borne(1.15 - org.tresorerie / (60000 * m.national.prix), 0.15, 1)); }
const chanceMairie = (m, f) => borne(K.mairie.chance + m.mairie.relation * 0.7 + (generosite(m) - 1) * 0.4 + (f?.editions.length >= K.institution.editions ? 0.25 : (f?.renommee ?? 0) / 300), 0.08, 0.96);
const ciel = (p, pluvieux) => { const S = K.scenes[p.scene], abri = p.abri ? K.protege : 1; return (1 - (pluvieux ? K.degat : 0) * S.air * abri) * (1 - K.froid[moisCivil(p.t)] * S.air * (0.5 + abri * 0.5)); };
/** L’aperçu : public, argent et risques, avec un ciel moyen, puis le pire et le meilleur. */
export function previsionFestival(m, p, org = m.orgs.joueur, f = festivalDe(m, org.id)) {
  const prog = programmeDe(m, f, p, org), r = prevoir(m, org, prog, [...offresRivales(m), ...(org.id === 'joueur' ? [] : m.orgs.joueur.programmes.map((x) => ({ org: m.orgs.joueur, prog: x })))], { saison: MARCHE.saison[moisCivil(p.t)] }), dehors = visiteursAttendus(m, f, p), cap = places(p) * p.jours, pluie = K.pluie[moisCivil(p.t)], ici = Math.min(cap, r.demande);
  const gens = (k, meteo) => Math.round(Math.min(cap, (ici + dehors) * k) * meteo), moyen = ciel(p, false) * (1 - pluie) + ciel(p, true) * pluie, lignes = couts(m, p, org), total = somme(lignes), attendus = gens(1, moyen), sponsor = sponsorAttendu(m, f, p, attendus) * (K.partenaires[p.partenaire]?.chance ?? 0), aide = p.mairie ? aideAttendue(m, f, p, org) : 0;
  const solde = (n, s, a) => arrondir(recette(m, p, n) + s + a - total), P = chanceMairie(m, f);
  return { lignes, total, acompte: arrondir(total * K.acompte), places: places(p), capacite: cap, public: attendus, bas: gens(0.65, ciel(p, true)), haut: gens(1.4, ciel(p, false)), dehors: Math.round(dehors), pluie, sponsor: arrondir(sponsor), aide, chanceAide: p.mairie ? P : 0, solde: solde(attendus, sponsor, aide * P), soldeBas: solde(gens(0.65, ciel(p, true)), 0, 0), soldeHaut: solde(gens(1.4, ciel(p, false)), sponsor, aide), gene: voisins(m).filter((v) => v.mois === moisCivil(p.t)) };
}
const recette = (m, p, n) => n * (p.prix * (1 - ECONOMIE.taxes) + (p.prix ? 0 : K.chapeau * m.national.prix) + (K.buvette * (p.partenaire === 'brasserie' ? 0.6 : 1) - K.parTete * (p.scene === 'square' ? 0.25 : p.scene === 'rues' ? 0.5 : 1)) * m.national.prix);

// ---------- Annoncer ----------
export function creerFestival(m, org, nom) { const f = { id: `f${m.prochainId++}`, org: org.id, nom, creation: m.t, renommee: K.renommee.depart, usure: 0, equipe: 1, editions: [], projet: null, derniere: null, fini: null }; m.festivals.push(f); return f; }
function annoncer(m, f, org, p) {
  const total = somme(couts(m, p, org)), acompte = arrondir(total * K.acompte); org.tresorerie -= acompte;
  f.projet = { ...p, tetes: p.tetes.map((x) => ({ ...x })), annonce: m.t, verse: acompte, sponsor: null, aide: null, imprevu: 0 };
  if (p.tetes.some((x) => !x.pays) && chance(m.des, K.annonce)) f.projet.defection = p.tetes.find((x) => !x.pays).id; return acompte;
}
const ouT = (p) => SCENES_FESTIVAL[p.scene].ou, rang = (n) => (n === 1 ? 'Première édition' : `${n}ᵉ édition`);

// ---------- Jouer ----------
/** Les festivals du mois entrent sur le marché à côté des soirées. */
export const offresFestivals = (m) => (m.national.fermeture > 0 ? [] : enPreparation(m).filter((f) => f.projet.t === m.t && m.orgs[f.org] && !m.orgs[f.org].ferme).map((f) => ({ org: m.orgs[f.org], prog: programmeDe(m, f, f.projet, m.orgs[f.org]) })));
/** Des visages d’ailleurs viennent tenter leur chance ; certains restent. */
function recruterJeunes(m, f, p) {
  const libres = m.artistes.filter((a) => enVille(a) && ['amateur', 'semi'].includes(a.statut) && niveau(a) < 58 && age(m, a) < 40 && !(a.jury > m.t - 30)).map((a) => [a, tire(m.des) + (a.rencontre ? 0.2 : 0) + a.perso.audace * 0.4]).sort((x, y) => y[1] - x[1]).map((x) => x[0]), n = Math.min(p.jeunes, p.jours * K.passages - p.tetes.length), ici = libres.slice(0, Math.ceil(n * 0.7));
  return { ici, ailleurs: Math.max(0, n - ici.length) };
}
export function jouerFestival(m, r) {
  const f = festival(m, r.prog.festival), p = f.projet, org = m.orgs[f.org], S = K.scenes[p.scene], mois = moisCivil(m.t), cap = places(p), d = m.des, fatigue = Math.max(0, K.equipe.seuil - f.equipe) / K.equipe.seuil;
  // Jour par jour : ceux d’ici, ceux d’ailleurs, et le ciel.
  const dehors = visiteursAttendus(m, f, p) * Math.exp(normale(d, 0, K.visiteurs.humeur)), parts = Array.from({ length: p.jours }, (_, i) => 1 + (i === p.jours - 1 ? 0.35 : 0)), tot = parts.reduce((x, y) => x + y, 0), jours = [];
  for (const part of parts) { const pluie = tire(d) < Math.min(0.9, K.pluie[mois] + (p.orage ? 0.3 : 0)), veulent = (r.demande + dehors) * part / tot * ciel(p, pluie), n = Math.round(Math.min(cap, veulent)); jours.push({ pluie, n, refuses: Math.max(0, Math.round(Math.min(cap, veulent - n))) }); }
  const total = jours.reduce((s, j) => s + j.n, 0), local = Math.min(1, r.demande / Math.max(1, r.demande + dehors)), remplissage = total / (cap * p.jours), mouilles = jours.filter((j) => j.pluie).length;
  // Qui joue : les têtes, les jeunes, et la troupe d’ici.
  const { ici, ailleurs } = recruterJeunes(m, f, p), dejaLa = new Set([...ici.map((a) => a.id), ...p.tetes.map((x) => x.id)]), troupe = troupeProbable(m, org).filter((a) => !dejaLa.has(a.id)).slice(0, Math.max(0, p.jours * K.passages - p.tetes.length - p.jeunes)), jouer = (a) => passage(m, a, { remplissage: Math.min(1, remplissage * 1.3), dernier: false, gout: 0.25 }).qualite;
  const passages = [...p.tetes.map((x) => { const a = x.pays && trouver(m, x.id); return { nom: x.nom, id: a?.id ?? null, tete: true, qualite: a ? jouer(a) : Math.round(borne(x.niveau * 0.85 + 12 + tire(d) * 10, 0, 99)) }; }), ...ici.map((a) => ({ id: a.id, nom: a.nom, jeune: true, qualite: jouer(a) })), ...troupe.map((a) => ({ id: a.id, nom: a.nom, qualite: jouer(a) }))];
  const q = passages.map((x) => x.qualite), haut = q.length ? Math.max(...q) : 30, couverture = borne((passages.length + ailleurs) / (p.jours * K.passages)), N = K.note, plateau = q.length ? moyenne(q) * N.moyenne + haut * (1 - N.moyenne) : 30;
  const effets = { affiche: Math.round((plateau * couverture + 30 * (1 - couverture) - 50) * N.affiche), monde: Math.round((Math.min(1, remplissage) - 0.45) * N.monde), attente: -Math.round(f.renommee * N.attente), pluie: -Math.round(mouilles / p.jours * 16 * S.air * (p.abri ? 0.35 : 1)), equipe: -Math.round(fatigue * K.equipe.malus), usure: -Math.round(f.usure * 14), prix: p.prix ? -Math.round(Math.max(0, p.prix / m.national.prix - 12 - f.renommee * 0.2) * 0.7) : 4 };
  const note = Math.round(borne(N.base + Object.values(effets).reduce((x, y) => x + y, 0), 5, 98));
  return { festival: f.id, org: f.org, prog: { ...r.prog, com: null, att: null }, parSegment: r.parSegment.map((x) => x * (r.total ? Math.min(1, total * local / r.total) : 0)), jours, total, local: Math.round(total * local), visiteurs: Math.round(total * (1 - local)), refuses: jours.reduce((s, j) => s + j.refuses, 0), remplissage, passages, ailleurs, effets, note, satisfaction: note, prix: p.prix, dehors: Math.round(dehors), attenduIci: Math.round(r.demande) };
}
const RECITS = {
  four: (f, r) => `${f.nom} : ${r.total} personnes, et ${r.jours.some((j) => j.pluie) ? 'beaucoup d’eau' : 'beaucoup d’air entre elles'}. Le stand de tartes flambées a mangé son stock.`,
  bon: (f, r) => `${f.nom}, ${rang(f.editions.length).toLowerCase()} : ${r.total.toLocaleString('fr-FR')} personnes. Un couple de Colmar a demandé si c’était tous les ans. On a répondu oui sans réfléchir.`,
  grand: (f, r) => `${f.nom} : ${r.total.toLocaleString('fr-FR')} personnes en ${r.jours.length} jour${r.jours.length > 1 ? 's' : ''}. Les boulangeries ont fermé à midi, faute de pain.`,
};
/** Les comptes et les conséquences. Renvoie le solde du mois. */
function solder(m, f, r, bilan) {
  const p = f.projet, org = m.orgs[f.org], mien = f.org === 'joueur', px = m.national.prix, lignes = [], reste = somme(couts(m, p, org)) - p.verse, gratuit = !p.prix;
  lignes.push([`Festival, dernières factures`, -arrondir(reste)]); if (p.prix) lignes.push(['Festival, billetterie', Math.round(r.total * p.prix)], ['Festival, droits et taxes', -Math.round(r.total * p.prix * ECONOMIE.taxes)]); else lignes.push(['Festival, chapeau', Math.round(r.total * K.chapeau * px * borne(r.note / 60, 0.4, 1.4))]);
  lignes.push(['Festival, buvette', Math.round(r.total * K.buvette * (p.partenaire === 'brasserie' ? 0.6 : 1) * px)], ['Festival, accueil du public', -Math.round(r.total * K.parTete * (p.scene === 'square' ? 0.25 : p.scene === 'rues' ? 0.5 : 1) * px)]);
  const mois = somme(lignes), solde = mois - p.verse + (p.sponsor ?? 0) + (p.aide ?? 0) - p.imprevu; org.tresorerie += mois; if (mien) bilan.lignes.push(...lignes);
  // Les artistes : une foule, un prix du jury, et parfois un nouveau voisin.
  const parJour = Math.round(r.total / p.jours); let laureat = null; org.spectateurs += r.total;
  for (const x of r.passages) { const a = x.id && trouver(m, x.id); if (!a) continue; if (mien) a.rencontre = true; apresSoiree(m, a, { org, lieu: p.scene, dates: 1, qualite: x.qualite, public: Math.max(1, parJour), cachetTotal: x.tete ? p.tetes.find((y) => y.id === a.id)?.cachet ?? 0 : x.jeune ? 0 : cachet(m, a, org) }); if (x.jeune && x.qualite > (laureat?.qualite ?? 42)) laureat = { a, qualite: x.qualite }; if (x.tete) { carriere(m, a, `Revient jouer au festival « ${f.nom} », devant ${parJour} personnes.`, 2); if (mien) { a.lienJoueur = borne(a.lienJoueur + 0.12); a.moral = borne(a.moral + 0.1); } } }
  const n = f.editions.length + 1;
  if (laureat) { const { a } = laureat; a.jury = m.t; a.notoNat = borne(a.notoNat + (K.laureat.base + f.renommee * K.laureat.renommee) * (0.6 + a.image * 0.8), 0, 100); a.notoLocale = borne(a.notoLocale + K.laureat.local, 0, 100); a.moral = borne(a.moral + 0.2); if (mien) souvenir(m, a, 'revele', f.nom); carriere(m, a, `Prix du jury au festival « ${f.nom} », devant ${parJour} personnes.`, 3); if (mien || a.rencontre) noter(m, 'artiste', `${a.nom} reçoit le prix du jury ${duFestival(f.nom)}. ${ac(a, 'Il', 'Elle')} a remercié l’ingénieur du son, puis la pluie, puis sa mère, dans cet ordre.`, 2, a.id); }
  let arrive = null; if (r.ailleurs && chance(m.des, K.installe + f.renommee * 0.004)) { arrive = creerArtiste(m, { jeune: true, niveauMin: 30, potentielMin: 52, origine: choix(m.des, ['Strasbourg', 'Colmar', 'Belfort', 'Besançon', 'Bâle', 'Nancy']) }); if (mien) arrive.rencontre = true; carriere(m, arrive, `Vient jouer cinq minutes au festival « ${f.nom} ». Rate le dernier train.`, 2); noter(m, 'artiste', `${arrive.nom} était ${ac(arrive, 'venu', 'venue')} de ${arrive.origine} pour cinq minutes au festival. ${ac(arrive, 'Il', 'Elle')} cherche maintenant un appartement à Mulhouse.`, 2, arrive.id); }
  // La renommée : ce que l’on a offert, à combien de gens, et dans quel format.
  const R = K.renommee, S = K.scenes[p.scene], cible = S.renom * borne((r.note - R.note[0]) / R.note[1], 0, 1.15) * Math.pow(Math.min(1, r.remplissage * 1.25), 0.6), avant = f.renommee; f.renommee = Math.round(borne(f.renommee + (cible - f.renommee) * (cible > f.renommee ? R.inertie : R.chute), 1, 100) * 10) / 10;
  // Refaire la même fête : on s’habitue au format, et encore plus vite aux mêmes noms.
  const D = f.derniere, meme = D && D.scene === p.scene && D.jeunes === p.jeunes, redite = D && p.tetes.some((x) => D.tetes.includes(x.nom)); f.usure = Math.round(borne(f.usure + (meme ? K.usure.formule : -K.usure.neuf) + (redite ? K.usure.affiche : 0)) * 100) / 100; f.derniere = { scene: p.scene, jeunes: p.jeunes, tetes: p.tetes.map((x) => x.nom), reglages: { ...p, tetes: [] } }; f.equipe = Math.round(borne(f.equipe - S.effort * Math.sqrt(p.jours) * (org.statut === 'association' ? K.equipe.asso : 1)) * 100) / 100;
  org.notoriete = borne(org.notoriete + Math.pow(r.total, 0.45) * 0.0032 * (1 - org.notoriete)); org.reputation = borne(org.reputation + (r.note - org.reputation) * Math.min(0.35, 0.1 + r.total / 9000), 0, 100);
  m.rayonnement += K.rayonnement * Math.pow(r.total / 1000, 0.65) * r.note / 60; if (mien) m.mairie.relation = borne(m.mairie.relation + (r.note - 45) / 700 + (gratuit ? 0.03 : 0.01) - (p.aide && solde < -8000 * px ? 0.05 : 0));
  const e = { t: m.t, an: annee(m.t), scene: p.scene, jours: p.jours, prix: p.prix, public: r.total, visiteurs: r.visiteurs, note: r.note, solde: Math.round(solde), pluie: r.jours.filter((j) => j.pluie).length, tetes: p.tetes.map((x) => x.nom), laureat: laureat?.a.id ?? null, laureatNom: laureat?.a.nom ?? null, renommee: f.renommee }; f.editions.push(e); f.projet = null;
  const genre = r.note < 45 || r.remplissage < 0.2 ? 'four' : r.total > 3000 && r.note > 58 ? 'grand' : 'bon'; if (mien || genre !== 'four') noter(m, mien ? 'jalon' : 'rival', RECITS[genre](f, r), mien || genre === 'grand' ? (genre === 'bon' && n > 1 ? 2 : 3) : 1, mien ? null : org.id);
  if (n === K.institution.editions && f.renommee >= K.institution.renommee) { f.institution = true; noter(m, 'ville', `${rang(n)} ${duFestival(f.nom)}. On ne dit plus « le festival d’humour ». On dit « le festival ».`, 3); }
  if (mien) bilan.festivals.push({ id: f.id, nom: f.nom, edition: n, ...e, lignes: [...lignes], verse: p.verse, sponsor: p.sponsor, aide: p.aide, jours: r.jours, places: places(p), capacite: places(p) * p.jours, refuses: r.refuses, local: r.local, effets: r.effets, renommee: [avant, f.renommee], equipe: f.equipe, arrive: arrive?.id ?? null, causes: causes(m, f, p, r) });
  return mois;
}
export const duFestival = (nom) => (/^Les /.test(nom) ? `des ${nom.slice(4)}` : /^Le /.test(nom) ? `du ${nom.slice(3)}` : /^La /.test(nom) ? `de la ${nom.slice(3)}` : `de « ${nom} »`);
// Pourquoi : d’un côté ce qui a rempli, de l’autre ce qui a plu. Les effets sont ceux du calcul.
function causes(m, f, p, r) {
  const E = r.effets, l = [], parJour = r.total / p.jours, pluie = r.jours.filter((j) => j.pluie), seche = ciel(p, false), perdu = Math.round(pluie.reduce((s, j) => s + j.n * (seche / ciel(p, true) - 1), 0) / p.jours), g = gene(m, moisCivil(m.t)), v = [...p.tetes].sort((x, y) => y.vedette - x.vedette)[0];
  const venue = [{ texte: 'Les gens d’ici sont descendus voir.', effet: Math.round(r.local / p.jours) }, { texte: r.visiteurs > r.local * 0.4 ? 'On est venu d’ailleurs exprès.' : 'Quelques curieux sont venus d’ailleurs.', effet: Math.round(r.visiteurs / p.jours) }, pluie.length && { texte: `${pluie.length > 1 ? `${pluie.length} jours de pluie` : 'Un jour de pluie'}${p.abri ? ', heureusement sous chapiteau' : ''}.`, effet: -perdu }, g > 0.3 && { texte: `D’autres festivals le même mois, surtout ${voisins(m).filter((x) => x.mois === moisCivil(m.t)).sort((x, y) => y.force - x.force)[0]?.ville ?? 'à côté'}.`, effet: -Math.round(r.visiteurs / p.jours * g * K.visiteurs.concurrence) }, r.refuses > p.jours && { texte: 'La place était trop petite, on a refusé du monde.', effet: -Math.round(r.refuses / p.jours) }];
  const rire = [{ texte: v ? `L’affiche, avec ${v.nom}.` : E.affiche >= 0 ? 'La troupe d’ici a tenu la scène.' : 'L’affiche était trop fragile pour une foule.', effet: E.affiche }, { texte: E.monde >= 0 ? 'Il y avait du monde, et le monde appelle le monde.' : 'On voyait surtout le gazon.', effet: E.monde }, { texte: 'On a ri sous l’eau, mais moins longtemps.', effet: E.pluie }, { texte: 'L’équipe était à bout, cela s’est vu aux files d’attente.', effet: E.equipe }, { texte: 'La même formule que les autres années.', effet: E.usure }, { texte: 'Avec un nom pareil, on en attendait davantage.', effet: E.attente }, { texte: p.prix ? 'Pour ce prix, on attendait mieux.' : 'C’était gratuit, on pardonne beaucoup.', effet: E.prix }];
  const trier = (x) => x.filter((c) => c && c.effet && Number.isFinite(c.effet)).sort((a, b) => Math.abs(b.effet) - Math.abs(a.effet)).slice(0, 4); l.push(parJour); return { venue: trier(venue), rire: trier(rire) };
}

// ---------- Le mois ----------
/** Fait avancer les préparatifs, joue les festivals du mois. Renvoie { idOrg: solde }. */
export function vivreFestivals(m, bilan) {
  const soldes = {}, ajouter = (id, n) => { soldes[id] = (soldes[id] ?? 0) + n; }; bilan.festivals = [];
  for (const f of m.festivals) {
    if (f.fini) continue; const org = m.orgs[f.org], mien = f.org === 'joueur', p = f.projet; f.equipe = Math.round(borne(f.equipe + K.equipe.repos) * 1000) / 1000;
    if (!org || org.ferme) { f.fini = m.t; f.projet = null; continue; }
    if (!p) { const d = f.editions.at(-1); if (d && m.t - d.t > 15 && (m.t - d.t) % 12 === 4) { f.renommee = Math.round(f.renommee * K.renommee.absence * 10) / 10; if (mien && f.institution) noter(m, 'ville', `Pas de festival cette année. On demande « ${f.nom} » à l’office du tourisme. L’office du tourisme regarde ailleurs.`, 2); } continue; }
    const r = m.tour.festivals?.find((x) => x.festival === f.id); if (p.t === m.t && r) { ajouter(f.org, solder(m, f, r, bilan)); continue; }
    if (p.t === m.t) { f.projet = null; if (mien) noter(m, 'jalon', `Salles et places fermées par décision nationale : ${f.nom} n’aura pas lieu cette année. Les acomptes, si.`, 3); continue; }
    const reste = p.t - m.t, attendus = previsionFestival(m, p, org, f).public; // les réponses arrivent avant l’échéance, dans cet ordre
    if (p.sponsor === null && K.partenaires[p.partenaire] && reste <= Math.max(1, Math.round((p.t - p.annonce) / 2))) {
      const P = K.partenaires[p.partenaire], ok = f.renommee >= (P.seuil ?? 0) * 0.7 && chance(m.des, P.chance); p.sponsor = ok ? sponsorAttendu(m, f, p, attendus) : 0; org.tresorerie += p.sponsor; ajouter(f.org, p.sponsor); if (ok && P.reputation) org.reputation = borne(org.reputation + P.reputation, 0, 100);
      if (mien) { if (p.sponsor) bilan.lignes.push([`Festival, ${P.nom.replace(/^L/, 'l').replace(/^U/, 'u')}`, p.sponsor]); noter(m, 'jalon', ok ? `${P.nom.split(',')[0]} : ${p.sponsor.toLocaleString('fr-FR')} € pour ${f.nom}. ${p.partenaire === 'brasserie' ? 'Le logo est plus grand que la scène.' : p.partenaire === 'banque' ? 'M. Zuber a demandé des places. Assises.' : 'Le boucher a payé en billets, et en saucisses.'}` : `${P.nom.split(',')[0]} : c’est non pour cette année. « On vous suit avec intérêt. » De loin.`, 2); }
    }
    if (p.mairie && p.aide === null && reste <= 1) {
      const ok = chance(m.des, chanceMairie(m, f)); p.aide = ok ? aideAttendue(m, f, p, org) : 0; org.tresorerie += p.aide; ajouter(f.org, p.aide);
      if (mien) { if (p.aide) bilan.lignes.push(['Festival, aide de la mairie', p.aide]); noter(m, 'mairie', p.aide ? `La mairie vote ${p.aide.toLocaleString('fr-FR')} € pour ${f.nom}. L’opposition demande si l’humour est bien de sa compétence.` : `Pas un euro de la mairie pour ${f.nom}. Mais un très bel arrêté sur le stationnement.`, 2); }
    }
    if (mien && reste === 2 && p.defection && !p.remplace) prevoirSuite(m, 'defection', 1); if (mien && reste === 1 && !p.abri && K.scenes[p.scene].air > 0.5 && chance(m.des, 0.35 + K.pluie[moisCivil(p.t)] * 0.6)) prevoirSuite(m, 'orage', 1);
  }
  festivalsRivaux(m); m.festivals = m.festivals.filter((f) => f.org === 'joueur' || !f.fini || m.t - f.fini < K.archives); return soldes;
}

// ---------- Les autres aussi ----------
// Une association ou un club qui dure finit par vouloir sa fête. Petite, gratuite, et parfois le même jour que la tienne.
function festivalsRivaux(m) {
  const R = K.rival, px = m.national.prix, tien = festivalDe(m, 'joueur');
  for (const org of actifs(m)) {
    if (org.type === 'bar') continue; let f = festivalDe(m, org.id);
    if (!f) { if (m.t - org.creation < R.age || org.tresorerie < R.caisse * px * (org.type === 'club' ? 4 : 1) || m.festivals.filter((x) => !x.fini).length >= R.max || !chance(m.des, R.chance * (org.type === 'asso' ? 1.4 : 0.4 + org.caractere.agressivite))) continue; const pris = new Set(m.festivals.map((x) => x.nom)), noms = FESTIVALS.filter((x) => !pris.has(x)); if (!noms.length) continue; f = creerFestival(m, org, choix(m.des, noms)); }
    if (f.projet) continue; const mauvais = f.editions.slice(-2); if (mauvais.length === 2 && mauvais.every((e) => e.note < 42 || e.solde < -org.tresorerie * 0.4)) { f.fini = m.t; noter(m, 'rival', `${f.nom}, c’est fini. ${org.patron} garde les gobelets.`, 2, org.id); continue; }
    if (f.editions.length && m.t - f.editions.at(-1).t < 7) continue; const vise = f.mois ??= tien?.projet && org.caractere.agressivite > 0.7 ? moisCivil(tien.projet.t) : 4 + Math.floor(tire(m.des) * 5), dans = (vise - moisCivil(m.t) + 12) % 12; if (dans < 3 || dans > 6) continue;
    const scene = f.renommee > 16 && org.tresorerie > 9000 * px ? 'rues' : 'square', p = { t: m.t + dans, scene, jours: scene === 'rues' ? 2 : 1, prix: 0, tetes: [], jeunes: 4, partenaire: 'commercants', abri: false, com: 'normal', mairie: true }; if (somme(couts(m, p, org)) > org.tresorerie * 0.7) continue;
    annoncer(m, f, org, p); if (!f.editions.length) noter(m, 'rival', `${org.nom} annonce un festival : ${f.nom}, en ${dateTexte(p.t)}, ${ouT(p)}.${tien ? ` ${org.patron} jure ne pas avoir vu le tien.` : ''}`, 2, org.id);
  }
}

// ---------- Commandes ----------
const reglages = (m, x) => { // vérifie et complète ce que le joueur demande
  const S = K.scenes[x.scene], dans = x.t - m.t; if (!S) return non('Cet endroit n’existe pas.'); if (!Number.isInteger(x.t) || dans > K.avenir) return non('On ne prépare pas un festival si longtemps à l’avance.'); if (dans < S.delai) return non(`Pour ce format, il faut au moins ${S.delai} mois de préparation.`);
  if (!K.jours.includes(x.jours)) return non('Un festival dure d’un à quatre jours.'); if (!(x.prix >= 0 && x.prix <= 200)) return non('Ce prix n’a pas de sens.'); if (!K.jeunes.includes(x.jeunes)) return non('Ce nombre de jeunes n’est pas prévu.'); if (!K.com[x.com]) return non('Cette campagne n’existe pas.'); if (x.partenaire && x.partenaire !== 'aucun' && !K.partenaires[x.partenaire]) return non('Ce partenaire n’existe pas.');
  const ids = x.tetes ?? []; if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.length > S.tetes) return non(`${S.tetes > 1 ? `${S.tetes} têtes d’affiche` : 'Une tête d’affiche'} au plus pour cet endroit.`);
  const offre = tetesPossibles(m, x.t), tetes = ids.map((id) => offre.find((o) => o.id === id)); if (tetes.some((o) => !o)) return non('Cette tête d’affiche n’est pas libre à ces dates.');
  return { ok: true, p: { t: x.t, scene: x.scene, jours: x.jours, prix: x.prix, tetes, jeunes: x.jeunes, partenaire: x.partenaire ?? 'aucun', abri: !!x.abri, com: x.com, mairie: !!x.mairie } };
};
export { reglages as verifierFestival, abriCout, somme as sommeFestival };
export const commandesFestival = {
  annoncerFestival(m, x) {
    if (commence(m)) return commence(m); const o = m.orgs.joueur, f0 = festivalDe(m, 'joueur'), nom = String(x.nom ?? f0?.nom ?? '').trim().slice(0, 34); if (f0?.projet) return non('Une édition est déjà en préparation.'); if (!nom) return non('Il faut un nom.'); if (f0?.editions.length && x.t - f0.editions.at(-1).t < 8) return non('Un festival, c’est une fois par an. L’équipe dort encore.');
    const r = reglages(m, x); if (!r.ok) return r; const total = somme(couts(m, r.p, o)), acompte = arrondir(total * K.acompte); if (o.tresorerie < acompte) return non(`Il faut verser ${acompte} € d’acomptes tout de suite.`);
    const f = f0 ?? creerFestival(m, o, nom); f.nom = nom; const verse = annoncer(m, f, o, r.p); m.tour.extras.push([`Festival, acomptes`, -verse]); noter(m, 'jalon', `${rang(f.editions.length + 1)} ${duFestival(nom)} : rendez-vous en ${dateTexte(r.p.t)}, ${ouT(r.p)}.`, f.editions.length ? 2 : 3); return { ok: true, festival: f.id, verse };
  },
  annulerFestival(m) {
    if (commence(m)) return commence(m); const f = festivalDe(m, 'joueur'), o = m.orgs.joueur; if (!f?.projet) return non('Rien n’est annoncé.'); const p = f.projet, reste = p.t - m.t, du = reste <= 1 ? arrondir(somme(couts(m, p, o)) * 0.3) : 0, rendre = (p.sponsor ?? 0) + (p.aide ?? 0); if (o.tresorerie < du + rendre) return non('Tu n’as pas de quoi rembourser tout le monde.');
    if (du + rendre) { o.tresorerie -= du + rendre; m.tour.extras.push(['Festival annulé, remboursements', -(du + rendre)]); } f.projet = null; f.renommee = Math.round(f.renommee * (f.editions.length ? 0.7 : 0.5) * 10) / 10; o.reputation = borne(o.reputation - 4, 0, 100); m.mairie.relation = borne(m.mairie.relation - (p.mairie ? 0.08 : 0.03));
    noter(m, 'jalon', `${f.nom} n’aura pas lieu. Les affiches, elles, resteront jusqu’en ${MOIS[(moisCivil(p.t) + 3) % 12]}.`, 3); return { ok: true, cout: du + rendre };
  },
};

