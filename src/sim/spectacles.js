// Produire un spectacle : une heure à soi, écrite, rodée devant de vrais gens, puis jouée de ville en ville.
// Phases : ecriture → rodage → tournee → fini. Le rodage se joue dans les salles de Mulhouse, sur le même marché que toutes les soirées ;
// la tournée se joue dans les autres villes. Un spectacle mûrit, fait parler, s’use et finit. Rien ne garantit qu’il rapporte.
import { SPECTACLE as K, ARTISTES, MARCHE, ECONOMIE, LIEUX, JOURS, PRIX, DATES_CLUB } from './params.js';
import { aPart, tire, entre, normale, chance, choix, borne, moyenne } from './alea.js';
import { age, niveau, vedette, trouver, enVille, joignable, cachet, ac, potentielEstime, progresser } from './artistes.js';
import { reserver, liberer, creerProgramme, actifs } from './acteurs.js';
import { coutLocation, estBail, eur } from './economie.js';
import { soirsLibres } from './lieux.js';
import { noter, carriere, moisCivil } from './chronique.js';
import { souvenir, rancune, attachement } from './memoire.js';
import { F, H, NOMS, TITRES, METTEURS, BOURGADES, CRITIQUES, AVIS } from './noms.js';

const non = (motif) => ({ ok: false, motif }), arrondir = (n) => Math.round(n / 10) * 10, commence = (m) => (m.tour.resultats ? non('La soirée a déjà commencé.') : null);
export const enProduction = (m, org = null) => m.spectacles.filter((s) => s.phase !== 'fini' && (!org || s.org === org));
export const spectacle = (m, id) => m.spectacles.find((s) => s.id === id) ?? null;
export const spectacleDe = (m, a) => (a.spectacle ? spectacle(m, a.spectacle) : null);
const etape = (m, S, texte) => { S.etapes.push({ t: m.t, texte }); if (S.etapes.length > 24) S.etapes.splice(1, 1); };

// ---------- Préparer ----------
// Deux metteurs en scène sont libres ; ils changent tous les six mois. Une fonction pure : regarder ne change rien.
export function metteursLibres(m) {
  const d = aPart(m, 'metteurs', Math.floor(m.t / 6)), profils = Object.keys(METTEURS), i = Math.floor(tire(d) * profils.length), j = (i + 1 + Math.floor(tire(d) * (profils.length - 1))) % profils.length;
  return [i, j].map((k) => { const femme = tire(d) < 0.5, profil = profils[k]; return { nom: `${choix(d, femme ? F : H)} ${choix(d, NOMS)}`, femme, profil, cout: arrondir(K.metteurs[profil].cout * m.national.prix), ...METTEURS[profil] }; });
}
// L’entente ne se lit nulle part : elle se devine au caractère. De -1 à 1.
const entente = (a, profil) => borne({ horloger: a.perso.travail * 2 - a.perso.audace * 0.9 - 0.4, accoucheur: a.perso.sociabilite * 1.4 + a.attr.ecriture / 100 - 0.9, bulldozer: a.perso.audace * 1.5 + a.perso.travail * 0.8 - a.perso.ambition * 1.1 - 0.5, copain: 0.6 }[profil], -1, 1);
export const avance = (m, a) => arrondir((K.avance.base + Math.max(0, niveau(a) - K.avance.seuil) * K.avance.niveau + a.notoNat * 14) * m.national.prix);
export const garantie = (m, a) => Math.round((K.garantie.base + Math.max(0, niveau(a) - 45) * K.garantie.niveau + a.notoNat * K.garantie.notoriete) * m.national.prix * (1 - a.lienJoueur * K.garantie.lien) / 5) * 5;
function sommet(a, r, accord) {
  const P = K.plafond, joues = a.passages + a.tournees * 0.5;
  const n = niveau(a), apport = (a.attr.ecriture - 50) * P.ecriture + (a.signature ? a.signature.force * P.signature : 0) + Math.min(3, a.signatures?.length ?? 0) * P.textes - Math.max(0, 1 - joues / P.matiere) * P.vert
    + P.mois[r.ecriture - 1] + K.creation[r.creation].plafond + (r.metteur ? K.metteurs[r.metteur.profil].apport * (0.55 + 0.6 * accord) : 0);
  return n - P.marge[0] + (apport > 0 ? apport * (1 - n / P.marge[1]) : apport);
}
// Ce que l’on peut honnêtement annoncer : une fourchette, d’autant plus large que l’on connaît mal l’artiste.
export function devis(m, a, r) {
  const px = m.national.prix, [b, h] = potentielEstime(a), flou = Math.max(4, 9 - a.vu * 0.4), talent = Math.max(0, (b + h) / 2 - niveau(a)) * K.plafond.talent;
  const lignes = [['Avances pendant l’écriture', avance(m, a) * r.ecriture], ...(r.metteur ? [['Mise en scène', r.metteur.cout]] : []), ['Création', arrondir(K.creation[r.creation].cout * px)]];
  return { lignes, total: lignes.reduce((s, x) => s + x[1], 0), qualite: [Math.round(borne(sommet(a, r, -0.8) + talent - flou, 5, 97)), Math.round(borne(sommet(a, r, 0.8) + talent + flou, 6, 99))], partVoulue: partVoulue(m, a), garantie: garantie(m, a) };
}
const partVoulue = (m, a) => borne(K.exigence.part + vedette(a) * K.exigence.vedette - a.lienJoueur * K.exigence.lien, 0.25, 0.7);
export function acceptera(m, a, org, { part }) {
  if (a.statut === 'retraite' || !enVille(a)) return non('n’est pas en ville'); if (!joignable(a, org)) return non(`est sous contrat avec ${m.orgs[a.contrat.org]?.nom ?? 'quelqu’un d’autre'}`); if (a.spectacle) return non('a déjà un spectacle en route');
  if (!a.passages) return non('n’a encore jamais tenu cinq minutes sur scène. Une heure, ce serait cruel');
  if (org.id !== 'joueur') return { ok: true };
  if (rancune(m, a)) return non('n’a pas oublié ta dernière promesse'); if ((org.interdit ?? -1) > m.t && a.lienJoueur < 0.6) return non('attend que ta faillite soit un peu plus loin derrière toi');
  if (part < partVoulue(m, a) - 0.03) return non(`veut au moins ${Math.ceil(partVoulue(m, a) * 20) * 5} % de la recette`);
  const envie = a.lienJoueur * 0.55 + a.perso.ambition * 0.3 + a.perso.audace * 0.2 + org.reputation / 320 + attachement(m, a) * 0.3 + (part - partVoulue(m, a)) * 0.9 - vedette(a) * 0.2;
  return envie >= K.exigence.envie ? { ok: true } : non(a.lienJoueur < 0.3 ? 'ne te connaît pas encore assez pour te confier une heure de sa vie' : 'préfère rester sur les plateaux pour l’instant. Une meilleure part aiderait à y réfléchir');
}
export function titresPossibles(m, a) { const pris = new Set(m.spectacles.map((s) => s.titre)), d = aPart(m, 'titre', a.id, Math.floor(m.t / 4)), l = TITRES.filter((t) => !pris.has(t)), libres = l.length ? l : TITRES; return [...(a.signature && !pris.has(a.signature.titre) ? [a.signature.titre] : []), choix(d, libres), choix(d, libres)].filter((t, i, x) => x.indexOf(t) === i); }

function monter(m, org, a, r) {
  const S = {
    id: `s${m.prochainId++}`, titre: r.titre, artiste: a.id, org: org.id, t: m.t, phase: 'ecriture', reglages: { ecriture: r.ecriture, creation: r.creation, part: r.part, metteur: r.metteur ? { nom: r.metteur.nom, femme: r.metteur.femme, profil: r.metteur.profil } : null },
    entente: r.metteur ? Math.round(entente(a, r.metteur.profil) * 100) / 100 : null, sommet: null, qualite: null, premier: null, dates: 0, rodees: 0, public: 0, renommee: K.renommee.depart, critiques: [], villes: {}, vuIci: 0, tournee: null, prochaine: null, fatigue: 0, attente: 0,
    solde: 0, recettes: 0, gagne: 0, comptes: [], etapes: [], capte: null, fin: null, motif: null,
  };
  m.spectacles.push(S); a.spectacle = S.id; etape(m, S, `Écriture${S.reglages.metteur ? `, avec ${S.reglages.metteur.nom} à la mise en scène` : ', sans metteur en scène'}.`); return S;
}

// ---------- Jouer à Mulhouse ----------
// Ce que le marché et la scène voient d’un spectacle : son niveau du moment, à la place de celui de l’artiste.
const fraicheurIci = (S) => Math.round(92 - 62 * S.vuIci);
function habiller(m, prog, S, a) { Object.assign(prog, { solo: { niveau: S.qualite, fraicheur: fraicheurIci(S), repere: Math.round(niveau(a) * 10) / 10, mur: S.qualite / S.sommet }, garantie: garantie(m, a), part: S.reglages.part }); return prog; }
const affiche = (m, id) => m.orgs.joueur.programmes.find((p) => p.spectacle === id) ?? null;
export { affiche as datesLocales };
/** Un programme d’essai, pour prévoir avant de réserver. */
export const programmeSpectacle = (m, S, { lieu, dates, prix, jour }) => { const a = trouver(m, S.artiste); return habiller(m, creerProgramme({ lieu, dates, prix, jour, format: 'spectacle', spectacle: S.id, plateau: [a.id], reserve: { [a.id]: dates } }), S, a); };
function murir(S, a, dates, parSoir, efficacite = 1) {
  const R = K.rodage, M = S.reglages.metteur ? K.metteurs[S.reglages.metteur.profil].rode : 1, g = 1 - Math.exp(-dates * R.gain * (R.seul + (1 - R.seul) * Math.min(1, parSoir / R.public)) * (0.7 + 0.6 * a.perso.travail) * M * efficacite);
  S.qualite = Math.round((S.qualite + (S.sommet - S.qualite) * g) * 100) / 100; S.dates += dates;
}
/** Appelé pour chaque soirée jouée à Mulhouse. lignes : les comptes de la soirée. */
export function representationLocale(m, S, r, lignes) {
  const a = trouver(m, S.artiste), dates = r.prog.dates, avant = S.dates, artiste = -lignes.filter(([n]) => n === 'Cachets' || n.startsWith('Artistes')).reduce((s, x) => s + x[1], 0);
  murir(S, a, dates, r.parDate); S.rodees += S.phase === 'rodage' ? dates : 0; S.public += r.total; S.attente = 0; S.vuIci = borne(S.vuIci + r.total / K.vuIci); S.gagne += artiste; S.solde += lignes.reduce((s, x) => s + x[1], 0); S.recettes += Math.max(0, lignes.find(([n]) => n === 'Billetterie' || n === 'Chapeau')?.[1] ?? 0);
  if (!avant) { S.premier = { t: m.t, lieu: r.prog.lieu, public: r.parDate, note: r.satisfaction }; etape(m, S, `Première, devant ${r.parDate} personne${r.parDate > 1 ? 's' : ''}. ${r.satisfaction < 45 ? 'C’est très long.' : r.satisfaction < 62 ? 'Il y a des longueurs, et une fin.' : 'On sent déjà quelque chose.'}`); carriere(m, a, `Première de « ${S.titre} », une heure à ${ac(a, 'lui', 'elle')} tout${ac(a, '', 'e')} ${ac(a, 'seul', 'seule')}.`, 3); noter(m, S.org === 'joueur' ? 'jalon' : 'rival', `Première de « ${S.titre} », de ${a.nom}. ${r.satisfaction < 45 ? 'Une heure. Il en restera vingt minutes, les bonnes.' : r.satisfaction < 62 ? 'Il manque une fin, et deux débuts sont en trop.' : 'La salle est restée debout un peu trop longtemps pour que ce soit de la politesse.'}`, 2, a.id); }
  return artiste;
}

// ---------- Tourner ----------
const petites = BOURGADES.map((nom, i) => ({ nom, indice: K.demande.bourgades[0] + (i * 7 % 11) / 10 * (K.demande.bourgades[1] - K.demande.bourgades[0]) }));
const visites = (m, S, nom) => { const v = S.villes[nom]; return v ? v.n * Math.pow(0.5, (m.t - v.t) / K.demande.oubli) : 0; };
// Tout ce qui fait venir ou fuir, facteur par facteur. L’explication du mois sort de la même table que le résultat.
function facteurs(m, S, a, { jauge, prix }) {
  const D = K.demande, J = K.jauges[jauge], nat = m.national, juste = (K.prixJuste.base + K.prixJuste.notoriete * a.notoNat + K.prixJuste.places * J.places) * nat.prix * (0.85 + 0.35 * S.renommee), autres = enProduction(m).filter((x) => x !== S && x.phase === 'tournee').length;
  return {
    nom: Math.exp(a.notoNat / D.echelle), parole: 0.4 + S.renommee / K.renommee.depart * 0.6, mode: Math.pow(nat.popularite / D.popularite, D.puissanceMode) * nat.conjoncture, saison: MARCHE.saison[moisCivil(m.t)],
    prix: Math.exp(-D.prix * Math.max(0, prix / juste - 1)) * (1 + 0.15 * Math.max(0, 1 - prix / juste)), concurrence: 1 / (1 + D.concurrence * autres), capte: S.capte ? D.capte : 1, juste,
  };
}
const produit = (f) => f.nom * f.parole * f.mode * f.saison * f.prix * f.concurrence * f.capte;
// Une date à la fois, là où l’on sera le mieux reçu : les grandes villes d’abord, puis Vierzon.
function itineraire(m, S, a, plan) {
  const D = K.demande, f = facteurs(m, S, a, plan), commun = D.base * produit(f), l = [...m.villes, ...petites].map((v) => ({ nom: v.nom, accueil: Math.pow(v.indice / D.ville, D.puissanceVille), vues: visites(m, S, v.nom) })), dates = [];
  for (let i = 0; i < plan.dates; i++) { let b = null, mieux = 0; for (const v of l) { const x = v.accueil * Math.pow(D.revisite, v.vues); if (x > mieux) { mieux = x; b = v; } } dates.push({ ville: b.nom, attendu: commun * mieux, vierge: commun * b.accueil }); b.vues++; }
  return { f, dates };
}
function compterDate(m, S, a, plan, entrants) {
  const J = K.jauges[plan.jauge], net = entrants * plan.prix * (1 - ECONOMIE.taxes) * (1 - J.garde), du = Math.max(garantie(m, a), net * S.reglages.part);
  const frais = J.frais * m.national.prix, part = (J.tienne ?? 1) * (S.copro ?? 1); // en coproduction, l’artiste est payé par l’autre maison
  return { net: net * part, du: du * part, frais: frais * part, touche: du };
}
const datesPossibles = (a) => ARTISTES.datesMax[a.statut === 'star' ? 'pro' : a.statut] ?? 0;
export const rythmes = (a) => K.rythmes.filter((d, i) => !i || d <= datesPossibles(a) + 2);
/** Ce que donnerait un mois de tournée : même calcul que le vrai mois, sans le hasard, avec une marge. */
export function previsionTournee(m, S, plan) {
  const a = trouver(m, S.artiste), places = K.jauges[plan.jauge].places, { dates } = itineraire(m, S, a, plan), solde = (k) => dates.reduce((s, d) => { const c = compterDate(m, S, a, plan, Math.min(places, d.attendu * k)); return s + c.net - c.du - c.frais; }, 0);
  const parDate = moyenne(dates.map((d) => Math.min(places, d.attendu))); let seuil = null; for (let n = Math.ceil(places / 40); n <= places; n += Math.ceil(places / 40)) { const c = compterDate(m, S, a, plan, n); if (c.net - c.du - c.frais >= 0) { seuil = n; break; } }
  return { places, parDate: Math.round(parDate), bas: Math.round(moyenne(dates.map((d) => Math.min(places, d.attendu * 0.72)))), haut: Math.round(moyenne(dates.map((d) => Math.min(places, d.attendu * 1.3)))), solde: arrondir(solde(1)), soldeBas: arrondir(solde(0.72)), soldeHaut: arrondir(solde(1.3)), seuil, villes: [...new Set(dates.map((d) => d.ville))] };
}
/** La salle et le prix les plus sages aujourd’hui. Les concurrents et les joueurs automatiques s’en servent ; l’aperçu montre la même chose. */
export function meilleurPlan(m, S, dates) {
  let b = null; for (const jauge in K.jauges) for (const k of [0.8, 1, 1.2]) { const plan = { jauge, dates, prix: Math.round(K.jauges[jauge].prix * k * m.national.prix) }, p = previsionTournee(m, S, plan); if (!b || p.solde > b.p.solde) b = { plan, p }; } return b;
}

function recevoirCritiques(m, S, a, combien) {
  const l = CRITIQUES.filter((c) => !S.critiques.some((x) => x.media === c.media)), notes = []; if (!l.length) return;
  for (let i = 0; i < combien && l.length; i++) {
    const c = l.splice(Math.floor(tire(m.des) * l.length), 1)[0], q = S.qualite + K.creation[S.reglages.creation].renom * 40 + (c.penche === a.style ? 5 : 0) - c.dur + normale(m.des, 0, 6), etoiles = Math.round(borne((q - 34) / 9.5, 1, 5)); notes.push(etoiles);
    S.critiques.push({ t: m.t, media: c.media, etoiles, texte: choix(m.des, AVIS[etoiles]) });
  }
  const note = moyenne(notes); S.renommee = borne(S.renommee + (note - 2.9) / 2.1 * 0.3 * K.renommee.critique + K.creation[S.reglages.creation].renom);
  const plus = S.critiques.at(-1), mien = S.org === 'joueur'; etape(m, S, `Critiques : ${notes.map((n) => `${n} sur 5`).join(', ')}.`); if (mien || a.rencontre) noter(m, 'presse', `${plus.media} sur « ${S.titre} », de ${a.nom} : « ${plus.texte} »`, note >= 4 || note < 2 ? 2 : 1, a.id);
  if (note >= K.revelation.note && a.notoNat < K.revelation.sous && !S.revelation) {
    S.revelation = m.t; a.notoNat = borne(a.notoNat + entre(m.des, ...K.revelation.gain), 0, 100); m.rayonnement += 1.5; a.moral = borne(a.moral + 0.15); if (mien) { souvenir(m, a, 'revele', S.titre); m.orgs.joueur.notoriete = borne(m.orgs.joueur.notoriete + 0.05); }
    carriere(m, a, `Révélation pour la presse nationale, avec « ${S.titre} ».`, 3); noter(m, 'artiste', `La presse parle de révélation : ${a.nom}, avec « ${S.titre} ». Le spectacle est né ${mien ? 'chez toi' : `chez ${m.orgs[S.org]?.nom}`}, à Mulhouse.`, 3, a.id);
  }
}

const causesTournee = (S, a, f, parDate, dates, refuses, plan) => {
  const e = (k) => Math.round(parDate * (1 - 1 / k)), vues = moyenne(dates.map((d) => d.attendu / d.vierge)), J = K.jauges[plan.jauge];
  return [
    { texte: a.notoNat > 12 ? `${a.nom} : le nom remplit déjà des rangs.` : `Hors de Mulhouse, personne ne connaît encore ${a.nom}.`, effet: a.notoNat > 12 ? e(f.nom / Math.exp(12 / K.demande.echelle)) : -Math.max(1, Math.round(parDate * 0.5)) },
    { texte: f.parole > 1 ? 'On en dit du bien : les gens reviennent avec leurs amis.' : 'On n’en dit pas grand bien. Cela aussi voyage.', effet: e(f.parole) }, { texte: f.mode > 1 ? 'Le stand-up est à la mode, tout le pays en veut.' : 'Le pays ne va pas encore voir du stand-up.', effet: e(f.mode) },
    Math.abs(f.saison - 1) > 0.05 && { texte: f.saison < 1 ? 'Ce n’est pas la saison des salles.' : 'C’est la saison des salles pleines.', effet: e(f.saison) }, { texte: `${plan.prix} € la place, c’est cher pour ce nom.`, effet: Math.min(0, e(f.prix)) }, { texte: 'Trop de tournées sur les routes en même temps.', effet: e(f.concurrence) },
    { texte: 'Ces villes l’ont déjà vu.', effet: e(vues) }, S.capte && { texte: 'Tout le monde l’a vu en vidéo.', effet: e(f.capte) }, refuses > dates.length && { texte: `Salles trop petites : ${refuses} personnes refusées en un mois.`, effet: -Math.min(J.places, Math.round(refuses / dates.length)), dehors: true },
  ].filter((c) => c && c.effet && Number.isFinite(c.effet)).sort((x, y) => Math.abs(y.effet) - Math.abs(x.effet)).slice(0, 4).map(({ texte, effet }) => ({ texte, effet }));
};

function moisDeTournee(m, S, a) {
  if (S.prochaine && S.prochaine.t <= m.t) { const { t, ...plan } = S.prochaine; S.tournee = { ...plan, depuis: S.tournee.depuis }; S.prochaine = null; }
  const T = S.tournee, plan = { ...T, dates: Math.min(T.dates, datesPossibles(a) + 2) }, places = K.jauges[T.jauge].places, org = m.orgs[S.org], mois = m.t - T.depuis, mien = S.org === 'joueur';
  if (!mois) { recevoirCritiques(m, S, a, 2); etape(m, S, `En tournée : ${K.jauges[T.jauge].nom.toLowerCase()}, ${plan.dates} dates par mois.`); } else if (mois === 4 || (mois === 10 && S.renommee > 0.5)) recevoirCritiques(m, S, a, 1);
  const { f, dates } = itineraire(m, S, a, plan); let total = 0, refuses = 0, net = 0, du = 0, frais = 0, touche = 0, pire = null, mieux = null;
  for (const d of dates) { const veulent = d.attendu * Math.exp(normale(m.des, 0, 0.2)), n = Math.round(Math.min(places, veulent)), c = compterDate(m, S, a, plan, n); total += n; refuses += Math.max(0, Math.round(veulent) - places); net += c.net; du += c.du; frais += c.frais; touche += c.touche; S.villes[d.ville] = { n: visites(m, S, d.ville) + 1, t: m.t }; if (!pire || n < pire.n) pire = { ville: d.ville, n }; if (!mieux || n > mieux.n) mieux = { ville: d.ville, n }; }
  refuses = Math.min(refuses, places * dates.length); const lignes = [['Recettes de tournée', Math.round(net)], ['Cachets de tournée', -Math.round(du)], ['Route, régie et salles', -Math.round(frais)]], solde = lignes.reduce((s, x) => s + x[1], 0), parDate = Math.round(total / dates.length), avant = { qualite: S.qualite, noto: a.notoNat, renommee: S.renommee };
  murir(S, a, dates.length, parDate, 0.5); S.public += total; S.solde += solde; S.recettes += Math.round(net); S.gagne += Math.round(touche); a.revenus += Math.round(touche); a.moisScene += dates.length; a.tournees += dates.length; a.sansScene = 0;
  // La parole circule : elle suit la qualité, et le même spectacle fait moins parler la deuxième année.
  const R = K.renommee, dit = borne((S.qualite - R.seuil) / R.pente) * Math.max(0.3, 1 - R.usure * Math.max(0, mois - R.vieillit)); S.renommee = borne(S.renommee + (dit - S.renommee) * R.inertie); S.pic = Math.max(S.pic ?? 0, S.renommee);
  a.notoNat = borne(a.notoNat + K.notoriete.gain * Math.pow(total, K.notoriete.puissance) * (S.renommee * 1.7 - 0.3) * (0.6 + 0.8 * a.image) * (1 - a.notoNat / K.notoriete.plafond), 0, 100);
  // Le succès se renégocie. Celui que la France connaît sait ce qu’il rapporte : le bon contrat se signe avant.
  const voulue = Math.round(partVoulue(m, a) * 20) / 20; if (mois && mois % K.avenant === 0 && voulue > S.reglages.part + 0.02) { if (mien) noter(m, 'artiste', `${a.nom} a relu son contrat, avec quelqu’un qui sait lire. ${ac(a, 'Il', 'Elle')} touche désormais ${Math.round(voulue * 100)} % de la recette.`, 2, a.id); S.reglages.part = voulue; } if (mien) org.notoriete = borne(org.notoriete + Math.sqrt(total) * 0.00025 * S.renommee);
  const Z = K.fatigue, trop = dates.length - (Z.confort + a.perso.travail * Z.travail); S.fatigue = borne(S.fatigue + (trop > 0 ? trop * Z.monte : -Z.repos)); a.moral = borne(a.moral + (S.renommee - 0.45) * 0.05 - Math.max(0, S.fatigue - 0.4) * 0.09); progresser(m, a, dates.length, S.qualite);
  if (m.rayonnement < 20 && S.renommee > 0.6) m.rayonnement += Math.min(0.4, total / 12000);
  S.comptes.push({ t: m.t, solde: Math.round(solde), public: total, dates: dates.length }); if (S.comptes.length > K.comptes) S.comptes.shift();
  const passe = (n) => S.dates >= n && S.dates - dates.length < n; for (const [n, texte] of [[50, 'La cinquantième'], [100, 'La centième'], [200, 'La deux centième']]) if (passe(n)) { etape(m, S, `${texte}, à ${mieux.ville}.`); if (mien) noter(m, 'jalon', `${texte} de « ${S.titre} », à ${mieux.ville}. ${a.nom} a failli jouer la fin au début, par curiosité.`, n > 50 ? 3 : 2, a.id); }
  if (pire.n <= 9 && !S.desert) { S.desert = { ville: pire.ville, n: pire.n }; etape(m, S, `${pire.n} personne${pire.n > 1 ? 's' : ''} à ${pire.ville}.`); }
  return { lignes, solde: Math.round(solde), rapport: { id: S.id, titre: S.titre, phase: 'tournee', dates: dates.length, public: total, parDate, places, refuses, solde: Math.round(solde), prix: plan.prix, jauge: plan.jauge, villes: [...new Set(dates.map((d) => d.ville))].slice(0, 6), pire, mieux, qualite: [avant.qualite, S.qualite], notoriete: [avant.noto, a.notoNat], renommee: [avant.renommee, S.renommee], fatigue: S.fatigue, causes: causesTournee(S, a, f, parDate, dates, refuses, plan), critiques: S.critiques.filter((c) => c.t === m.t) } };
}

// ---------- Finir ----------
const VERDICTS = {
  triomphe: (S, a) => `Dernière de « ${S.titre} » : ${S.dates} dates, ${S.public.toLocaleString('fr-FR')} spectateurs. ${a.nom} a rangé le tabouret. On a applaudi le tabouret.`,
  honnete: (S, a) => `« ${S.titre} » s’arrête après ${S.dates} dates. Personne n’est devenu riche, personne ne demande à être remboursé.`,
  four: (S, a) => `« ${S.titre} », c’est fini. ${S.dates} dates, ${eur(Math.abs(S.solde))} de pertes, et un décor à donner.`,
};
/** Raconte pourquoi : trois raisons au plus, tirées des chiffres du spectacle. */
export function raisons(m, S) {
  const a = trouver(m, S.artiste), l = [], ecart = S.sommet == null ? 0 : S.sommet - (S.qualite ?? 0);
  if (S.rodees < 8 && S.dates > S.rodees) l.push([3, `${S.rodees ? `Seulement ${S.rodees} date${S.rodees > 1 ? 's' : ''}` : 'Aucune date'} de rodage : la presse a vu un brouillon.`]); else if (S.rodees >= 14 && ecart < 6) l.push([1.5, `${S.rodees} dates de rodage : le texte était prêt, cela s’est entendu.`]);
  if (S.sommet != null && a) { if (S.sommet > niveau(a) + 7) l.push([2, `Le texte allait plus loin que ce que l’on connaissait de ${a.nom}.`]); if (S.sommet < 50) l.push([2.5, 'Une heure, c’était trop long pour ce qu’il y avait à dire.']); }
  if (S.entente != null) { if (S.entente < -0.2) l.push([2.2, `${S.reglages.metteur.nom} et ${a?.nom ?? 'l’artiste'} ne se sont jamais compris.`]); else if (S.entente > 0.45) l.push([1.4, `${S.reglages.metteur.nom} a trouvé la bonne distance.`]); }
  const creux = S.comptes.filter((c) => c.solde < 0).length; if (creux > S.comptes.length * 0.6 && S.comptes.length > 2) l.push([2.4, `${creux} mois de tournée sur ${S.comptes.length} à perte : salles trop grandes, ou nom trop petit.`]); if (S.revelation) l.push([2.6, 'La critique a fait la moitié du travail.']); if (S.motif === 'epuisement') l.push([3, 'Trop de dates, pas assez de nuits.']);
  if (S.reglages.creation === 'ambitieux' && S.solde < 0) l.push([1.6, 'Le décor n’a jamais été remboursé.']); return l.sort((x, y) => y[0] - x[0]).slice(0, 3).map((x) => x[1]);
}
export function terminer(m, S, motif) {
  const a = trouver(m, S.artiste), org = m.orgs[S.org], mien = S.org === 'joueur', px = m.national.prix; if (S.phase === 'fini') return;
  const tournait = S.phase === 'tournee'; Object.assign(S, { phase: 'fini', fin: m.t, motif, prochaine: null }); if (a) a.spectacle = null; if (org) for (const p of [...org.programmes]) if (p.spectacle === S.id) { if (a) liberer(m, p, a.id); org.programmes = org.programmes.filter((x) => x !== p); }
  S.verdict = S.solde < -1500 * px && (S.pic ?? 0) < 0.55 ? 'four' : (S.pic ?? 0) > 0.62 && S.dates >= 30 ? 'triomphe' : 'honnete'; const jamais = !S.dates;
  if (a && a.statut !== 'retraite') {
    if (jamais) carriere(m, a, `Range « ${S.titre} » dans un tiroir, avant la première.`, 2); else carriere(m, a, `Dernière de « ${S.titre} », après ${S.dates} date${S.dates > 1 ? 's' : ''}${S.verdict === 'triomphe' ? '. On refuse du monde jusqu’au bout' : S.verdict === 'four' ? '. Les salles étaient grandes' : ''}.`, S.verdict === 'honnete' ? 2 : 3);
    if (mien) {
      if (motif === 'choix' && !tournait) { souvenir(m, a, 'lache', S.titre); a.moral = borne(a.moral - 0.12); } else if (S.solde > 5000 * px && S.solde > S.gagne * 1.3) souvenir(m, a, 'exploite', S.titre); else if (S.verdict === 'triomphe') souvenir(m, a, 'spectacle', S.titre); else if (S.verdict === 'four' && S.dates >= 25) souvenir(m, a, 'solidaire', S.titre); else if (S.verdict === 'four') souvenir(m, a, 'four', S.titre);
      a.moral = borne(a.moral + (S.verdict === 'triomphe' ? 0.12 : S.verdict === 'four' ? -0.12 : 0));
    }
  }
  if (!org || (!mien && !a?.rencontre && S.verdict !== 'triomphe')) return;
  noter(m, mien ? 'jalon' : 'rival', jamais ? `« ${S.titre} » s’arrête avant la première. ${a?.nom ?? 'L’artiste'} garde le titre, au cas où.` : `${VERDICTS[S.verdict](S, a ?? { nom: 'L’artiste' })}${mien ? '' : ` Production : ${org.nom}.`}`, S.verdict === 'honnete' || jamais ? 2 : 3, a?.id ?? null);
}

// ---------- Le mois ----------
/** Les tournées prennent leurs dates avant tout le monde. */
export function reserverTournees(m) {
  for (const S of enProduction(m)) { const a = trouver(m, S.artiste); if (a && S.phase === 'tournee' && S.tournee.depuis <= m.t) a.datesPrises += Math.min(S.tournee.dates, datesPossibles(a)); else if (a && S.phase === 'ecriture') a.datesPrises += 2; }
  const o = m.orgs.joueur; for (const p of o.programmes.filter((x) => x.spectacle)) { const S = spectacle(m, p.spectacle), a = S && trouver(m, S.artiste); p.plateau = []; p.reserve = {}; if (a && S.phase !== 'fini') { habiller(m, p, S, a); reserver(m, p, a.id); } } o.programmes = o.programmes.filter((p) => !p.spectacle || p.plateau.length);
}
// Un artiste qui rode son heure ne remplit pas tout son mois ailleurs : il garde quelques soirs, le temps que tu réserves. Renvoie de quoi les libérer.
export function garderDates(m) {
  const l = []; for (const S of enProduction(m, 'joueur')) { const a = trouver(m, S.artiste); if (S.phase !== 'rodage' || !a || affiche(m, S.id)) continue; const n = Math.min(4, ARTISTES.datesMax[a.statut] - a.datesPrises); if (n > 0) { a.datesPrises += n; l.push([a, n]); } }
  return () => { for (const [a, n] of l) a.datesPrises -= n; };
}
const payer = (m, S, bilan, montant, nom) => { const org = m.orgs[S.org]; org.tresorerie -= montant; S.solde -= montant; if (S.org === 'joueur') bilan.lignes.push([nom, -montant]); return -montant; };
/** Fait vivre chaque production pendant un mois. Renvoie { idOrg: solde }. */
export function vivreSpectacles(m, bilan) {
  const soldes = {}; bilan.spectacles = [];
  for (const S of enProduction(m)) {
    const a = trouver(m, S.artiste), org = m.orgs[S.org], mien = S.org === 'joueur', ajouter = (n) => { soldes[S.org] = (soldes[S.org] ?? 0) + n; };
    if (!org || org.ferme) { terminer(m, S, 'faillite'); continue; } if (!a || a.statut === 'retraite') { terminer(m, S, 'abandon'); continue; }
    if (S.phase === 'ecriture') {
      const x = avance(m, a); ajouter(payer(m, S, bilan, x, `Écriture, « ${S.titre} »`)); a.revenus += x; S.gagne += x; a.fraicheur = borne(a.fraicheur + 6, 0, 100); a.attr.ecriture = borne(a.attr.ecriture + Math.max(0, a.plafond.ecriture - a.attr.ecriture) * 0.03, 0, 99);
      if (m.t - S.t + 1 >= S.reglages.ecriture) {
        ajouter(payer(m, S, bilan, arrondir(K.creation[S.reglages.creation].cout * m.national.prix), `Création, « ${S.titre} »`));
        S.sommet = Math.round(borne(sommet(a, S.reglages, S.entente ?? 0) + Math.max(0, a.potentiel - niveau(a)) * K.plafond.talent + normale(m.des, 0, K.plafond.alea), 12, 99) * 10) / 10; S.qualite = Math.round(S.sommet * K.brut * 10) / 10; S.phase = 'rodage'; S.attente = 0;
        etape(m, S, 'Le texte est prêt. Il ne manque que des gens.'); if (mien) noter(m, 'jalon', `« ${S.titre} » est écrit. ${a.nom} l’a lu à voix haute dans sa cuisine : une heure quatre. Il faut le roder.`, 2, a.id);
      }
      if (mien) bilan.spectacles.push({ id: S.id, titre: S.titre, phase: S.phase, ecrit: S.phase === 'rodage', solde: 0 }); continue;
    }
    if (m.national.fermeture > 0) { S.attente = 0; continue; }
    if (S.phase === 'rodage') {
      if (!mien) { murir(S, a, 4, LIEUX[org.baux[0]?.lieu]?.places * 0.45 || 25); S.rodees += 4; const plan = m.t - S.t >= S.reglages.ecriture + 4 ? meilleurPlan(m, S, Math.min(K.rival.rythme, datesPossibles(a))).plan : null; if (plan) { S.tournee = { ...plan, depuis: m.t + 1 }; S.phase = 'tournee'; } continue; }
      if (!m.tour.resultats.some((r) => r.prog.spectacle === S.id)) { S.attente++; a.moral = borne(a.moral - K.rodage.lasse * S.attente); if (S.attente >= 6) { terminer(m, S, 'oubli'); continue; } }
      bilan.spectacles.push({ id: S.id, titre: S.titre, phase: 'rodage', qualite: S.qualite, attente: S.attente }); continue;
    }
    if (S.tournee.depuis > m.t) continue; if (S.pause === m.t) { if (mien) bilan.spectacles.push({ id: S.id, titre: S.titre, phase: 'repos' }); continue; }
    const { lignes, solde, rapport } = moisDeTournee(m, S, a); org.tresorerie += solde; ajouter(solde); if (mien) { bilan.lignes.push(...lignes); bilan.spectacles.push(rapport); }
    if (S.fatigue >= K.fatigue.rupture) { a.moral = borne(a.moral - 0.25); carriere(m, a, `S’arrête en pleine tournée. Dix-huit heures de sommeil, puis encore dix.`, 3); if (mien) noter(m, 'artiste', `${a.nom} s’est ${ac(a, 'endormi', 'endormie')} debout dans une station-service. La tournée s’arrête là.`, 3, a.id); terminer(m, S, 'epuisement'); }
    else if (rapport.parDate < 7 && m.t - S.tournee.depuis > 5) terminer(m, S, 'use');
    else if (m.t - S.tournee.depuis > K.envie[0] + a.perso.loyaute * K.envie[1]) terminer(m, S, 'envie');
    else if (!mien && (moyenne(S.comptes.slice(-3).map((c) => c.solde)) < -400 * m.national.prix || m.t - S.tournee.depuis > 15)) terminer(m, S, 'comptes');
    else if (!mien && (m.t - S.tournee.depuis) % 3 === 2) { const { plan } = meilleurPlan(m, S, Math.min(K.rival.rythme, datesPossibles(a))); S.prochaine = { ...plan, t: m.t + K.delai }; }
  }
  const garde = (S) => S.org === 'joueur' || S.phase !== 'fini' || m.t - S.fin < K.archives; m.spectacles = m.spectacles.filter(garde); for (const S of m.spectacles) if (S.phase === 'fini' && S.fin === m.t - 12) S.villes = {};
  return soldes;
}

// ---------- Les concurrents produisent aussi ----------
// Un club qui a de quoi parie sur quelqu’un. Ton succès leur donne des idées, surtout aux plus agressifs.
export function produireRivaux(m) {
  const R = K.rival, px = m.national.prix, vedetteDuJoueur = enProduction(m, 'joueur').some((S) => S.phase === 'tournee' && S.renommee > 0.55);
  for (const org of actifs(m)) {
    if (org.type !== 'club' || org.serre || org.tresorerie < R.caisse * px || enProduction(m, org.id).length || !chance(m.des, R.chance * (0.4 + org.caractere.exigence) * (vedetteDuJoueur ? 1 + org.caractere.agressivite * 1.5 : 1))) continue;
    const l = m.artistes.filter((a) => enVille(a) && a.statut !== 'retraite' && !a.spectacle && joignable(a, org) && a.passages > 15 && niveau(a) > R.niveau && a.lienJoueur < 0.55).sort((x, y) => niveau(y) + (y.contrat ? 12 : 0) - niveau(x) - (x.contrat ? 12 : 0)).slice(0, 3); if (!l.length) continue;
    const a = choix(m.des, l), riche = org.tresorerie > R.caisse * 2 * px, metteur = riche ? metteursLibres(m)[0] : null, S = monter(m, org, a, { titre: titresPossibles(m, a)[0], ecriture: 3, creation: riche ? 'soigne' : 'modeste', metteur, part: Math.max(0.45, partVoulue(m, a)) }); if (metteur) { org.tresorerie -= metteur.cout; S.solde -= metteur.cout; }
    if (!a.contrat) a.contrat = { org: org.id, mensualite: Math.round(cachet(m, a) * 1.2), part: 0.1, fin: m.t + 20 }; carriere(m, a, `Écrit son premier spectacle pour ${org.nom}.`, 2); noter(m, 'rival', `${org.nom} produit le spectacle de ${a.nom} : « ${S.titre} ».${a.rencontre && a.lienJoueur > 0.25 ? ` ${ac(a, 'Il', 'Elle')} t’a envoyé un message pour te prévenir. Il était très bien écrit.` : ''}`, a.rencontre ? 2 : 1, a.id);
  }
}

// ---------- Commandes du joueur ----------
const mien = (m, id) => { const S = spectacle(m, id); return S && S.org === 'joueur' && S.phase !== 'fini' ? S : null; };
const planValide = (a, { jauge, dates, prix }) => (!K.jauges[jauge] ? non('Cette taille de salle n’existe pas.') : !rythmes(a).includes(dates) ? non(`${a.nom} ne peut pas tenir ce rythme sans quitter son travail.`) : !(prix >= 0 && prix <= PRIX.max) ? non('Ce prix n’a pas de sens.') : null);
export const commandesSpectacle = {
  monterSpectacle(m, id, { titre, ecriture = 3, creation = 'modeste', metteur = null, part = 0.4 } = {}) {
    const a = trouver(m, id), o = m.orgs.joueur, nom = String(titre ?? '').trim().slice(0, 40); if (commence(m)) return commence(m); if (!a) return non('Personne de ce nom.'); if (!nom) return non('Il faut un titre.');
    if (!(Number.isInteger(ecriture) && ecriture >= K.ecriture[0] && ecriture <= K.ecriture[1])) return non('L’écriture prend d’un à six mois.'); if (!K.creation[creation]) return non('Cette création n’existe pas.'); if (!(part >= K.parts[0] && part <= K.parts[1])) return non('Cette part n’a pas de sens.');
    const x = metteur ? metteursLibres(m).find((y) => y.profil === metteur) : null; if (metteur && !x) return non('Ce metteur en scène n’est plus libre.');
    const r = acceptera(m, a, o, { part }); if (!r.ok) return non(`${a.nom} ${r.motif}.`); if ((x?.cout ?? 0) + avance(m, a) > o.tresorerie) return non('Tu n’as pas de quoi payer le premier mois.');
    if (x) { o.tresorerie -= x.cout; m.tour.extras.push([`Mise en scène, « ${nom} »`, -x.cout]); } const S = monter(m, o, a, { titre: nom, ecriture, creation, metteur: x, part }); if (x) S.solde -= x.cout; a.lienJoueur = borne(a.lienJoueur + 0.06); a.moral = borne(a.moral + 0.08);
    carriere(m, a, `Commence à écrire « ${nom} », une heure à ${ac(a, 'lui', 'elle')}.`, 2); noter(m, 'jalon', `Tu produis « ${nom} », le spectacle de ${a.nom}, ${age(m, a)} ans.`, 3, a.id); return { ok: true, spectacle: S.id };
  },
  programmerSpectacle(m, { id, lieu, dates = 1, prix = 0, jour = 'vendredi' }) {
    const S = mien(m, id), o = m.orgs.joueur, L = LIEUX[lieu]; if (commence(m)) return commence(m); if (!S) return non('Ce spectacle n’existe pas.'); if (S.phase === 'ecriture') return non('Le texte n’est pas écrit.'); if (!L || L.type === 'festival' || !JOURS.includes(jour)) return non('Cette salle ou ce soir n’existe pas.');
    if (!(Number.isInteger(dates) && dates >= 1 && dates <= 8)) return non('D’une à huit dates par mois.'); if (!(prix >= 0 && prix <= PRIX.max)) return non('Ce prix n’a pas de sens.'); if (L.type === 'local' && !estBail(o, lieu)) return non('Ce local n’est pas à toi.');
    const a = trouver(m, S.artiste), ancien = affiche(m, id), autre = o.programmes.find((p) => p.lieu === lieu && p !== ancien), max = (estBail(o, lieu) ? DATES_CLUB : L.datesMax ?? 4) - (autre?.dates ?? 0); if (dates > max) return non(max > 0 ? `La salle n’a plus que ${max} soir${max > 1 ? 's' : ''} pour toi ce mois-ci.` : 'Tu occupes déjà tous tes soirs ici.');
    if (dates > soirsLibres(m, lieu, jour, 'joueur') - (autre?.jour === jour && L.type !== 'local' ? autre.dates : 0)) return non(`Il n’y a pas ${dates} ${jour}${dates > 1 ? 's' : ''} de libre${dates > 1 ? 's' : ''} ici.`); if (coutLocation(m, o, { lieu, jour }) * dates > o.tresorerie + 200) return non('Tu n’as pas de quoi payer la location.');
    if (ancien) { liberer(m, ancien, a.id); o.programmes = o.programmes.filter((p) => p !== ancien); } const p = { ...programmeSpectacle(m, S, { lieu, dates, prix, jour }), plateau: [], reserve: {} }, d = reserver(m, p, a.id); if (!d) return non(`${a.nom} n’a plus une date de libre ce mois-ci.`); p.dates = d; o.programmes.push(p); return { ok: true, dates: d };
  },
  annulerSpectacle(m, id) { const p = affiche(m, id), S = spectacle(m, id); if (commence(m)) return commence(m); if (!p) return non('Rien à annuler.'); liberer(m, p, S.artiste); m.orgs.joueur.programmes = m.orgs.joueur.programmes.filter((x) => x !== p); return { ok: true }; },
  tourner(m, id, plan) {
    const S = mien(m, id); if (!S) return non('Ce spectacle n’existe pas.'); if (S.phase === 'ecriture') return non('Le texte n’est pas écrit.'); const a = trouver(m, S.artiste), faux = planValide(a, plan); if (faux) return faux; const { jauge, dates, prix } = plan;
    if (S.phase === 'tournee') { if (S.tournee.depuis > m.t) S.tournee = { jauge, dates, prix, depuis: S.tournee.depuis }; else S.prochaine = { jauge, dates, prix, t: m.t + K.delai }; return { ok: true, des: S.prochaine?.t ?? S.tournee.depuis }; }
    S.phase = 'tournee'; S.tournee = { jauge, dates, prix, depuis: m.t + 1 }; noter(m, 'jalon', `« ${S.titre} » part en tournée. ${a.nom} a une valise, ${ac(a, 'il', 'elle')} y a mis surtout des câbles.`, 3, a.id); carriere(m, a, `Part en tournée avec « ${S.titre} ».`, 3); return { ok: true, des: m.t + 1 };
  },
  arreterSpectacle(m, id) {
    const S = mien(m, id); if (!S) return non('Ce spectacle n’existe pas.'); if (commence(m)) return commence(m); const cout = fraisArret(m, S); if (cout) { m.orgs.joueur.tresorerie -= cout; S.solde -= cout; m.tour.extras.push([`Dates annulées, « ${S.titre} »`, -cout]); } terminer(m, S, 'choix'); return { ok: true, cout };
  },
  capter(m, id) {
    const S = mien(m, id); if (!S || S.phase !== 'tournee' || S.tournee.depuis > m.t) return non('Il faut un spectacle en tournée.'); if (S.capte) return non('Il est déjà filmé.'); const c = offreCaptation(m, S), o = m.orgs.joueur, a = trouver(m, S.artiste); if (o.tresorerie < c.cout) return non('Pas assez d’argent pour le tournage.');
    o.tresorerie += c.prix - c.cout; S.solde += c.prix - c.cout; m.tour.extras.push([`Tournage, « ${S.titre} »`, -c.cout], [`Vente aux écrans, « ${S.titre} »`, c.prix]); S.capte = m.t; S.gagne += c.artiste; a.revenus += c.artiste; a.notoNat = borne(a.notoNat + (K.captation.notoriete[0] + (K.captation.notoriete[1] - K.captation.notoriete[0]) * S.renommee) * (0.4 + m.national.numerique), 0, 100);
    etape(m, S, 'Filmé, vendu, regardé dans des canapés.'); carriere(m, a, `Passe à l’écran avec « ${S.titre} ». Sa boulangère connaît la chute.`, 3); noter(m, 'artiste', `« ${S.titre} » passe à l’écran. À Mulhouse, on crie les vannes avant ${a.nom}.`, 2, a.id); return { ok: true, prix: c.prix };
  },
};
export const fraisArret = (m, S) => (S.phase === 'tournee' && S.tournee.depuis <= m.t ? arrondir(K.jauges[S.tournee.jauge].frais * S.tournee.dates * K.arret * m.national.prix) : 0);
/** Ce que les écrans paieraient aujourd’hui. L’artiste touche sa part ; ensuite, une partie du public reste chez elle. */
export function offreCaptation(m, S) { const a = trouver(m, S.artiste), C = K.captation, brut = C.base * Math.pow(a.notoNat, C.puissance) / 10 * (0.3 + m.national.numerique) * (0.4 + S.renommee) * m.national.prix * 1.6, artiste = Math.round(brut * S.reglages.part / 10) * 10; return { cout: arrondir(C.cout * m.national.prix), prix: arrondir(brut) - artiste, artiste }; }
export { entente };
