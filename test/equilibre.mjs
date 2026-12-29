// Vérifie l’équilibre du moteur sur de nombreuses graines, sans affichage.
//   node test/equilibre.mjs [parties par profil] [-l : mesurer seulement]
import assert from 'node:assert/strict';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { simuler } from './decennies.mjs';
import * as S from '../src/sim/moteur.js';
import { MARCHE } from '../src/sim/params.js';

const PROFILS = { absent: {}, gratuit: {}, batisseur: {}, virtuose: {}, presse: { tresorerie: 60000 } }, ANS = 20;
const tri = (l) => [...l].filter((x) => x != null).sort((a, b) => a - b), quantile = (l, q) => { const t = tri(l); return t.length ? t[Math.min(t.length - 1, Math.floor(t.length * q))] : null; }, med = (l) => quantile(l, 0.5);
const an = (s, i) => s.slice(i, i + 12).reduce((a, b) => a + b, 0) / 12;

// Une partie résumée en quelques chiffres.
function mesurer(profil, graine) {
  const vies = new Map(); let faillites = 0; const rangs = {}, premiers = {}; let trois = null;
  const m = simuler(profil, { graine, mois: ANS * 12, ...PROFILS[profil], chaqueMois: (m, b) => {
    if (b.faillite) faillites++;
    for (const o of Object.values(m.orgs)) if (o.id[0] === 'o') { const v = vies.get(o.id) ?? { type: o.type, profil: o.profil, debut: o.creation }; v.fin = o.ferme ? o.fin : null; vies.set(o.id, v); }
    if (m.rang <= 3 && trois === null) trois = b.t; rangs[b.t] = m.rang; if (b.soirees.length && premiers[b.t] === undefined) premiers[b.t] = b.soirees.reduce((s, x) => s + x.total, 0);
  } }), s = m.series, dit = (re) => m.chronique.find((c) => c.poids === 3 && re.test(c.texte));
  return {
    'public trim. 1': s.miens.slice(0, 3).reduce((a, b) => a + b, 0), 'trim. 2': s.miens.slice(3, 6).reduce((a, b) => a + b, 0), 'trim. 3': s.miens.slice(6, 9).reduce((a, b) => a + b, 0), 'trim. 4': s.miens.slice(9, 12).reduce((a, b) => a + b, 0),
    'culture 2 ans': s.culture[24], 'culture 5 ans': s.culture[60], 'culture 10 ans': s.culture[120], 'culture 20 ans': s.culture[239],
    'spectateurs/mois 10 ans': an(s.spectateurs, 114), 'spectateurs/mois 20 ans': an(s.spectateurs, 228), 'miens/mois 10 ans': an(s.miens, 114),
    'caisse 5 ans': s.tresorerie[59], 'caisse 10 ans': s.tresorerie[119], 'caisse 20 ans': s.tresorerie[239], 'solde/mois 15 ans': an(s.solde, 174),
    artistes: s.artistes[239], 'rang 20 ans': s.rang[239], 'mois du top 3': trois, 'scènes 10 ans': an(s.scenes, 114), 'scènes 20 ans': an(s.scenes, 228),
    'ouverture (mois)': dit(/ouvre ses portes/)?.t ?? null, faillites, stars: m.artistes.filter((x) => x.origine === 'Mulhouse' && x.fut != null).length, vies: [...vies.values()].map((v) => ({ ...v, duree: (v.fin ?? m.t) - v.debut })),
  };
}
if (!isMainThread) { parentPort.on('message', ({ profil, graine }) => parentPort.postMessage({ profil, r: mesurer(profil, graine) })); }
else {
  // Les parties sont indépendantes : une file d’attente, et la moitié des cœurs pour laisser vivre la machine.
  const N = +(process.argv.find((x) => /^\d+$/.test(x)) ?? 24), fils = Math.max(2, Math.min(7, Math.floor(availableParallelism() * 0.6))), file = ['virtuose', 'batisseur', 'presse', 'gratuit', 'absent'].flatMap((profil) => Array.from({ length: N }, (_, i) => ({ profil, graine: (i + 1) * 977 }))), brut = Object.fromEntries(Object.keys(PROFILS).map((p) => [p, []])), t0 = performance.now();
  await Promise.all(Array.from({ length: fils }, () => new Promise((ok, ko) => { const w = new Worker(new URL(import.meta.url)), suivant = () => { const t = file.shift(); if (t) w.postMessage(t); else { w.terminate(); ok(); } }; w.on('message', ({ profil, r }) => { brut[profil].push(r); suivant(); }); w.on('error', ko); suivant(); })));

  const res = {}, cles = Object.keys(brut.absent[0]).filter((k) => k !== 'vies');
  for (const p in PROFILS) res[p] = Object.fromEntries(cles.map((k) => [k, k === 'faillites' ? brut[p].filter((x) => x.faillites).length : k === 'stars' ? brut[p].reduce((s, x) => s + x.stars, 0) / N : med(brut[p].map((x) => x[k]))]));
  console.table(Object.fromEntries(cles.map((k) => [k, Object.fromEntries(Object.entries(res).map(([p, r]) => [p, typeof r[k] === 'number' ? Math.round(r[k] * 10) / 10 : r[k]]))])));
  const plage = (p, k) => `${Math.round(quantile(brut[p].map((x) => x[k]), 0.1))} à ${Math.round(quantile(brut[p].map((x) => x[k]), 0.9))}`;
  console.log(`Culture sans joueur à 20 ans : ${plage('absent', 'culture 20 ans')}. Caisse à 20 ans, bâtisseur : ${plage('batisseur', 'caisse 20 ans')} €, virtuose : ${plage('virtuose', 'caisse 20 ans')} €. Top 3, virtuose : ${brut.virtuose.filter((x) => x['mois du top 3'] !== null).length} sur ${N}, entre ${plage('virtuose', 'mois du top 3')} mois.`);

  // Durée de vie des rivaux. Ceux qui vivent encore à la fin comptent aussi (Kaplan-Meier), sinon la médiane mentirait.
  const vies = Object.values(brut).flat().flatMap((x) => x.vies), survie = (l) => { let s = 1; const parDuree = tri([...new Set(l.filter((v) => v.fin != null).map((v) => v.duree))]); for (const d of parDuree) { s *= 1 - l.filter((v) => v.fin != null && v.duree === d).length / l.filter((v) => v.duree >= d).length; if (s <= 0.5) return d; } return null; }, part = (l, f) => (l.length ? Math.round(100 * l.filter(f).length / l.length) : null);
  const clubs = vies.filter((v) => v.type === 'club'), mur = clubs.filter((v) => ANS * 12 - v.debut >= 96), bilan = {};
  for (const [nom, l] of [['clubs', clubs], ...['comptable', 'puriste', 'requin', 'reveur'].map((p) => [`  ${p}`, clubs.filter((v) => v.profil === p)]), ['bars', vies.filter((v) => v.type === 'bar')], ['associations', vies.filter((v) => v.type === 'asso')]]) bilan[nom] = { nés: l.length, 'vie médiane (mois)': survie(l), 'morts avant 1 an (%)': part(l.filter((v) => ANS * 12 - v.debut >= 12), (v) => v.fin != null && v.duree < 12), 'plus de 8 ans (%)': part(l.filter((v) => ANS * 12 - v.debut >= 96), (v) => v.duree >= 96) };
  console.table(bilan); console.log(`${((performance.now() - t0) / 1000).toFixed(0)} s sur ${fils} fils.`);

  if (!process.argv.includes('-l')) {
    const verifier = [], doit = (ok, texte) => verifier.push([ok, texte]), R = res, entre = (v, a, b) => v >= a && v <= b;
    doit(entre(R.absent['culture 20 ans'], 15, 35), 'sans joueur, la ville reste entre 15 et 35 de culture'); doit(quantile(brut.absent.map((x) => x['culture 20 ans']), 0.9) <= 42, 'même les graines favorables ne remplacent pas le joueur'); doit(R.absent['rang 20 ans'] >= 10, 'sans joueur, Mulhouse n’est pas une ville de l’humour');
    doit(R.gratuit['culture 10 ans'] > R.absent['culture 10 ans'] * 1.3, 'des soirées gratuites développent la culture'); doit(R.gratuit.faillites <= N * 0.1, 'une association gratuite est viable'); doit(entre(R.gratuit['caisse 20 ans'], 0, 45000), 'une association gratuite n’est pas une rente');
    doit(entre(R.batisseur['ouverture (mois)'], 12, 24), 'un joueur sérieux ouvre un petit club entre le 12e et le 24e mois'); { const saison = (t) => [0, 1, 2].reduce((s, k) => s + MARCHE.saison[(8 + t * 3 + k) % 12], 0) / 3, q = ['public trim. 1', 'trim. 2', 'trim. 3', 'trim. 4'].map((k, i) => R.batisseur[k] / saison(i)); doit(q.every((x, i) => !i || x > q[i - 1]), 'le public grandit chaque trimestre la première année, à saison égale (l’été vide les salles)'); }
    doit(R.batisseur.faillites <= N * 0.35, 'bâtir patiemment est viable'); doit(entre(R.batisseur['caisse 20 ans'], 8000, 220000), 'vingt ans de bonne gestion : confortable, pas infini'); doit(quantile(brut.virtuose.map((x) => x['caisse 20 ans']), 0.9) < 700000, 'même la réussite éclatante a une limite');
    doit(R.virtuose['culture 20 ans'] < 90 && R.batisseur['culture 20 ans'] < 85, 'la ville ne sature pas'); doit(entre(R.virtuose['mois du top 3'] ?? 999, 144, 240), 'le top 3 demande 12 à 20 ans de très bon travail'); doit(R.batisseur['mois du top 3'] === null || R.batisseur['mois du top 3'] > R.virtuose['mois du top 3'], 'le bâtisseur y arrive plus tard que le virtuose');
    doit(R.presse.faillites >= N * 0.6, 'ouvrir sans public mène souvent à la faillite'); doit(entre(R.virtuose.stars, 0.5, 5), 'une grande scène révèle quelques têtes d’affiche');
    doit(clubs.length >= N, 'des clubs rivaux naissent'); doit(entre(survie(clubs) ?? 999, 36, 72), 'un club rival vit de 3 à 6 ans en médiane'); doit(part(clubs.filter((v) => ANS * 12 - v.debut >= 12), (v) => v.fin != null && v.duree < 12) >= 5, 'certains échouent vite'); doit(part(mur, (v) => v.duree >= 96) >= 10, 'quelques institutions durent'); doit(R.batisseur['scènes 10 ans'] >= 2, 'le joueur n’est pas seul en ville');
    const a = simuler('batisseur', { graine: 42, mois: 60 }), b = simuler('batisseur', { graine: 42, mois: 60 }); doit(S.serialiser(a) === S.serialiser(b), 'même graine, même histoire');
    for (const [ok, t] of verifier) console.log(`  ${ok ? 'ok   ' : 'RATÉ '} ${t}`); assert(verifier.every(([ok]) => ok), 'équilibre rompu'); console.log('Équilibre : OK');
  }
}
