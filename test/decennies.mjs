// Fait tourner le monde sans affichage, avec plusieurs profils de joueur.
//   node test/decennies.mjs [profil] [graine] [années] [argent de départ]
import * as S from '../src/sim/moteur.js';
import { bilanAnnuel, dateTexte } from '../src/sim/chronique.js';
import { LIEUX } from '../src/sim/params.js';
const { art, eco, commandes: C } = S;

const PRIX = [0, 5, 8, 12, 16, 22]; // ceux que l’interface propose
const SOIRS = [4, 6, 8, 10, 12, 16, 20]; // idem pour un club
const JOURS = ['vendredi', 'samedi', 'jeudi', 'mardi'];

// Une campagne d’affiches et de rencontres, n fois.
export function com(m, n = 3) {
  for (const q of ['centre', 'centre', 'fonderie', 'fonderie', 'coteaux', 'centre', 'dornach', 'centre'].slice(0, n)) if (C.payer(m, 'Affiches', Math.round(8 * m.national.prix)).ok) C.communiquer(m, 'affiche', q);
  for (let i = 0; i < n; i++) C.communiquer(m, 'tract', { q: 'centre', a: i % 3 });
}
const interet = (a) => art.niveau(a) + a.fraicheur * 0.2 + art.vedette(a) * 20;
const connus = (m) => { for (const a of m.artistes) if (art.enVille(a)) a.rencontre = true; return m.artistes.filter((a) => art.joignable(a, m.orgs.joueur)).sort((x, y) => interet(y) - interet(x)); };

// Compose la meilleure affiche dans les limites du raisonnable : assez d’artistes pour couvrir les dates, des cachets que la recette supporte.
function garnir(m, lieu) {
  const p = S.programme(m, lieu); if (!p || p.format === 'ouverte') return;
  const o = m.orgs.joueur, plafond = p.prix ? Math.max(45, LIEUX[lieu].places * p.prix * 0.1) : 22, besoin = p.dates * 4, tenu = () => Object.values(p.reserve).reduce((s, d) => s + d, 0);
  for (const id of [...p.plateau]) C.retirer(m, lieu, id);
  for (const a of connus(m)) { if (tenu() >= besoin) break; if (art.datesLibres(a) > 0 && art.cachet(m, a, o) <= plafond) C.inviter(m, lieu, a.id); }
}
// Choisit la meilleure location d’après la prévision du jeu, comme le ferait un joueur attentif.
function louer(m, lieux = ['bretzel', 'potiers', 'triangle', 'hangar', 'tisserands'], patience = 1.2) {
  const o = m.orgs.joueur, rivales = eco.offresRivales(m).map((x) => S.preparer(m, x)), l = connus(m).slice(0, 4).map((a) => a.id); let b = null;
  for (const lieu of lieux) for (const dates of [1, 2, 4]) for (const prix of PRIX.slice(0, 4)) {
    if (dates > S.datesMax(m, lieu) || !S.joursLibres(m, lieu, dates).length) continue;
    const prog = { lieu, dates, prix, jour: S.joursLibres(m, lieu, dates).at(-1), format: 'plateau', plateau: l, com: m.tour.com }, r = S.prevoir(m, o, prog, rivales);
    const net = eco.somme(eco.chargesProgramme(m, o, prog)) + eco.somme(eco.recettesProgramme(m, o, prog, r, 58)) + r.total * patience; if (!b || net > b.net) b = { net, lieu, dates, prix };
  }
  if (!b) return null; for (const p of [...o.programmes]) if (!eco.estBail(o, p.lieu) && p.lieu !== b.lieu) C.annuler(m, p.lieu);
  for (const jour of JOURS) if (C.programmer(m, { ...b, jour }).ok) return b.lieu; return null;
}
// Ouvre un club quand la prévision est bonne et qu’il reste de quoi tenir.
function ouvrir(m, lieu, nom, reserve) {
  const o = m.orgs.joueur; if (S.locataire(m, lieu)) return false; let b = null;
  for (const dates of [6, 8, 10, 12]) for (const prix of [8, 12]) { const av = eco.avisBanque(m, o, lieu, { dates, prix }); if (!b || av.prevision.solde > b.av.prevision.solde) b = { dates, prix, av }; }
  return b.av.montant > 0 && b.av.prevision.solde > b.av.mensualite && o.tresorerie > b.av.apport + reserve && C.prendreBail(m, { lieu, emprunter: true, dates: b.dates, prix: b.prix, nom }).ok;
}
// Conduit un club : tous les deux mois, compare les nombres de soirs et les prix que propose l’interface, et garde la meilleure prévision.
function conduire(m, b, pas = 2) {
  const o = m.orgs.joueur, p = S.programme(m, b.lieu), h = o.historique.filter((x) => x.lieu === b.lieu).slice(-2); if (!p) { C.programmer(m, { lieu: b.lieu, dates: 8, prix: 8 }); garnir(m, b.lieu); return; }
  if (h.length > 1 && m.t % pas === 0) {
    const rivales = eco.offresRivales(m).map((x) => S.preparer(m, x)); let mieux = null;
    for (const dates of SOIRS) for (const prix of PRIX.slice(1).map((x) => Math.round(x * Math.max(1, m.national.prix * 0.9)))) {
      const essai = { ...p, dates, prix, com: m.tour.com }, r = S.prevoir(m, o, essai, rivales), v = eco.somme(eco.recettesProgramme(m, o, essai, r, 58)) + eco.somme(eco.chargesProgramme(m, o, essai)) + r.total * 0.8; if (!mieux || v > mieux.v) mieux = { v, prix, dates };
    }
    C.programmer(m, { lieu: b.lieu, dates: mieux.dates, prix: mieux.prix, jour: p.jour });
  }
  garnir(m, b.lieu);
  if (b.etat < 0.55) C.renover(m, b.lieu);
}

// Quand on refuse du monde toute l’année, on cherche plus grand, et l’on rend les anciennes clés.
function demenager(m, b) {
  const o = m.orgs.joueur, h = o.historique.filter((x) => x.lieu === b.lieu).slice(-8), grands = Object.keys(LIEUX).filter((l) => LIEUX[l].type === 'local' && LIEUX[l].places > LIEUX[b.lieu].places); if (h.length < 8 || h.filter((x) => x.remplissage > 0.9).length < 7) return;
  const ici = Math.max(...[10, 14, 18].map((dates) => eco.previsionBail(m, o, b.lieu, { dates, prix: S.programme(m, b.lieu)?.prix ?? 12 }).solde));
  for (const l of grands) for (const dates of [8, 12, 16]) for (const prix of [12, 16]) { if (S.locataire(m, l)) continue; const av = eco.avisBanque(m, o, l, { dates, prix }); if (av.montant && av.prevision.solde - av.mensualite > ici + 400 && o.tresorerie > av.apport + LIEUX[l].places * 90 * m.national.prix) { if (C.prendreBail(m, { lieu: l, emprunter: true, dates, prix, nom: LIEUX[l].places > 200 ? 'Le Grand Rire' : 'La Verrière' }).ok) { C.rendreBail(m, b.lieu); return; } } }
}

export const PROFILS = {
  absent: () => {},
  // Une petite association : deux soirées gratuites, un atelier par trimestre.
  gratuit: (m) => { com(m, 2); C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 0, jour: S.programme(m, 'bretzel')?.jour ?? S.joursLibres(m, 'bretzel', 2).at(-1) ?? 'jeudi', format: m.t % 3 ? 'plateau' : 'ouverte' }); garnir(m, 'bretzel'); if (m.t % 3 === 0) C.atelier(m); C.demanderSubvention(m); },
  // Un joueur sérieux : les bars d’abord, un petit club quand les chiffres suivent.
  batisseur: (m) => {
    com(m, 4); if (m.t % 2) C.atelier(m); C.demanderSubvention(m); const o = m.orgs.joueur;
    if (!o.baux.length) { const l = louer(m); if (l) garnir(m, l); ouvrir(m, 'mercerie', 'Le Premier Rire', 2500); }
    if (o.baux.length) for (const p of [...o.programmes]) if (!eco.estBail(o, p.lieu)) C.annuler(m, p.lieu); // un club demande tout son temps
    for (const b of o.baux) conduire(m, b);
  },
  // Le très bon joueur : il travaille avec les artistes, garde une scène ouverte, grandit quand la ville a grandi, entretient ses lieux.
  virtuose: (m) => {
    const o = m.orgs.joueur; com(m, 6); C.communiquer(m, 'radio'); C.recevoir(m); C.atelier(m); C.demanderSubvention(m);
    if (o.baux.length) { for (const p of [...o.programmes]) if (!eco.estBail(o, p.lieu) && p.lieu !== 'bretzel') C.annuler(m, p.lieu); if (!S.programme(m, 'bretzel') && S.joursLibres(m, 'bretzel').length) C.programmer(m, { lieu: 'bretzel', dates: 1, prix: 0, format: 'ouverte', jour: S.joursLibres(m, 'bretzel')[0] }); } else { const l = louer(m); if (l) garnir(m, l); }
    if (!o.baux.length) ouvrir(m, 'mercerie', 'Le Premier Rire', 2500) || ouvrir(m, 'atelier', 'Le Premier Rire', 6000);
    else if (m.t % 4 === 0) demenager(m, o.baux[0]);
    for (const b of [...o.baux].reverse()) conduire(m, b);
    for (const a of connus(m).slice(0, 14).sort((x, y) => art.potentielEstime(y)[1] - art.potentielEstime(x)[1]).slice(0, 4)) C.repeter(m, a.id);
  },
  // Trop vite, trop grand : un club dès le premier mois.
  presse: (m) => { com(m, 3); const o = m.orgs.joueur; if (!o.baux.length && m.t < 2) C.prendreBail(m, { lieu: 'atelier', emprunter: false, dates: 16, prix: 12, nom: 'Trop Tôt' }); for (const b of o.baux) garnir(m, b.lieu); if (!o.baux.length) { const l = louer(m); if (l) garnir(m, l); } },
};
export function simuler(profil, { graine = 1, mois = 120, tresorerie = 800, chaqueMois = null } = {}) {
  const m = S.nouveauMonde({ graine, tresorerie }); m.joueur.membres = 6; if (profil !== 'absent' && profil !== 'presse') C.fonderAssociation(m);
  S.ouvrirMois(m); for (let i = 0; i < mois; i++) { PROFILS[profil](m); const b = S.cloreMois(m, {}); chaqueMois?.(m, b); } return m;
}

if (process.argv[1].endsWith('decennies.mjs')) {
  const [, , profil = 'batisseur', graine = '1', ans = '20', cash = '800'] = process.argv, t0 = performance.now(), m = simuler(profil, { graine: +graine, mois: +ans * 12, tresorerie: +cash });
  console.table(bilanAnnuel(m).map((x) => ({ an: x.annee, culture: +x.culture.toFixed(1), national: +x.national.toFixed(0), spectateurs: x.spectateurs, miens: x.miens, solde: Math.round(x.solde), artistes: x.artistes, scenes: x.scenes, rang: x.rang })));
  for (const x of bilanAnnuel(m)) { console.log(`\n${x.annee}`); for (const f of S.recitAnnuel(m, x.annee)) console.log(`  ${dateTexte(f.t)} : ${f.texte}`); }
  const vus = m.artistes.filter((a) => a.rencontre).sort((a, b) => b.carriere.filter((c) => c.poids > 2).length - a.carriere.filter((c) => c.poids > 2).length).slice(0, 3); for (const a of vus) console.log(`\n${S.biographie(m, a).join(' ')}`);
  console.log(`\ntrésorerie ${Math.round(m.orgs.joueur.tresorerie)}  réputation ${m.orgs.joueur.reputation.toFixed(0)}  notoriété ${m.orgs.joueur.notoriete.toFixed(2)}  sauvegarde ${(S.serialiser(m).length / 1024).toFixed(0)} Ko  ${(performance.now() - t0).toFixed(0)} ms`);
}
