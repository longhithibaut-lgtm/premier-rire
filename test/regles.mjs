// Règles précises du moteur : chaque test ferme une faille constatée ou garantit un contrat avec l’interface.
// Rapide (quelques secondes). Les grands équilibres se vérifient dans equilibre.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import * as S from '../src/sim/moteur.js';
import * as evt from '../src/sim/evenements.js';
import * as inst from '../src/sim/institutions.js';
import { LIEUX, VERSION } from '../src/sim/params.js';
import { PROFILS, com } from './decennies.mjs';
import { METIERS } from './joueurs.mjs';
const { art, eco, pop, spectacles: spec, commandes: C } = S;

const tests = [], test = (nom, faire) => tests.push([nom, faire]);
const depart = (graine, tresorerie = 800, asso = true) => {
  const m = S.nouveauMonde({ graine, tresorerie }); m.joueur.membres = 6;
  if (asso) C.fonderAssociation(m);
  S.ouvrirMois(m); return m;
};
const connaitre = (m) => { for (const a of m.artistes) if (art.enVille(a)) a.rencontre = true; };
// Garnit une affiche avec les meilleurs artistes libres.
const garnir = (m, lieu, n = 4) => {
  connaitre(m); const p = S.programme(m, lieu); if (!p || p.format === 'ouverte') return;
  for (const a of [...m.artistes].sort((x, y) => art.niveau(y) - art.niveau(x))) { if (p.plateau.length >= n) break; C.inviter(m, lieu, a.id); }
};
const jouer = (m, mois, faire) => { let b; for (let i = 0; i < mois; i++) { faire(m, i); b = S.cloreMois(m, {}); } return b; };
const ouvertes = (lieux, dates) => (m) => { for (const lieu of lieux) if (!S.programme(m, lieu)) C.programmer(m, { lieu, dates, prix: 0, format: 'ouverte', jour: 'jeudi' }); };
// Cherche un nombre invalide n’importe où dans le monde.
const invalide = (x, chemin = 'm') => {
  if (typeof x === 'number') return Number.isFinite(x) ? null : chemin;
  if (x && typeof x === 'object') for (const k in x) { const r = invalide(x[k], `${chemin}.${k}`); if (r) return r; }
  return null;
};

// ---------- A. Failles ----------
test('A1. Des ateliers sans soirée ne rapportent pas de subventions à vie', () => {
  const m = depart(977); let recu = 0;
  jouer(m, 480, (m, i) => { C.atelier(m); C.demanderSubvention(m); if (!i) C.programmer(m, { lieu: 'bretzel', dates: 1, prix: 0, format: 'ouverte' }); });
  recu = m.orgs.joueur.tresorerie; assert(recu < 15000, `${Math.round(recu)} € reçus en quarante ans sans jouer`);
});
test('A1. La mairie ne finance pas une caisse pleine', () => {
  const m = depart(5); jouer(m, 14, (m) => { com(m, 3); if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 0 }); garnir(m, 'bretzel'); });
  m.orgs.joueur.tresorerie = 1000; const modeste = inst.evaluerSubvention(m, m.orgs.joueur);
  m.orgs.joueur.tresorerie = 150000; const riche = inst.evaluerSubvention(m, m.orgs.joueur);
  assert(modeste >= 500, `aide trop faible pour une petite association : ${modeste}`); assert(riche < modeste * 0.35, `${riche} contre ${modeste}`);
});
test('A2. Seize scènes ouvertes gratuites par mois ne sont pas une rente', () => {
  for (const g of [977, 1954, 2931]) {
    const m = depart(g); jouer(m, 240, ouvertes(['bretzel', 'potiers', 'triangle', 'hangar'], 4));
    assert(m.orgs.joueur.tresorerie < 25000, `graine ${g} : ${Math.round(m.orgs.joueur.tresorerie)} €`);
  }
});
test('A2. La qualité d’une scène ouverte dépend des amateurs disponibles', () => {
  const sat = (lieux, dates) => { let s = 0, n = 0; for (const g of [3, 8, 21, 34]) { const m = depart(g, 5000); jouer(m, 48, (m, i) => { ouvertes(lieux, dates)(m); m._b = i; }); const h = m.orgs.joueur.historique.slice(-12); s += h.reduce((a, x) => a + x.satisfaction, 0); n += h.length; } return s / n; };
  const peu = sat(['bretzel'], 1), trop = sat(['bretzel', 'potiers', 'triangle', 'hangar'], 4); assert(peu > trop + 4, `une date ${peu.toFixed(0)}, seize dates ${trop.toFixed(0)}`);
});
test('A2. Chaque date coûte quelque chose', () => {
  const m = depart(4); C.programmer(m, { lieu: 'bretzel', dates: 1, prix: 0, format: 'ouverte' }); const un = eco.somme(eco.chargesProgramme(m, m.orgs.joueur, S.programme(m, 'bretzel')));
  C.programmer(m, { lieu: 'bretzel', dates: 4, prix: 0, format: 'ouverte' }); const quatre = eco.somme(eco.chargesProgramme(m, m.orgs.joueur, S.programme(m, 'bretzel')));
  assert(un < 0 && quatre < un * 2, `${un} puis ${quatre}`);
});
test('A3. Restaurer ne change jamais l’histoire', () => {
  for (const g of [1, 42, 977, 5, 8]) for (const moment of ['ouvert', 'programmé', 'joué']) {
    const m = depart(g); jouer(m, 26, PROFILS.batisseur);
    if (moment !== 'ouvert') PROFILS.batisseur(m); if (moment === 'joué') S.jouerSoirees(m);
    const n = S.restaurer(S.serialiser(m)); assert.equal(S.serialiser(n), S.serialiser(m));
    for (let i = 0; i < 36; i++) {
      if (i || moment === 'ouvert') { PROFILS.batisseur(m); PROFILS.batisseur(n); } else if (moment === 'programmé') { C.communiquer(m, 'radio'); C.communiquer(n, 'radio'); }
      const a = S.cloreMois(m, {}), b = S.cloreMois(n, {}); assert.equal(JSON.stringify(b), JSON.stringify(a), `graine ${g}, ${moment}, bilan du mois +${i + 1}`);
      assert.equal(S.serialiser(n), S.serialiser(m), `graine ${g}, ${moment}, monde au mois +${i + 1}`);
    }
  }
});
test('A7. Dans une petite salle courue, le prix finit par vider les chaises', () => {
  const m = depart(977); jouer(m, 150, PROFILS.gratuit); const o = m.orgs.joueur, pl = m.artistes.filter(art.enVille).sort((a, b) => art.niveau(b) - art.niveau(a)).slice(0, 4).map((a) => a.id);
  const vend = (prix) => S.prevoir(m, o, { lieu: 'hangar', dates: 4, prix, jour: 'vendredi', format: 'plateau', plateau: pl, com: m.tour.com }, eco.offresRivales(m)).total;
  const [zero, dix, trente, soixante] = [0, 10, 30, 60].map(vend); assert(trente < zero * 0.7, `0 € : ${zero}, 30 € : ${trente}`); assert(dix > trente && soixante < trente * 0.4, `${dix}, ${trente}, ${soixante}`);
});
test('A7. Au début, cinq euros ne font pas fuir la moitié du public', () => {
  let libre = 0, cinq = 0;
  for (const g of [2, 6, 11, 19]) { const m = depart(g); jouer(m, 2, (m) => { com(m, 3); if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 0 }); garnir(m, 'bretzel'); }); com(m, 3);
    const pl = m.artistes.filter(art.enVille).slice(0, 4).map((a) => a.id), vend = (prix) => S.prevoir(m, m.orgs.joueur, { lieu: 'bretzel', dates: 2, prix, jour: 'vendredi', format: 'plateau', plateau: pl, com: m.tour.com }, []).total; libre += vend(0); cinq += vend(5); }
  assert(cinq > libre * 0.6 && cinq < libre * 0.95, `${libre} gratuits, ${cinq} à 5 €`);
});
test('A8. Un contrat d’agent est un pari, pas un gouffre', () => {
  let perdants = 0, beaux = 0, total = 0, cout = 0, rendu = 0;
  for (let g = 1; g <= 10; g++) {
    const m = depart(g * 31, 20000), suivi = new Map();
    for (let i = 0; i < 240; i++) {
      PROFILS.batisseur(m); m.orgs.joueur.tresorerie = Math.max(m.orgs.joueur.tresorerie, 8000);
      for (const a of m.artistes) if (art.enVille(a) && !a.contrat && a.vu >= 2 && art.niveau(a) > 47 && art.potentielEstime(a)[1] > 74 && m.artistes.filter((x) => x.contrat?.org === 'joueur').length < 3) { const r = C.signer(m, a.id, { mensualite: Math.ceil(art.exigence(m, a) * 1.3 / 10) * 10, part: 0.2 }); if (r.ok) suivi.set(a.nom, suivi.get(a.nom) ?? { cout: 0, rendu: 0 }); }
      // Une offre de rachat sérieuse s’accepte : elle fait partie du pari.
      const e = S.evenementCourant(m); if (e?.id === 'rachat') { const x = suivi.get(art.trouver(m, e.artistes[0]).nom); if (x) x.rendu -= e.choix[0].cout; C.trancher(m, 0); }
      for (const [n, v] of S.cloreMois(m, {}).lignes) { const x = suivi.get(n.split(', ')[1]); if (!x) continue; if (n.startsWith('Contrat')) x.cout -= v; else x.rendu += v; }
    }
    for (const x of suivi.values()) if (x.cout > 0) { total++; cout += x.cout; rendu += x.rendu; if (x.rendu < x.cout) perdants++; if (x.rendu > x.cout * 3) beaux++; }
  }
  const part = perdants / total; assert(total > 30, `${total} contrats`); assert(part > 0.5 && part < 0.92, `${Math.round(part * 100)} % de perdants sur ${total}`); assert(beaux >= 2, `${beaux} contrats superbes`); assert(rendu > cout * 0.35 && rendu < cout * 3, `coût ${Math.round(cout)}, rendu ${Math.round(rendu)}`);
});
test('A8. Même en devinant tous les talents, un agent ne devient pas une rente', () => {
  let net = 0; for (const g of [1, 2, 6]) { const m = depart(g, 20000); for (let i = 0; i < 240; i++) { PROFILS.gratuit(m); m.orgs.joueur.tresorerie = Math.max(m.orgs.joueur.tresorerie, 8000);
    for (const a of m.artistes) if (art.enVille(a) && !a.contrat && a.potentiel >= 75) { a.lienJoueur = Math.max(a.lienJoueur, 0.12); C.signer(m, a.id, { mensualite: Math.ceil(art.exigence(m, a, 0.3) * 1.5 / 10) * 10, part: 0.3 }); }
    for (const [n, v] of S.cloreMois(m, {}).lignes) if (/^(Contrat|Commission),/.test(n)) net += v; } }
  assert(net / 3 < 250000, `${Math.round(net / 3)} € de bénéfice moyen en vingt ans`);
});
test('A2. Une petite scène ouverte bien annoncée est viable', () => {
  let fin = 0, faillites = 0; for (const g of [3, 8, 21, 34]) { const m = depart(g); for (let i = 0; i < 120; i++) { com(m, 1); C.demanderSubvention(m); if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 1, prix: 0, format: 'ouverte', jour: S.joursLibres(m, 'bretzel')[0] ?? 'jeudi' }); if (S.cloreMois(m, {}).faillite) faillites++; } fin += m.orgs.joueur.tresorerie / 4; }
  assert.equal(faillites, 0); assert(fin > 800 && fin < 25000, `${Math.round(fin)} € après dix ans`);
});
test('A9. Une date par mois ne chasse pas les rivaux de toute la ville', () => {
  let vus = 0; for (const g of [3, 12, 40]) { const m = depart(g, 5000); m.orgs.joueur.tresorerie = 1e6; for (const s of m.population) { s.conn = 0.7; s.int = 0.35; }
    jouer(m, 120, (m) => { m.orgs.joueur.tresorerie = 1e6; ouvertes(['bretzel', 'potiers', 'triangle', 'hangar', 'tisserands'], 1)(m); vus = Math.max(vus, Object.values(m.orgs).filter((o) => o.id[0] === 'o' && o.type !== 'club' && o.programmes.length).length); }); }
  assert(vus > 0, 'aucun petit organisateur n’a trouvé un soir libre');
});
test('A9. Deux organisateurs ne jouent jamais plus de dates que la salle n’a de soirs', () => {
  const m = depart(7, 50000); jouer(m, 200, (m) => { PROFILS.gratuit(m);
    const occ = {}; for (const o of Object.values(m.orgs)) if (!o.ferme) for (const p of o.programmes) if (LIEUX[p.lieu].type !== 'local') occ[`${p.lieu}/${p.jour}`] = (occ[`${p.lieu}/${p.jour}`] ?? 0) + p.dates;
    for (const k in occ) assert(occ[k] <= 4, `${k} : ${occ[k]} dates le même jour de la semaine`); });
});
test('A10. L’historique ne compte rien deux fois', () => {
  const m = depart(3, 5000); for (const l of ['bretzel', 'potiers', 'triangle']) C.programmer(m, { lieu: l, dates: 2, prix: 5 });
  const b = S.cloreMois(m, {}), h = m.orgs.joueur.historique; assert.equal(h.length, 3); assert.equal(Math.round(h.reduce((s, x) => s + x.solde, 0)), Math.round(b.solde));
});
test('A11. Les commandes refusent les valeurs absurdes', () => {
  const m = depart(3, 5000);
  for (const x of [{ dates: 0 }, { dates: -2 }, { dates: 1.5 }, { dates: NaN }, { prix: -5 }, { prix: NaN }, { prix: Infinity }, { jour: 'lundi' }, { format: 'opéra' }, { lieu: 'lune' }]) { const r = C.programmer(m, { lieu: 'bretzel', dates: 1, prix: 0, ...x }); assert.equal(r.ok, false, JSON.stringify(x)); assert(r.motif); }
  const a = m.artistes[0]; a.lienJoueur = 0.5; for (const x of [{ part: -1 }, { part: 0 }, { part: 2 }, { mois: 1200 }, { mois: 0 }, { mensualite: NaN }, { mensualite: -50 }]) { const r = C.signer(m, a.id, { mensualite: 5000, part: 0.2, ...x }); assert.equal(r.ok, false, JSON.stringify(x)); }
  assert.equal(C.payer(m, 'x', -100).ok, false); assert.equal(C.payer(m, 'x', NaN).ok, false); assert.equal(C.inviter(m, 'bretzel', 'a999').ok, false);
  S.cloreMois(m, { bretzel: NaN }); assert.equal(invalide(m), null);
});
test('A11. La démographie, la forme récente et les références ont un effet', () => {
  const m = depart(9), n = S.restaurer(S.serialiser(m)); n.demographie = 0.3; const jeunes = (w) => w.population.filter((s) => s.a === 0).reduce((s, x) => s + x.n, 0);
  for (let i = 0; i < 24; i++) { pop.vieillir(m); pop.vieillir(n); } assert(jeunes(n) > jeunes(m) * 1.01, 'démographie sans effet');
  const a = m.artistes[0]; a.dernieres = [80, 82, 84]; const haut = art.forme(a); a.dernieres = [20, 22, 18]; assert(haut > art.forme(a), 'dernières prestations sans effet');
  jouer(m, 60, PROFILS.batisseur); for (const c of m.chronique) if (c.ref) assert(art.trouver(m, c.ref) || c.ref[0] === 'o' || !m.artistes.some((x) => c.texte.includes(x.nom)), `référence perdue : ${c.texte}`);
});
test('A11. La faillite ne remet pas les dettes à zéro', () => {
  const m = depart(12, 60000, false); C.prendreBail(m, { lieu: 'mercerie', emprunter: false, dates: 12, prix: 30, nom: 'Trop Tôt' }); m.orgs.joueur.prets.push({ mensualite: 400, reste: 60, lieu: 'mercerie' }); m.orgs.joueur.tresorerie = -9000;
  let b; for (let i = 0; i < 6 && !b?.faillite; i++) { m.orgs.joueur.tresorerie = Math.min(m.orgs.joueur.tresorerie, -9000); b = S.cloreMois(m, {}); }
  const o = m.orgs.joueur; assert(b.faillite); assert.equal(o.baux.length, 0); assert(o.ardoise > 3000, `ardoise ${o.ardoise}`); assert.equal(eco.avisBanque(m, o, 'mercerie', { dates: 8, prix: 8 }).montant, 0, 'la banque prête encore');
  // On peut s’en relever : la saisie ne provoque pas une nouvelle faillite.
  let f = 0; for (let i = 0; i < 36; i++) { com(m, 3); if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 0 }); garnir(m, 'bretzel', 3); if (S.cloreMois(m, {}).faillite) f++; } assert(f <= 1, `${f} nouvelles faillites`);
});
test('A11. Migrations : l’ancienne version 2 se charge, les autres sont refusées proprement', () => {
  assert(VERSION > 2); const v2 = readFileSync(new URL('./sauvegarde-v2.json', import.meta.url), 'utf8'), m = S.restaurer(v2); assert.equal(m.version, VERSION); assert.equal(invalide(m), null);
  jouer(m, 60, PROFILS.batisseur); assert.equal(invalide(m), null); for (const a of m.artistes.filter((x) => x.rencontre)) assert(S.biographie(m, a).length);
  assert.throws(() => S.restaurer('{"version":1}'), /ancienne/); assert.throws(() => S.restaurer(`{"version":${VERSION + 1}}`), /récente/); assert.throws(() => S.restaurer('bonjour'), /illisible/); assert.throws(() => S.restaurer('{"a":1}'), /illisible/);
});

// ---------- Contrat avec l’interface ----------
test('C1. La prévision de club tient compte des artistes et donne un seuil', () => {
  const m = depart(42); jouer(m, 18, PROFILS.batisseur); connaitre(m); const o = m.orgs.joueur, sans = eco.previsionBail(m, o, 'mercerie', { dates: 8, prix: 10 });
  assert(sans.haut > 8, `prévision absurde : ${sans.bas} à ${sans.haut}`); assert(sans.seuil === null || (Number.isInteger(sans.seuil) && sans.seuil >= 1 && sans.seuil <= 60), `seuil ${sans.seuil}`);
  assert.equal(eco.previsionBail(m, o, 'mercerie', { dates: 4, prix: 1 }).seuil, null, 'à 1 € l’entrée, quatre soirs ne payent pas un loyer'); assert('seuil' in eco.avisBanque(m, o, 'mercerie', { dates: 8, prix: 10 }));
  const debut = depart(42); connaitre(debut); const av = eco.avisBanque(debut, debut.orgs.joueur, 'cinema', { dates: 12, prix: 10 }); assert(av.prevision.solde < -3000 && av.motifs.length, 'le club prématuré doit inquiéter');
});
test('C2. Chaque soirée s’explique', () => {
  const m = depart(5); let vus = 0;
  jouer(m, 40, (m, i) => { com(m, 4); if (i % 3 === 0) C.communiquer(m, 'radio'); if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 2, prix: i % 2 ? 6 : 0 }); garnir(m, 'bretzel'); const b0 = S.cloreMois(m, { bretzel: i % 2 ? 9 : 0 });
    for (const s of b0.soirees) for (const k of ['venue', 'rire']) { const l = s.causes[k]; assert(l.length <= 3); for (const c of l) { vus++; assert(typeof c.texte === 'string' && c.texte.length > 5 && c.texte.length < 140 && !/undefined|NaN|\{/.test(c.texte), c.texte); assert(Number.isFinite(c.effet) && c.effet !== 0); } for (let j = 1; j < l.length; j++) assert(Math.abs(l[j].effet) <= Math.abs(l[j - 1].effet)); } });
  assert(vus > 80, `${vus} causes`);
});
test('C2. Les causes affichées tiennent dans la salle et dans le public réel', () => {
  let vus = 0;
  for (const g of [5, 9, 42]) { const m = depart(g, 4000); jouer(m, 30, (m, i) => { com(m, i % 5); if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 2, prix: [0, 5, 12][i % 3] }); garnir(m, 'bretzel');
    for (const s of S.cloreMois(m, {}).soirees) { const total = (l, signe) => l.filter((c) => c.effet * signe > 0 && !/à la porte/.test(c.texte)).reduce((a, c) => a + Math.abs(c.effet), 0), { venue, rire } = s.causes; vus += venue.length;
      assert(total(venue, 1) <= s.parDate, `${total(venue, 1)} venus expliqués pour ${s.parDate} présents`); assert(total(venue, -1) <= s.places - s.parDate, `${total(venue, -1)} absents expliqués pour ${s.places - s.parDate} chaises vides`); for (const c of venue) assert(Math.abs(c.effet) <= s.places);
      assert(total(rire, 1) <= s.satisfaction && total(rire, -1) <= 100 - s.satisfaction); } }); }
  assert(vus > 100, `${vus} causes`);
});
test('C8. Rencontrer, rapprocher et promettre passent par des commandes bornées', () => {
  const m = depart(8, 3000), a = m.artistes[0]; assert.deepEqual(C.rencontrer(m, a.id), { ok: true, nouveau: true }); assert.equal(C.rencontrer(m, a.id).nouveau, false); assert(a.rencontre); assert.equal(C.rencontrer(m, 'a999').ok, false);
  for (let i = 0; i < 50; i++) C.rapprocher(m, a.id, { lien: 5, moral: 0 }); assert(a.lienJoueur <= 0.21, `lien ${a.lienJoueur}`); const avant = a.lienJoueur; assert(C.rapprocher(m, a.id, { lien: -9 }).ok); assert(a.lienJoueur >= Math.max(0, avant - 0.26) && a.lienJoueur < avant);
  assert.equal(C.rapprocher(m, a.id, { lien: NaN }).ok, false); assert.equal(C.rapprocher(m, 'a999', { lien: 0.1 }).ok, false); assert(a.moral <= 1);
  const r = C.promettre(m, a.id); assert.deepEqual(r, { ok: true, avant: m.t + 4 }); assert.equal(C.promettre(m, a.id).ok, false); assert.equal(S.promesses(m)[0].id, a.id); const b = m.artistes[1]; b.ville = 'Paris'; assert.equal(C.promettre(m, b.id).ok, false);
});
test('C3. refairePlateau réinvite la dernière affiche', () => {
  const m = depart(8, 3000); assert.equal(C.refairePlateau(m, 'bretzel').ok, false); C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 5, jour: 'jeudi' }); garnir(m, 'bretzel', 3); const ids = [...S.programme(m, 'bretzel').plateau]; S.cloreMois(m, {});
  assert.deepEqual(m.orgs.joueur.memoire.bretzel, { plateau: ids, dates: 2, prix: 5, jour: 'jeudi', format: 'plateau' }); C.annuler(m, 'bretzel'); C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 5 }); art.trouver(m, ids[0]).ville = 'Paris';
  const r = C.refairePlateau(m, 'bretzel'); assert(r.ok); assert.deepEqual([...r.invites, ...r.absents.map((x) => x.id)].sort(), [...ids].sort()); assert(r.absents.find((x) => x.id === ids[0]).motif); assert.deepEqual(S.programme(m, 'bretzel').plateau, r.invites);
});
test('C4. La reconduction est annoncée et motivée', () => {
  const m = depart(8, 3000); C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 0 }); garnir(m, 'bretzel'); let b = S.cloreMois(m, {}); assert(b.reconduits.includes('bretzel'), 'un premier mois doit être reconduit'); assert(S.programme(m, 'bretzel'));
  for (let i = 0; i < 6 && b.reconduits.length; i++) { m.orgs.joueur.notoriete = 0; for (const s of m.population) { s.fid = {}; s.int = 0.01; } C.programmer(m, { lieu: 'bretzel', dates: 4, prix: 40 }); b = S.cloreMois(m, {}); }
  assert.equal(b.reconduits.length, 0); assert.equal(b.nonReconduits[0].lieu, 'bretzel'); assert(b.nonReconduits[0].motif.length > 10); assert(!S.programme(m, 'bretzel'));
});
test('C6. Personne ne parle à contre-âge ni à contre-genre', () => {
  for (let g = 1; g < 12; g++) { const m = depart(g * 7); jouer(m, 60, () => {}); for (let i = 0; i < 60; i++) art.creerArtiste(m);
    for (const a of m.artistes) { const ans = Math.floor((a.arrivee - a.naissance) / 12); if (/ans que|enterré|maris|femmes|petits-enfants|retraite/.test(a.bio)) assert(ans >= 40, `${ans} ans : ${a.bio}`); if (/deux maris|mon mari/.test(a.bio)) assert(a.femme, a.bio); if (/deux femmes|ma femme/.test(a.bio)) assert(!a.femme, a.bio); } }
});
test('C7. Biographies et récits annuels', () => {
  const m = depart(42); jouer(m, 120, PROFILS.batisseur); const avant = S.serialiser(m); let n = 0;
  for (const a of m.artistes) if (a.rencontre) { const b = S.biographie(m, a); n++; assert(Array.isArray(b) && b.length >= 2 && b.length <= 9, `${b.length} phrases`); for (const p of b) assert(/^[A-ZÀÂÉÈÊÎÔÇŒ«0-9]/.test(p) && /[.!?»…]$/.test(p) && !/undefined|NaN|null|\{/.test(p), p); }
  assert(n > 5); let faits = 0; for (let an = 2016; an < 2025; an++) for (const f of S.recitAnnuel(m, an)) { faits++; assert(Number.isInteger(f.t) && f.texte && [1, 2, 3].includes(f.poids)); } assert(faits > 20, `${faits} faits en neuf ans`); assert.deepEqual(S.recitAnnuel(m, 1990), []);
  assert.equal(S.serialiser(m), avant, 'les récits doivent être des fonctions pures');
});

// ---------- B. Vies d’artistes ----------
test('B1. Quelqu’un de médiocre pendant deux ans peut exploser', () => {
  let eclos = 0, retombes = 0, partis = 0;
  for (let g = 1; g <= 16; g++) { const m = depart(g * 13), suivi = {};
    for (let i = 0; i < 144; i++) { PROFILS.gratuit(m); S.cloreMois(m, {}); for (const a of m.artistes) if (a.debut != null) { const s = (suivi[a.id] ??= { max: 0 }), n = art.niveau(a), mois = m.t - a.debut; if (mois === 24) s.deux = n; s.max = Math.max(s.max, n); s.fin = n; } }
    for (const s of Object.values(suivi)) if (s.deux) { partis++; if (s.deux < 45 && s.max > 64) eclos++; if (s.max > 55 && s.fin < s.max - 9) retombes++; } }
  assert(eclos >= 5, `${eclos} éclosions tardives sur ${partis} carrières`); assert(eclos < partis * 0.25, 'elles doivent rester rares'); assert(retombes >= 3, `${retombes} feux de paille`);
});
test('B1. Des textes signature naissent et ont un titre', () => {
  let n = 0; for (let g = 1; g <= 6; g++) { const m = depart(g * 17); jouer(m, 120, PROFILS.gratuit); n += m.artistes.filter((a) => a.signature || a.carriere.some((c) => /texte signature/.test(c.texte))).length; } assert(n >= 6, `${n} textes signature`);
});
test('B2. Chaque dilemme s’écrit sans trou et laisse une sortie gratuite', () => {
  assert(evt.EVENEMENTS.length >= 20, `${evt.EVENEMENTS.length} événements`); const vus = new Set();
  // Certaines histoires demandent un passé précis : on le leur donne.
  const loin = (m, a, genre) => { Object.assign(a, { ville: 'Paris', depart: m.t - 40, contrat: null, notoNat: 24, lienJoueur: 0.3, memoire: [{ t: m.t - 41, genre, detail: 'Hugo Klein' }] }); }, ici = (m) => m.artistes.find((a) => a.rencontre && art.enVille(a) && !a.contrat);
  const passes = {
    metteur: (m, a) => { enScene(m, a, { metteur: true }).entente = 0.1; }, desert: (m, a) => { enScene(m, a, { tourne: true }).desert = { ville: 'Nevers', n: 7 }; }, assassin: (m, a) => { enScene(m, a, { tourne: true }).critiques = [{ t: m.t, media: 'Radio Sillon', etoiles: 1, texte: 'Une heure. On a vérifié deux fois.' }]; },
    defection: (m) => { const f = enFete(m, 'place', 2); f.projet.defection = f.projet.tetes[0].id; }, orage: (m) => { enFete(m, 'place', 0); }, memesdates: (m) => { enFete(m, 'rues', 4).renommee = 30; }, benevoles: (m) => { enFete(m, 'rues', 3).equipe = 0.3; },
    ancien: (m, a) => { a.notoNat = 35; const f = enFete(m, 'rues', 4, 0); f.editions = [2019, 2020].map((an) => ({ an, t: m.t - 14, laureat: a.id, laureatNom: a.nom, note: 60, solde: 0 })); },
    aire: (m, a) => { enScene(m, a, { tourne: true }).fatigue = 0.7; }, rachatspectacle: (m, a) => { a.notoNat = 30; Object.assign(enScene(m, a, { tourne: true }), { renommee: 0.8, comptes: [{ t: m.t - 1, solde: 900, public: 400, dates: 7 }] }); },
    explication: (m, a) => { a.memoire.push({ t: m.t - 1, genre: 'promesse-trahie', detail: null }); }, unan: (m, a) => ({ a: a.id }), avaitraison: (m, a) => loin(m, a, 'decourage'), merci: (m, a) => { loin(m, a, 'cru'); }, retourfroid: (m, a) => loin(m, a, 'promesse-trahie'), retour: (m, a) => loin(m, a, 'beni'),
    travaux: (m) => { const b = m.orgs.joueur.baux[0]; if (b) b.etat = 0.4; }, adieu: (m, a) => { a.naissance = m.t - 64 * 12; a.passages = 30; a.vu = 5; a.dernierDilemme = -99; },
    rachat: (m, a) => { a.contrat = { org: 'joueur', mensualite: 200, part: 0.2, fin: m.t + 12 }; a.notoNat = 45; a.revenusExt = 3000; }, bide: (m, a) => { m.dernierBide = { t: m.t - 1, id: a.id, lieu: 'bretzel', qualite: 21 }; },
  };
  for (let g = 1; g <= 5; g++) { const base = depart(g * 19, 30000); jouer(base, 60 + g * 18, g % 3 ? PROFILS.batisseur : PROFILS.gratuit); base.orgs.joueur.tresorerie = 90000; const texte = S.serialiser(base);
    for (const e of evt.EVENEMENTS) for (let i = 0; ; i++) { const m = S.restaurer(texte); const a = ici(m), suite = a && passes[e.id]?.(m, a); if (!evt.declencher(m, e.id, suite?.a ? suite : null)) break; const c = S.evenementCourant(m); if (i >= c.choix.length) break; vus.add(e.id);
      for (const t of [c.titre, c.texte, ...c.choix.map((x) => x.t)]) assert(t && !/undefined|NaN|null|\{|\[object/.test(t), `${e.id} : ${t}`); assert(c.choix.at(-1).cout <= 0, `${e.id} : le dernier choix doit être gratuit`);
      const r = C.trancher(m, i); assert(r.ok, `${e.id}/${i} : ${r.motif}`); assert(r.texte && !/undefined|NaN|null|\{|\[object/.test(r.texte), `${e.id} : ${r.texte}`); assert.equal(S.evenementCourant(m), null); S.cloreMois(m, {}); assert.equal(invalide(m), null, `${e.id}/${i}`); } }
  const jamais = evt.EVENEMENTS.filter((e) => !vus.has(e.id)).map((e) => e.id); assert.equal(jamais.length, 0, `jamais déclenchés : ${jamais.join(', ')}`);
});
test('B2. Une promesse trahie laisse des traces, une promesse tenue aussi', () => {
  const essai = (tenir) => { const m = depart(21, 9000); jouer(m, 10, (m) => { com(m, 3); if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 0 }); garnir(m, 'bretzel'); }); assert(evt.declencher(m, 'promesse')); const id = m.tour.evenement.a; assert(C.trancher(m, 0).ok); assert.equal(S.promesses(m).length, 1); const a = art.trouver(m, id), avant = a.lienJoueur; a.perso.ambition = 0.1;
    for (let i = 0; i < 6 && S.promesses(m).length; i++) { if (!S.programme(m, 'bretzel')) C.programmer(m, { lieu: 'bretzel', dates: 2, prix: 0 }); for (const x of [...S.programme(m, 'bretzel').plateau]) C.retirer(m, 'bretzel', x); garnir(m, 'bretzel', 3); C.retirer(m, 'bretzel', id); if (tenir) C.inviter(m, 'bretzel', id); m.tour.evenement = null; S.cloreMois(m, {}); } return { m, a, avant }; };
  const oui = essai(true), non = essai(false); assert(oui.a.lienJoueur > non.a.lienJoueur + 0.15); assert(oui.a.memoire.some((x) => x.genre === 'promesse-tenue')); assert(non.a.memoire.some((x) => x.genre === 'promesse-trahie'));
  if (!S.programme(non.m, 'bretzel')) C.programmer(non.m, { lieu: 'bretzel', dates: 1, prix: 0 }); non.a.contrat = null; non.a.ville = 'Mulhouse'; C.retirer(non.m, 'bretzel', non.a.id); const r = C.inviter(non.m, 'bretzel', non.a.id); assert.equal(r.ok, false); assert(/promi|parole/.test(r.motif), r.motif);
});
test('B3. Les grandes dates d’un artiste rencontré ne s’effacent jamais', () => {
  const m = depart(42); const garde = new Map(); jouer(m, 360, (m) => { PROFILS.gratuit(m); for (const a of m.artistes) if (a.rencontre) for (const c of a.carriere) if (c.poids >= 2) garde.set(`${a.id}/${c.t}/${c.texte}`, 1); });
  for (const k of garde.keys()) { const [id, t] = k.split('/'), texte = k.slice(id.length + t.length + 2), a = art.trouver(m, id); assert(a, `artiste oublié : ${id}`); assert(a.carriere.some((c) => c.t === +t && c.texte === texte), k); }
});
test('Cinquante ans : ni nombre invalide, ni lenteur, ni sauvegarde trop lourde', () => {
  // On ne chronomètre que le moteur, pas les calculs du joueur automatique.
  const m = depart(977); let ms = 0; for (let i = 0; i < 600; i++) { PROFILS.batisseur(m); const t0 = performance.now(); S.cloreMois(m, {}); ms += performance.now() - t0; }
  const ko = S.serialiser(m).length / 1024; assert.equal(invalide(m), null); assert(ms / 600 < 30, `${(ms / 600).toFixed(1)} ms par mois`); assert(ko < 1000, `${Math.round(ko)} Ko`); if (process.env.DETAIL) console.log(`${(ms / 600).toFixed(1)} ms par mois, ${Math.round(ko)} Ko`);
});

// ---------- Producteur ----------
// Annonce un festival à tant de mois d’ici, en ignorant les délais.
function enFete(m, scene, dans, tetes = 1) {
  m.orgs.joueur.tresorerie = Math.max(m.orgs.joueur.tresorerie, 150000); m.festivals = m.festivals.filter((f) => f.org !== 'joueur'); let r, t = m.t + 8; for (; t < m.t + 15; t++) { const l = S.festivals.tetesPossibles(m, t); if (l.length < tetes) continue; r = C.annoncerFestival(m, { nom: 'Les Éclats', t, scene, jours: 2, prix: 10, tetes: l.filter((x) => !x.pays).slice(0, tetes).map((x) => x.id), jeunes: 4, partenaire: 'commercants', com: 'normal', mairie: true }); if (r.ok) break; }
  assert(r.ok, r.motif); const f = S.festivals.festivalDe(m, 'joueur'); f.projet.t = m.t + dans; return f;
}
// Met un artiste au travail sur une heure à lui, dans l’état voulu.
function enScene(m, a, { metteur = false, tourne = false, ...reglages } = {}) {
  Object.assign(a, { passages: Math.max(a.passages, 60), lienJoueur: 0.8, memoire: [], contrat: null, statut: a.statut === 'amateur' ? 'semi' : a.statut }); m.orgs.joueur.tresorerie = Math.max(m.orgs.joueur.tresorerie, 60000); m.orgs.joueur.interdit = undefined;
  const r = C.monterSpectacle(m, a.id, { titre: 'Essai', ecriture: 3, creation: 'modeste', metteur: metteur ? spec.metteursLibres(m)[0].profil : null, part: 0.7, ...reglages }); assert(r.ok, r.motif); const s = spec.spectacle(m, r.spectacle);
  if (tourne) { s.sommet = 62; s.qualite = 60; s.rodees = 14; s.dates = 40; s.phase = 'rodage'; const x = C.tourner(m, s.id, { jauge: 'cafe', dates: 4, prix: 12 }); assert(x.ok, x.motif); s.tournee.depuis = m.t - 5; } return s;
}
const scene = (graine, mois = 14) => { const m = depart(graine, 5000); jouer(m, mois, PROFILS.gratuit); connaitre(m); return [m, m.artistes.filter((a) => art.enVille(a) && a.passages > 5 && a.statut !== 'retraite').sort((x, y) => art.niveau(y) - art.niveau(x))[0]]; };
test('M1. Produire se refuse avec une raison, et jamais sur une valeur absurde', () => {
  const [m, a] = scene(11), bon = { titre: 'Rien de grave', ecriture: 3, creation: 'modeste', part: 0.5 }; a.lienJoueur = 0.9; a.passages = 30; m.orgs.joueur.tresorerie = 9000;
  for (const x of [{ titre: ' ' }, { ecriture: 0 }, { ecriture: 2.5 }, { creation: 'or' }, { part: 3 }, { part: NaN }, { part: 0.25 }, { metteur: 'inconnu' }]) { if (x.part === 0.25) a.notoNat = 40; const r = C.monterSpectacle(m, a.id, { ...bon, ...x }); assert.equal(r.ok, false, JSON.stringify(x)); assert(r.motif); a.notoNat = 0; }
  const b = m.artistes.find((x) => x !== a); b.lienJoueur = 0; b.perso.ambition = 0.2; b.passages = 0; b.memoire = []; b.ville = 'Mulhouse'; b.statut = 'semi'; b.contrat = null; assert(/cinq minutes/.test(C.monterSpectacle(m, b.id, bon).motif)); b.passages = 20; assert.equal(C.monterSpectacle(m, b.id, { ...bon, part: 0.4 }).ok, false, 'une inconnue ne confie pas une heure de sa vie');
  const r = C.monterSpectacle(m, a.id, bon); assert(r.ok, r.motif); assert.equal(C.monterSpectacle(m, a.id, bon).ok, false, 'un seul spectacle à la fois'); assert.equal(C.programmerSpectacle(m, { id: r.spectacle, lieu: 'bretzel', dates: 2, prix: 5 }).ok, false, 'le texte n’est pas écrit');
  const s = spec.spectacle(m, r.spectacle); jouer(m, 3, () => {}); assert.equal(s.phase, 'rodage'); for (const x of [{ jauge: 'lune' }, { dates: 3 }, { dates: 40 }, { prix: -1 }, { prix: NaN }]) assert.equal(C.tourner(m, s.id, { jauge: 'cafe', dates: 4, prix: 12, ...x }).ok, false, JSON.stringify(x)); assert.equal(C.capter(m, s.id).ok, false); assert.equal(invalide(m), null);
});
test('M1. Un spectacle mûrit devant des gens, pas devant des chaises', () => {
  const fin = (plein) => { const [m, a] = scene(977, 20), s = enScene(m, a); jouer(m, 3, () => {}); const q0 = s.qualite; assert(q0 < s.sommet * 0.8, 'le premier soir est un brouillon');
    jouer(m, 4, (m) => { if (!plein) { m.orgs.joueur.notoriete = 0; for (const x of m.population) { x.int = 0.01; x.fid = {}; } } else com(m, 6); for (const l of ['hangar', 'triangle', 'potiers', 'bretzel']) { if (S.programme(m, l) || spec.datesLocales(m, s.id)) continue; C.programmerSpectacle(m, { id: s.id, lieu: l, dates: 2, prix: 4, jour: S.joursLibres(m, l, 2)[0] ?? 'mardi' }); } }); return (s.qualite - q0) / (s.sommet - q0); };
  const plein = fin(true), vide = fin(false); assert(plein > vide * 1.15 && plein > 0.3, `${plein.toFixed(2)} contre ${vide.toFixed(2)}`);
});
test('M1. L’aperçu d’une tournée est honnête', () => {
  let dedans = 0, total = 0, ecart = 0; for (const g of [3, 8, 13, 21, 34]) { const [m, a] = scene(g, 30), s = enScene(m, a, { tourne: true }); a.notoNat = 6 + g / 2; for (let i = 0; i < 9 && s.phase === 'tournee'; i++) { m.orgs.joueur.tresorerie = 50000; const p = spec.previsionTournee(m, s, s.tournee), b = S.cloreMois(m, {}), x = b.spectacles.find((y) => y.id === s.id); if (!x?.dates) continue; total++; if (x.parDate >= p.bas - 1 && x.parDate <= p.haut + 1) dedans++; ecart += (x.parDate - p.parDate) / Math.max(1, p.parDate); assert(x.causes.length && x.causes.every((c) => Number.isFinite(c.effet) && c.texte.length < 140)); } }
  assert(total > 25, `${total} mois`); assert(dedans > total * 0.85, `${dedans} mois sur ${total} dans la fourchette`); assert(Math.abs(ecart / total) < 0.1, `biais ${(ecart / total).toFixed(2)}`);
});
test('M1. Ce que l’on fait d’un spectacle laisse un souvenir', () => {
  const fin = (faire) => { const [m, a] = scene(8, 24), s = enScene(m, a, { tourne: true }); faire(m, a, s); if (s.phase !== 'fini') C.arreterSpectacle(m, s.id); assert.equal(a.spectacle, null); assert(s.verdict); assert(spec.raisons(m, s).every((t) => t.length > 10 && !/undefined|NaN/.test(t))); return a.memoire.at(-1)?.genre; };
  assert.equal(fin((m, a, s) => Object.assign(s, { solde: 90000, gagne: 9000, pic: 0.9, dates: 90 })), 'exploite'); assert.equal(fin((m, a, s) => Object.assign(s, { solde: 9000, gagne: 29000, pic: 0.9, dates: 90 })), 'spectacle'); assert.equal(fin((m, a, s) => Object.assign(s, { solde: -9000, pic: 0.3, dates: 40 })), 'solidaire');
  const [m, a] = scene(8, 24), s = enScene(m, a); C.arreterSpectacle(m, s.id); assert.equal(a.memoire.at(-1).genre, 'lache');
});
test('M1. Recharger une production en plein mois ne change rien', () => {
  for (const g of [977, 4885]) { const m = depart(g, 12000); jouer(m, 44, METIERS.producteur); for (let i = 0; i < 60 && !S.spectacles.enProduction(m, 'joueur').length; i++) jouer(m, 1, METIERS.producteur); assert(m.spectacles.length, 'aucun spectacle'); for (const moment of ['ouvert', 'programmé', 'joué']) { if (moment !== 'ouvert') METIERS.producteur(m); if (moment === 'joué') S.jouerSoirees(m); const n = S.restaurer(S.serialiser(m)); for (let i = 0; i < 14; i++) { if (i || moment === 'ouvert') { METIERS.producteur(m); METIERS.producteur(n); } const a = S.cloreMois(m, {}), b = S.cloreMois(n, {}); assert.equal(JSON.stringify(b), JSON.stringify(a), `${moment}, mois +${i + 1}`); assert.equal(S.serialiser(n), S.serialiser(m)); } } }
});
test('M1. Une sauvegarde de la version 3, prise en plein mois, se charge et continue', () => {
  const m = S.restaurer(readFileSync(new URL('./sauvegarde-v3.json', import.meta.url), 'utf8')); assert.equal(m.version, VERSION); assert.equal(invalide(m), null); assert(m.tour.resultats, 'la soirée était commencée'); const b = S.cloreMois(m, {}); assert(b.soirees.length); jouer(m, 60, METIERS.producteur); assert.equal(invalide(m), null); assert(S.spectacles.enProduction(m).length || m.spectacles.length);
});

// ---------- Festival ----------
test('M2. Un petit festival tient dans 1 500 €, un grand non', () => {
  const m = depart(5, 5000); connaitre(m); const t = m.t + 9, base = { nom: 'Hopla', t, jours: 1, prix: 0, tetes: [], jeunes: 4, partenaire: 'commercants', com: 'normal', mairie: false }, petit = S.festivals.verifierFestival(m, { ...base, scene: 'square' }), grand = S.festivals.verifierFestival(m, { ...base, scene: 'parvis', jours: 3, com: 'large' });
  const a = S.festivals.previsionFestival(m, petit.p), b = S.festivals.previsionFestival(m, grand.p); assert(a.total > 900 && a.total <= 1700, `${a.total} €`); assert(b.total > 50000, `${b.total} €`); assert(a.solde > -1500 && b.solde < -30000, 'un inconnu ne remplit pas le parvis');
});
test('M2. Les commandes du festival refusent les valeurs absurdes, avec une raison', () => {
  const m = depart(5, 9000); connaitre(m); const bon = { nom: 'Hopla', t: m.t + 9, scene: 'square', jours: 1, prix: 0, tetes: [], jeunes: 4, partenaire: 'commercants', com: 'normal', mairie: true };
  for (const x of [{ nom: ' ' }, { t: m.t }, { t: m.t + 1 }, { t: m.t + 60 }, { t: NaN }, { t: m.t + 9.5 }, { scene: 'lune' }, { jours: 0 }, { jours: 2.5 }, { prix: -4 }, { prix: NaN }, { jeunes: 5 }, { jeunes: -4 }, { com: 'x' }, { partenaire: 'mafia' }, { tetes: ['t:Personne'] }, { tetes: 'rien' }, { tetes: ['a', 'a'] }]) { const r = C.annoncerFestival(m, { ...bon, ...x }); assert.equal(r.ok, false, JSON.stringify(x)); assert(r.motif); }
  assert.equal(C.annulerFestival(m).ok, false); assert.equal(C.programmer(m, { lieu: 'square', dates: 1, prix: 0 }).ok, false, 'le square n’est pas une salle'); const r = C.annoncerFestival(m, bon); assert(r.ok, r.motif); assert.equal(C.annoncerFestival(m, bon).ok, false, 'une édition à la fois');
  jouer(m, 10, () => {}); const f = S.festivals.festivalDe(m, 'joueur'); assert.equal(f.editions.length, 1); assert.equal(f.projet, null); assert.equal(invalide(m), null); const e = f.editions[0]; assert(e.public >= 0 && e.public <= 260 && e.note > 0 && e.note < 100);
});
test('M2. Le festival prend son public en ville, et laisse la ville un peu lasse', () => {
  let autres = [0, 0], lasse = [0, 0]; for (const g of [3, 9, 21]) for (const [k, avec] of [[0, false], [1, true]]) { const m = depart(g, 200000); jouer(m, 40, PROFILS.gratuit); let f = null; if (avec) { connaitre(m); f = enFete(m, 'place', 3); f.renommee = 60; f.projet.prix = 0; } while (m.t % 12 !== 9 || (f && f.projet && f.projet.t !== m.t)) { if (f?.projet && f.projet.t <= m.t && m.t % 12 !== 9) f.projet.t = m.t + 1; if (f?.projet && m.t % 12 === 9) f.projet.t = m.t; else jouer(m, 1, PROFILS.gratuit); } if (f) f.projet.t = m.t; const b = S.cloreMois(m, {}); autres[k] += m.marche.offres.filter((o) => o.org !== 'theatre').reduce((s, o) => s + o.total, 0); lasse[k] += pop.resumeQuartiers(m).reduce((s, q) => s + q.saturation, 0); if (avec) assert(b.festivals[0].causes.venue.length && b.festivals[0].causes.rire.length); }
  assert(lasse[1] > lasse[0] * 1.02, `lassitude ${lasse}`);
});
test('M2. La première édition peut être un four, la dixième une institution', () => {
  let premiers = [], dixiemes = []; for (let g = 1; g <= 6; g++) { const m = depart(g * 41, 6000); jouer(m, 168, METIERS.festivalier); const e = S.festivals.festivalDe(m, 'joueur')?.editions ?? []; if (e.length) premiers.push(e[0].renommee); if (e.length >= 10) dixiemes.push(e[9].renommee); }
  assert(premiers.length >= 5, `${premiers.length} festivals`); assert(Math.max(...premiers) < 15, `trop connu dès la première année : ${premiers}`); assert(dixiemes.length >= 3 && Math.max(...dixiemes) > Math.max(...premiers) * 2.2, `${premiers} puis ${dixiemes}`);
});
test('M2. Recharger pendant les préparatifs ou le soir même ne change rien', () => {
  for (const g of [977, 2931]) { const m = depart(g, 9000); for (let i = 0; i < 60 && !(S.festivals.festivalDe(m, 'joueur')?.projet?.t === m.t + 1); i++) jouer(m, 1, METIERS.festivalier); assert(S.festivals.festivalDe(m, 'joueur')?.projet); for (const moment of ['préparatifs', 'joué']) { if (moment === 'joué') S.jouerSoirees(m); const n = S.restaurer(S.serialiser(m)); for (let i = 0; i < 16; i++) { if (i) { METIERS.festivalier(m); METIERS.festivalier(n); } const a = S.cloreMois(m, {}), b = S.cloreMois(n, {}); assert.equal(JSON.stringify(b), JSON.stringify(a), `${moment}, mois +${i + 1}`); assert.equal(S.serialiser(n), S.serialiser(m)); } } }
});

// ---------- Lancement ----------
// Quatre fils se partagent les tests ; l’ordre d’affichage reste celui du fichier.
const filtre = process.argv[2], choisis = tests.map(([nom], i) => [nom, i]).filter(([nom]) => !filtre || nom.includes(filtre));
if (isMainThread) {
  const file = choisis.map(([, i]) => i), rendus = {}; const t0 = performance.now();
  await Promise.all(Array.from({ length: Math.min(4, file.length) }, () => new Promise((ok, ko) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }), suivant = () => { const i = file.shift(); if (i === undefined) { w.terminate(); ok(); } else w.postMessage(i); }; w.on('message', (r) => { rendus[r.i] = r; suivant(); }); w.on('error', ko); suivant(); })));
  let rates = 0; for (const [nom, i] of choisis) { const r = rendus[i]; if (r.erreur) { rates++; console.log(`  RATÉ  ${nom}\n        ${r.erreur}`); } else console.log(`  ok    ${nom} (${r.ms} ms)`); }
  console.log(`${rates ? `Règles : ${rates} ratés` : 'Règles : OK'} (${choisis.length} tests, ${((performance.now() - t0) / 1000).toFixed(0)} s)`); process.exitCode = rates ? 1 : 0;
} else parentPort.on('message', (i) => { const t0 = performance.now(); let erreur = null; try { tests[i][1](); } catch (e) { erreur = String(e.message).split('\n').slice(0, 3).join(' | ').slice(0, 300); } parentPort.postMessage({ i, erreur, ms: Math.round(performance.now() - t0) }); });
