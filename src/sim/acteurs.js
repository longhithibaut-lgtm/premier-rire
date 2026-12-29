// Les autres : cafés, associations, clubs rivaux et Grand Théâtre. Ils étudient le marché, programment, gagnent, perdent, se serrent la ceinture et ferment.
import { CONCURRENCE as C, LIEUX, JOURS, ECONOMIE, ARTISTES, COMMUNICATION, DATES_CLUB } from './params.js';
import { tire, entre, chance, choix, pondere, borne, moyenne } from './alea.js';
import { noter, carriere } from './chronique.js';
import { cultureLocale } from './population.js';
import { niveau, cachet, joignable, datesLibres, datesProbables, vedette, trouver, forme, placesAffiche, ac } from './artistes.js';
import { chargesFixes, chargesProgramme, recettesProgramme, coutRenovation, offresRivales, somme } from './economie.js';
import { preparer, prevoir } from './marche.js';
import { soirsLibres, locataire, dansLieu } from './lieux.js';
import { seSouvient } from './memoire.js';
import { F, H, NOMS, CLUBS, ASSOS, TETES, DEVISES } from './noms.js';
export { locataire };

export function creerOrg(champs) {
  return { id: '', nom: '', type: 'organisateur', statut: 'individuel', tresorerie: 0, reputation: 42, notoriete: 0.01, baux: [], prets: [], programmes: [], historique: [], comptes: [], moisJoues: 0, spectateurs: 0, ateliers: [], memoire: {}, salaires: 1, ardoise: 0, presse: null, rouge: 0, ferme: false, creation: 0, ...champs };
}
// com : null signifie « la communication du mois du joueur ». Les autres apportent la leur.
export function creerProgramme(champs) { return { lieu: '', format: 'plateau', jour: 'vendredi', dates: 1, prix: 0, plateau: [], reserve: {}, invites: null, com: null, ...champs }; }

export function reserver(m, prog, id) {
  const a = trouver(m, id), d = Math.min(prog.dates, datesLibres(a)); if (d <= 0) return 0;
  prog.plateau.push(id); prog.reserve[id] = d; a.datesPrises += d; return d;
}
export function liberer(m, prog, id) { const a = trouver(m, id); prog.plateau = prog.plateau.filter((x) => x !== id); if (a) a.datesPrises = Math.max(0, a.datesPrises - (prog.reserve[id] ?? 0)); delete prog.reserve[id]; }

export const actifs = (m) => Object.values(m.orgs).filter((o) => o.id !== 'joueur' && o.id !== 'theatre' && !o.ferme);
// Un marché attire quand le public déborde ou que les autres gagnent de l’argent. Le succès du joueur se voit.
export const attraitMarche = (m) => borne(cultureLocale(m) / 100 * 1.1 + Math.min(0.5, m.marche.refuses / 500) + (m.marche.remplissage - 0.5) * 0.4 + m.orgs.joueur.notoriete * 0.25 - actifs(m).length * C.encombrement, 0, 1.4);

// ---------- Prévoir, comme le joueur ----------
// L’affiche qu’un nouveau venu peut espérer : les bons artistes encore libres en ville, sans les meilleurs.
function afficheOrdinaire(m, org) {
  const l = m.artistes.filter((a) => joignable(a, org) && datesProbables(a) > 0).sort((a, b) => niveau(b) - niveau(a)).slice(1, 10);
  return { styles: { absurde: 0.25, quotidien: 0.25, local: 0.25, noir: 0.25 }, niveau: l.length ? moyenne(l.map(niveau)) : 34, vedette: l.length ? moyenne(l.map(vedette)) : 0, fraicheur: 60, passages: l.reduce((s, a) => s + datesProbables(a), 0) };
}
// Ce que l’on a réussi à réunir le mois dernier donne la mesure du mois prochain.
function afficheConnue(org) {
  const a = org.dernierAtt, d = org.historique.at(-1)?.dates; if (!a || !d || !a.couverture) return null;
  return { ...a, niveau: (a.niveau - 28 * (1 - a.couverture)) / a.couverture, vedette: a.vedette / a.couverture, passages: d * ARTISTES.placesParSoiree * (a.couverture < 1 ? a.couverture : 1.25) };
}
// Plus on ouvre de soirs, plus il faut boucher les trous avec des débutants.
const etaler = (a, dates) => { const c = borne(a.passages / (dates * ARTISTES.placesParSoiree)); return { ...a, couverture: c, niveau: a.niveau * c + 28 * (1 - c), vedette: a.vedette * c }; };
function communiquer(m, org, plan) { // le gérant colle des affiches à la mesure de ses moyens
  const n = Math.round(entreBornes(C.affiches, org.serre ? 0.2 : borne(org.tresorerie / (12000 * m.national.prix)))), q = LIEUX[plan.lieu].quartier, moitie = Math.ceil(n / 2);
  return { com: { base: org.type === 'club' ? 0.03 : 0.015, nbAffiches: n, affiches: q === 'centre' ? { centre: n } : { [q]: moitie, centre: n - moitie }, presse: org.presse && m.t - org.presse.t <= 1 ? org.presse.force : 0 }, budgetCom: n * COMMUNICATION.coutAffiche * m.national.prix };
}
const entreBornes = ([a, b], x) => a + (b - a) * x;
const partCachets = (org) => (C.partCachets[0] + C.partCachets[1] * org.caractere.exigence) * (org.serre ? 0.6 : 1);

// Ce qu’un plan rapporterait par mois, d’après le même modèle de marché que le joueur, vu par quelqu’un qui a son caractère.
function evaluer(m, org, plan, autres, affiche = null) {
  const att = etaler(afficheConnue(org) ?? affiche ?? afficheOrdinaire(m, org), plan.dates), prog = creerProgramme({ ...plan, ...communiquer(m, org, plan), att, cachetsPrevus: plan.format === 'ouverte' ? 0 : Math.max(C.cachetMini * m.national.prix, LIEUX[plan.lieu].places * 0.7 * plan.prix * partCachets(org)) * plan.dates });
  const seul = { ...org, programmes: [] }, r = prevoir(m, seul, prog, autres), total = Math.min(r.places * plan.dates, r.total * (C.profils[org.profil]?.aveuglement ?? 1));
  return { solde: somme(chargesProgramme(m, seul, prog)) + somme(recettesProgramme(m, seul, prog, { total, att }, 58)), remplissage: total / (r.places * plan.dates) };
}
// Les programmes du mois, pesés une seule fois pour tous ceux qui étudient le marché.
const etudierMarche = (m) => Object.values(m.orgs).filter((o) => !o.ferme).flatMap((o) => o.programmes.map((prog) => preparer(m, { org: o, prog })));
const concurrents = (marche, org) => marche.filter((o) => o.org.id !== org.id);

// ---------- Naissances ----------
function caractere(m) {
  const profil = pondere(m, Object.keys(C.profils), Object.values(C.profils).map((p) => p.poids)), P = C.profils[profil];
  return { profil, devise: DEVISES[profil], caractere: { prudence: entre(m, ...P.prudence), exigence: entre(m, ...P.exigence), agressivite: entre(m, ...P.agressivite) } };
}
function naissance(m, marche) {
  const x = attraitMarche(m), nb = actifs(m), club = chance(m, C.entreeClub * x), petit = chance(m, C.entree * x); if (nb.length >= C.max) return;
  if (club) ouvrirAffaire(m, marche, 'club'); if (petit) ouvrirAffaire(m, marche, pondere(m, ['bar', 'asso'], [1.2, 0.9]));
}
function ouvrirAffaire(m, marche, type) {
  const px = m.national.prix, capital = Math.round(entre(m, ...C.capital[type]) * px), femme = chance(m, 0.5), patron = `${choix(m, femme ? F : H)} ${choix(m, NOMS)}`;
  const pris = new Set(Object.values(m.orgs).map((o) => o.nom)), noms = (type === 'asso' ? ASSOS : CLUBS).filter((n) => !pris.has(n)), id = `o${m.prochainId++}`;
  const org = creerOrg({ id, nom: noms.length ? choix(m, noms) : `Chez ${patron.split(' ')[0]}`, type, statut: type === 'asso' ? 'association' : 'société', patron, femme, tresorerie: capital, creation: m.t, reputation: entre(m, 40, 54), notoriete: type === 'club' ? C.notorieteClub : 0.04, ...caractere(m) });
  const mieux = planDaffaires(m, org, marche);
  // Un comptable renonce si les chiffres sont mauvais. Un rêveur appelle ça « la phase de lancement ».
  if (!mieux || mieux.solde < (type === 'club' ? -600 : -150) * px * (1.1 - org.caractere.prudence)) return;
  org.plan = mieux.plan; const { lieu } = org.plan;
  if (type === 'club') { const T = LIEUX[lieu].travaux * px, pret = Math.min(T * 0.65, Math.max(0, T - capital * 0.45)); org.baux.push({ lieu, depuis: m.t, etat: 1 }); org.tresorerie -= T - pret; if (pret > 0) org.prets.push({ mensualite: Math.round(pret * (1 + ECONOMIE.pret.taux) / ECONOMIE.pret.duree), reste: ECONOMIE.pret.duree, lieu }); }
  m.orgs[id] = org;
  noter(m, 'rival', type === 'club' ? `${patron} ouvre ${org.nom} ${dansLieu(lieu)}. « ${org.devise} »` : type === 'asso' ? `Une association se lance : ${org.nom}, soirées gratuites ${dansLieu(lieu)}.` : `${patron} lance des soirées stand-up, « ${org.nom} », ${dansLieu(lieu)}.`, type === 'club' ? 3 : 2, id);
}
// Le plan d’affaires : on compare les salles, les prix et le nombre de soirs, en s’imaginant déjà un peu connu.
export function planDaffaires(m, org, marche = etudierMarche(m)) {
  const { type } = org, px = m.national.prix, capital = org.tresorerie, espoir = { ...org, notoriete: Math.max(org.notoriete, type === 'club' ? C.espoir.notoriete : 0.12), reputation: C.espoir.reputation }, autres = concurrents(marche, org), affiche = afficheOrdinaire(m, org); let mieux = null;
  const types = type === 'club' ? ['local'] : type === 'asso' ? ['bar', 'municipale'] : ['bar', 'salle'];
  for (const lieu of Object.keys(LIEUX).filter((l) => types.includes(LIEUX[l].type))) {
    if (type === 'club' && (locataire(m, lieu) || LIEUX[lieu].travaux * px * 0.35 > capital)) continue;
    for (const dates of type === 'club' ? [6, 9, 12, 16] : type === 'asso' ? [1, 2] : [2, 3]) for (const prix of type === 'asso' ? [0] : type === 'club' ? [7, 10, 13] : [4, 6, 8]) {
      const jours = JOURS.filter((j) => soirsLibres(m, lieu, j) >= Math.min(4, dates) && dates <= (LIEUX[lieu].datesMax ?? DATES_CLUB)); if (!jours.length) continue;
      const plan = { lieu, dates, prix: Math.round(prix * px), jour: jours[Math.floor(jours.length * 0.6)], format: type === 'asso' && org.caractere.exigence < 0.55 ? 'ouverte' : 'plateau' }, futur = { ...espoir, baux: type === 'club' ? [{ lieu, etat: 1 }] : [] };
      const solde = evaluer(m, futur, plan, autres, affiche).solde + somme(chargesFixes(m, futur)); if (!mieux || solde > mieux.solde) mieux = { solde, plan };
    }
  }
  return mieux;
}

// ---------- Programmer ----------
// Composer une affiche avec les artistes libres, sans dépasser ce que la recette attendue permet.
export function composer(m, org, prog) {
  if (prog.format === 'ouverte') return;
  const attendu = LIEUX[prog.lieu].places * borne(org.historique.at(-1)?.remplissage ?? 0.6, 0.3, 1) * prog.prix; let reste = Math.max(C.cachetMini * m.national.prix, attendu * partCachets(org)) * prog.dates, tenu = 0;
  const besoin = prog.dates * ARTISTES.placesParSoiree, max = placesAffiche(prog);
  const l = m.artistes.filter((a) => joignable(a, org) && datesLibres(a) > 0).map((a) => ({ a, v: niveau(a) + vedette(a) * 25 + (a.fraicheur - 60) * 0.15 + (forme(a) - 50) * 0.2 + (a.contrat?.org === org.id ? 25 : 0) + tire(m) * 14, c: cachet(m, a, org) * Math.min(prog.dates, datesLibres(a)) })).sort((x, y) => y.v - x.v);
  for (const { a, c } of l) { if (prog.plateau.length >= max || tenu >= besoin) break; if (c <= reste) { const d = reserver(m, prog, a.id); if (d) { reste -= c; tenu += d; } } }
}

// Le soir prévu est-il encore libre ? Sinon un autre soir, sinon moins de dates, sinon relâche.
function caler(m, org) {
  const P = org.plan; if (LIEUX[P.lieu].type === 'local') return P.dates;
  const libre = (j) => soirsLibres(m, P.lieu, j, org.id); if (libre(P.jour) >= P.dates) return P.dates;
  const mieux = [...JOURS].sort((a, b) => libre(b) - libre(a))[0]; if (libre(mieux) > libre(P.jour)) P.jour = mieux;
  return Math.min(P.dates, libre(P.jour));
}
export function programmerRivaux(m) {
  const rivaux = Object.values(m.orgs).filter((o) => o.id !== 'joueur' && !o.ferme); for (const org of rivaux) org.programmes = [];
  for (const org of rivaux) {
    if (org.id === 'theatre') { programmerTheatre(m, org); continue; }
    const dates = caler(m, org); if (!dates) continue;
    const prog = creerProgramme({ ...org.plan, dates, ...communiquer(m, org, org.plan) });
    composer(m, org, prog); if (!prog.plateau.length) prog.format = 'ouverte'; org.programmes.push(prog);
  }
}
// Le Grand Théâtre invite des têtes d’affiche quand le public local existe. Une enfant du pays passe avant les autres.
function programmerTheatre(m, org) {
  const c = cultureLocale(m) / 100, px = m.national.prix; if (soirsLibres(m, 'theatre', 'samedi', 'theatre') < 4 || !chance(m, borne(0.02 + c * 0.85 + (m.national.popularite - 0.3) * 0.3))) return;
  const pays = m.artistes.filter((a) => a.notoNat > 48 && a.statut !== 'retraite'), x = pays.length && chance(m, 0.5) ? choix(m, pays) : null;
  const inv = x ? { nom: x.nom, id: x.id, niveau: niveau(x), vedette: vedette(x), style: x.style, cachet: 5200 * px } : { nom: choix(m, TETES), niveau: entre(m, 70, 88), vedette: entre(m, 0.6, 1), style: choix(m, ['absurde', 'quotidien', 'noir']), cachet: 5200 * px };
  org.programmes.push(creerProgramme({ lieu: 'theatre', jour: 'samedi', prix: Math.round(29 * px), invites: [inv], com: { base: 0.25 } }));
  if (x) { const rare = !(m.t - (x.auTheatre ?? -99) < 36); x.auTheatre = m.t; if (rare) carriere(m, x, 'Joue au Grand Théâtre de Mulhouse.', 3); noter(m, 'rival', `${x.nom} ${x.ville === 'Mulhouse' ? 'joue' : 'revient jouer'} au Grand Théâtre.`, rare ? 2 : 1, x.id); } else if (chance(m, 0.3)) noter(m, 'rival', `${inv.nom} passe au Grand Théâtre. Ce soir-là, le reste de la ville sera vide.`, 1);
}

// ---------- Décider ----------
// Autour de son plan actuel, chacun cherche mieux : un soir de plus ou de moins, un euro de plus ou de moins, un autre jour.
function ajuster(m, org, marche) {
  const P = org.plan, club = org.type === 'club', ch = org.caractere, px = m.national.prix, autres = concurrents(marche, org), essais = [], pas = club ? 2 : 1, max = club ? DATES_CLUB - 4 : LIEUX[P.lieu].datesMax ?? 4, min = club ? 4 : 1;
  for (const d of [P.dates - pas, P.dates, P.dates + pas]) if (d >= min && d <= max) for (const dp of org.type === 'asso' ? [0] : [-1, 0, 1]) { const prix = Math.max(org.type === 'asso' ? 0 : 3, Math.round(P.prix + dp * Math.max(1, P.prix * 0.09))); essais.push({ ...P, dates: d, prix }); }
  if (!club) for (const jour of JOURS) if (jour !== P.jour && soirsLibres(m, P.lieu, jour, org.id) >= P.dates) essais.push({ ...P, jour });
  const actuel = evaluer(m, org, P, autres); let mieux = null;
  for (const plan of essais) {
    let v = evaluer(m, org, plan, autres).solde;
    if (plan.dates > P.dates) v -= ch.prudence * 160 * px; // ouvrir plus fait peur aux prudents
    if (plan.prix > P.prix) v -= (ch.exigence * 40 + ch.agressivite * 90) * px; // le puriste et le requin n’aiment pas augmenter, pour des raisons opposées
    if (org.type === 'asso') v += plan.dates * 25; // une association joue pour jouer
    if (!mieux || v > mieux.v) mieux = { v, plan };
  }
  if (mieux && mieux.v > actuel.solde + (25 + ch.prudence * 60) * px) org.plan = mieux.plan;
}

function serrer(m, org) {
  org.serre = true; const P = org.plan, avant = P.dates; P.dates = org.type === 'club' ? Math.max(4, Math.min(P.dates, Math.round(P.dates * 0.6))) : 1;
  if (org.type !== 'club') return;
  noter(m, 'rival', P.dates < avant ? `${org.nom} réduit la voilure : ${P.dates} soirs par mois au lieu de ${avant}. ${org.patron} parle de « recentrage ».` : `${org.nom} se serre la ceinture. ${org.patron} fait maintenant le bar, le son et la caisse.`, 2, org.id);
}
// Débauchage : un club ambitieux regarde qui fait rire chez les autres.
function debaucher(m, org) {
  const ch = org.caractere, px = m.national.prix; if (org.serre || org.tresorerie < 7000 * px || !chance(m, C.debauchage * (0.2 + ch.agressivite * 1.2)) || m.artistes.some((a) => a.contrat?.org === org.id)) return;
  const l = m.artistes.filter((a) => a.ville === 'Mulhouse' && a.statut !== 'retraite' && !a.contrat && !(a.spectacle && m.spectacles.some((s) => s.id === a.spectacle && s.org !== org.id)) && a.notoLocale > 12 && niveau(a) > 46).sort((a, b) => niveau(b) - niveau(a)).slice(0, 4), a = l.length ? choix(m, l) : null; if (!a) return;
  const trahi = seSouvient(a, 'promesse-trahie'), mensualite = Math.round(cachet(m, a) * 2.5 + 120 * px);
  if (mensualite > org.tresorerie * 0.06 || tire(m) < a.lienJoueur * 0.8 + a.perso.loyaute * 0.25 - (trahi ? 0.5 : 0)) return;
  a.contrat = { org: org.id, mensualite, part: 0.1, fin: m.t + 18 }; a.promesse = null; carriere(m, a, `Signe en exclusivité avec ${org.nom}.`, 3);
  noter(m, 'rival', trahi ? `${org.nom} signe ${a.nom} en exclusivité. « ${ac(a, 'Lui', 'Elle')} au moins, on lui tient parole », dit ${org.patron}, en te regardant.` : `${org.nom} signe ${a.nom} en exclusivité pour dix-huit mois.`, a.rencontre ? 3 : 2, a.id);
}

// Après les comptes du mois, chacun s’adapte.
export function deciderRivaux(m) {
  const px = m.national.prix, mois = m.t, marche = etudierMarche(m);
  for (const org of actifs(m)) {
    const club = org.type === 'club', ch = org.caractere, h = org.comptes.slice(-3), solde = moyenne(h.map((x) => x.solde)), age = mois - org.creation;
    if (org.type === 'asso' && age % 12 === 11 && cultureLocale(m) > 6) org.tresorerie += C.aideMairie * px * (m.mairie.maire.priorite === 'culture' ? 1.4 : 0.8);
    org.rouge = solde < 0 && h.length >= 3 ? org.rouge + 1 : Math.max(0, org.rouge - 2);
    // Réduire la voilure avant de couler : les prudents s’y prennent tôt.
    const avance = solde < 0 ? org.tresorerie / -solde : 99;
    if (!org.serre && h.length >= 3 && avance < C.reserveMois * (0.5 + ch.prudence)) serrer(m, org);
    else if (org.serre && solde > 0 && org.tresorerie > 2500 * px) org.serre = false;
    if (club && org.tresorerie < 0 && !org.associe && age > 5 && moyenne(org.historique.slice(-4).map((x) => x.remplissage)) > C.associe.remplissage) {
      org.associe = `${choix(m, chance(m, 0.5) ? F : H)} ${choix(m, NOMS)}`; org.tresorerie += entre(m, ...C.capital.club) * C.associe.part * px; org.rouge = 0; noter(m, 'rival', `${org.associe} entre au capital de ${org.nom}. ${org.patron} doit maintenant demander la permission pour acheter des ampoules.`, 2, org.id);
    }
    // Un lieu aimé trouve parfois des gens pour le sauver, une seule fois.
    if (org.tresorerie < 0 && !org.sauve && age > 30 && org.notoriete > 0.3 && chance(m, 0.6)) {
      org.sauve = true; org.tresorerie += Math.min(14000, org.spectateurs * 0.6) * px; noter(m, 'rival', `${org.nom} allait fermer. Les habitués ont fait passer un seau. Il est revenu plein.`, 3, org.id);
    }
    if (org.tresorerie < (club ? -1500 : -500) * px || org.rouge > C.patience[org.type] * (0.85 + ch.prudence * 0.5)) { fermer(m, org); continue; }
    for (const b of org.baux) if (b.etat < 0.5) { const prix = coutRenovation(m, org, b.lieu); if (org.tresorerie > prix * 1.6) { org.tresorerie -= prix; b.etat = 1; noter(m, 'rival', `${org.nom} rouvre après travaux. Les fauteuils ne grincent plus. Certains le regrettent.`, 1, org.id); } }
    if (age > 8 && chance(m, C.fatigue[org.type] * (org.rouge ? 1.5 : 1))) { fermer(m, org, choix(m, FATIGUES)); continue; }
    if (org.type === 'bar' && org.tresorerie > 5000 * px) org.tresorerie -= (org.tresorerie - 5000 * px) * 0.3; // le patron se paye
    if (age && age % 60 === 0) noter(m, 'rival', `${org.nom} fête ses ${age / 12} ans. ${org.patron} a coupé le gâteau en parts égales, puis a repris la sienne.`, club ? 3 : 2, org.id);
    if (h.length >= 2 && (org.serre || age % 2 === 0)) ajuster(m, org, marche);
    if (club) debaucher(m, org);
  }
  naissance(m, marche);
}

// Une belle affaire s’arrête aussi parce que quelqu’un a une vie.
const FATIGUES = [
  (o) => `${o.patron} suit ${o.femme ? 'son mari' : 'sa femme'} à Limoges. ${o.nom} s’arrête là.`, (o) => `${o.patron} attend des jumeaux. ${o.nom} s’arrête, en pleine forme.`, (o) => `${o.patron} reprend le gîte de ses parents dans le Jura. ${o.nom} ferme, sans une dette.`,
  (o) => `${o.patron} rend le micro de ${o.nom} : « J’ai entendu la même vanne sur les belles-mères quatre cents fois. »`, (o) => `${o.nom}, c’est fini. ${o.patron} a retrouvé ses soirées et ne sait pas quoi en faire.`,
];
function fermer(m, org, adieu = null) {
  org.ferme = true; org.fin = m.t; org.programmes = []; for (const a of m.artistes) if (a.contrat?.org === org.id) { a.contrat = null; carriere(m, a, `Se retrouve libre après la fermeture de ${org.nom}.`, 2); }
  const duree = Math.max(1, m.t - org.creation), ans = Math.round(duree / 12), fin = { comptable: 'Les comptes, eux, étaient impeccables.', puriste: '« Je n’ai jamais programmé un artiste que je n’aimais pas. »', requin: '« Je reviendrai. » Personne n’a posé la question.', reveur: '« On était à deux doigts. »' }[org.profil] ?? '';
  if (adieu) noter(m, 'rival', `${adieu(org)}${org.type === 'club' ? ' Le local est à reprendre.' : ''}`, org.type === 'club' ? 3 : 2, org.id);
  else noter(m, 'rival', `${org.nom} ferme ${duree < 12 ? `après ${duree} mois` : `après ${ans} an${ans > 1 ? 's' : ''}`}.${org.type === 'club' ? ` ${fin} Le local est à reprendre.` : ''}`, org.type === 'club' ? 3 : 2, org.id);
  org.baux = []; org.historique = []; org.comptes = []; org.dernierAtt = null;
  const f = Object.values(m.orgs).filter((o) => o.ferme); if (f.length > 40) delete m.orgs[f[0].id];
}
export { offresRivales };
