// Les bruits de la ville et de la salle : vent, eau, tram, oiseaux, cloches, marché de Noël, pas du joueur. Rien n’est enregistré.
// ambiance() est appelée quelques fois par seconde avec ce qui entoure le joueur ; elle règle tout en douceur.
import { CADENCE, vide, bruit, filtrer, mode, souffler, meler, adoucir, regler, boucler, tampon, cuisiner, entre, tirer, sortie, jouer, couleurMusique, etatSalle, murmure, rireAuLoin, reaction } from './son.js';

const borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** Une boucle en stéréo : la recette remplit chaque côté séparément, ce qui donne de la largeur. */
function* paire(duree, niveau, remplir) { const l = []; for (let c = 0; c < 2; c++) { const d = vide(duree); yield* remplir(d); const b = boucler(d); yield; l.push(regler(b, niveau)); yield; } return tampon(...l); }
/** Ajoute une couche de bruit filtré. filtres : [type, fréquence, netteté]. onde : volume au fil de la boucle, de 0 à 1. */
function* couche(d, gain, filtres, onde = null) {
  const s = bruit(d.length / CADENCE); yield; for (const f of filtres) { filtrer(s, ...f); yield; } const n = d.length;
  if (onde) for (let i = 0; i < n; i += 64) { const v = onde(i / n) * gain; for (let k = i; k < i + 64 && k < n; k++) d[k] += s[k] * v; } else for (let i = 0; i < n; i++) d[i] += s[i] * gain; yield;
}

// ---------- Boucles ----------
const BOUCLES = {
  vent: () => paire(8, 0.12, function* (d) { const a = entre(0, 6); yield* couche(d, 1, [['bande', 260, 0.7], ['bas', 700]], (x) => 0.7 + 0.3 * Math.sin(x * 12.6 + a)); yield* couche(d, 0.5, [['bande', 620, 3], ['bas', 1400]], (x) => (0.5 + 0.5 * Math.sin(x * 18.8 + a * 2)) ** 2); }),
  rumeur: () => paire(6, 0.12, function* (d) { yield* couche(d, 1, [['bas', 210, 0.6], ['haut', 45]]); yield* couche(d, 0.12, [['bande', 480, 0.6], ['bas', 900]]); }),
  // L’eau : des centaines de bulles, chacune un petit « plic » accordé, sur un fond de mousse.
  fontaine: () => paire(5, 0.12, function* (d) { for (let i = 0; i < 1500; i++) { mode(d, entre(0, 4.95), 480 * 2 ** entre(0, 2.9), entre(0.012, 0.045), 0.5 * entre(0.15, 1) ** 2.5); if (i % 150 === 149) yield; } yield* couche(d, 0.022, [['haut', 900], ['bas', 5200]]); }),
  canal: () => paire(7, 0.1, function* (d) { for (let i = 0; i < 150; i++) { const t = entre(0, 6.9), v = Math.max(0, Math.sin(t * 2.7)) ** 2 + 0.1; mode(d, t, 230 * 2 ** entre(0, 2), entre(0.03, 0.09), 0.4 * v * entre(0.2, 1) ** 2); } yield* couche(d, 0.16, [['bas', 520], ['haut', 120]], (x) => 0.25 + 0.75 * Math.max(0, Math.sin(x * 18.85)) ** 2); }),
  pluie: () => paire(5, 0.12, function* (d) { for (let i = 0; i < 1400; i++) { const t = Math.floor(entre(0, 4.98) * CADENCE), a = entre(0.1, 1) ** 3; for (let k = 0; k < 40; k++) d[t + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / 7); if (i % 500 === 499) yield; } filtrer(d, 'bande', 3200, 0.4); yield* couche(d, 0.03, [['haut', 1200], ['bas', 7000]]); }),
  tram: () => paire(4, 0.12, function* (d) { yield* couche(d, 1.1, [['bande', 95, 0.9]]); yield* couche(d, 0.35, [['bande', 310, 1.1]]); yield* couche(d, 0.035, [['haut', 1800], ['bas', 4200]]); for (const [f, a] of [[212, 0.05], [424, 0.035], [848, 0.012]]) { for (let i = 0, p = entre(0, 6); i < d.length; i++) d[i] += Math.sin(p + i * f * 6.2832 / CADENCE) * a; yield; } }),
};
// ---------- Bruits isolés ----------
/** Un son sifflé qui glisse d’une hauteur à l’autre : la base de tous les oiseaux. */
function siffler(d, t, duree, f0, f1, force, { harmo = 0.12, bosse = 0, tremble = 0 } = {}) { const i0 = Math.floor(t * CADENCE), n = Math.floor(duree * CADENCE); let p = 0; for (let i = 0; i < n && i0 + i < d.length; i++) { const x = i / n, f = f0 + (f1 - f0) * x + bosse * Math.sin(Math.PI * x); p += f * 6.2832 / CADENCE; d[i0 + i] += (Math.sin(p) + harmo * Math.sin(2 * p)) * force * Math.sin(Math.PI * x) ** 0.8 * (tremble ? 0.7 + 0.3 * Math.sin(x * duree * tremble * 6.2832) : 1); } }
const NOEL = [[72, 0.5], [77, 0.75], [77, 0.25], [77, 1.5], [79, 0.5], [81, 0.75], [81, 0.25], [81, 1.5], [81, 0.5], [79, 0.5], [81, 0.5], [82, 1], [76, 1], [79, 1], [77, 1.5]]; // « Mon beau sapin », air traditionnel
const BRUITS = {
  moineau: [4, 0.09, () => { const d = vide(1.1); let t = 0.01; for (let i = 0, n = Math.round(entre(2, 6)), f = entre(3300, 4300); i < n; i++) { siffler(d, t, entre(0.05, 0.09), f * entre(0.95, 1.05), f * entre(0.8, 0.95), entre(0.5, 1), { bosse: entre(300, 900), harmo: 0.25 }); t += entre(0.11, 0.24); } return d; }],
  merle: [4, 0.09, () => { const d = vide(2.6); let t = 0.02, f = entre(1700, 2300); for (let i = 0, n = Math.round(entre(4, 7)); i < n; i++) { const g = entre(1550, 2750), l = entre(0.12, 0.3); siffler(d, t, l, f, g, entre(0.6, 1), { harmo: 0.06, bosse: entre(-250, 250) }); f = g; t += l + entre(0.02, 0.1); } for (let i = 0; i < 4; i++) { siffler(d, t, 0.05, entre(3500, 4600), entre(3300, 4800), 0.16); t += 0.07; } return d; }],
  mesange: [2, 0.08, () => { const d = vide(1.5), f = entre(3300, 3700); for (let i = 0; i < 4; i++) { siffler(d, 0.01 + i * 0.34, 0.12, f * 1.27, f * 1.25, 0.8); siffler(d, 0.16 + i * 0.34, 0.14, f, f * 0.98, 1); } return d; }],
  pigeon: [2, 0.1, () => { const d = vide(2), f = entre(400, 460); for (const [t, l, k] of [[0.02, 0.28, 0.95], [0.38, 0.62, 1.12], [1.08, 0.34, 1], [1.5, 0.3, 0.94]]) siffler(d, t, l, f * k, f * k * 0.93, 0.8, { bosse: 40, tremble: 24, harmo: 0.18 }); return d; }],
  corneille: [2, 0.09, function* () { const d = vide(1.6); for (let i = 0; i < 3; i++) { const s = vide(0.27); for (let h = 1; h < 8; h++) { siffler(s, 0, 0.26, 500 * h, 440 * h, 0.5 / h ** 0.5, { bosse: 60 * h, harmo: 0 }); if (h % 3 === 0) yield; } const b = bruit(0.27); for (let k = 0; k < s.length; k++) s[k] *= 0.6 + 0.6 * b[k]; meler(d, filtrer(s, 'bande', 1300, 0.7), 0.01 + i * entre(0.42, 0.5), 1); } return d; }],
  cigogne: [2, 0.11, () => { const d = vide(2.6); let t = 0.02; for (let i = 0; t < 2.4; i++) { const a = 0.35 + 0.65 * Math.sin(Math.PI * t / 2.5); mode(d, t, entre(820, 900), 0.03, 0.6 * a); mode(d, t, entre(1650, 1800), 0.018, 0.4 * a); souffler(d, t, 0.008, 2600, 0.9, 0.35 * a, { monte: 0.0005 }); t += 1 / (7 + 6 * Math.min(1, t / 1.4)) * entre(0.94, 1.06); } return d; }],
  temple: [1, 0.12, () => { const d = vide(5); for (const [k, t, a] of [[0.5, 6, 0.3], [1, 4.2, 0.4], [1.19, 3.2, 0.34], [1.5, 2, 0.16], [2, 2.4, 0.3], [2.52, 1.2, 0.12], [3.01, 0.9, 0.1], [4.1, 0.45, 0.06]]) for (const b of [1, 1.0015]) mode(d, 0.002, 294 * k * b, t, a / 2); return adoucir(d, 0.002, 1.2); }],
  grelots: [2, 0.05, () => { const d = vide(0.9); for (let i = 0; i < 26; i++) { const t = entre(0, 0.6); for (const f of [4300, 5900, 7400]) mode(d, t, f * entre(0.96, 1.05), 0.1, 0.16 * entre(0.3, 1)); } return d; }],
  sapin: [1, 0.08, () => { const d = vide(8.6); let t = 0.02; for (const [n, l] of NOEL) { const f = 440 * 2 ** ((n - 69) / 12); mode(d, t, f, 1.1, 0.5); mode(d, t, f * 3.01, 0.35, 0.1); mode(d, t, f * 5.8, 0.09, 0.05); t += l * 0.58 * entre(0.98, 1.02); } return adoucir(d, 0.002, 0.5); }],
  // Les pas : le talon, puis la pointe. La matière fait tout le reste.
  pave: [5, 0.07, () => { const d = vide(0.2), t = entre(0.05, 0.07); for (const [q, a] of [[0.001, 1], [t, 0.42]]) { mode(d, q, entre(170, 200), 0.05, 0.5 * a); mode(d, q, entre(880, 1050), 0.022, 0.3 * a); mode(d, q, entre(1900, 2300), 0.012, 0.16 * a); souffler(d, q, 0.022, 1900, 0.6, 0.42 * a, { monte: 0.0012 }); } souffler(d, t + 0.01, 0.07, 3400, 0.6, 0.12, { monte: 0.02 }); return d; }],
  herbe: [4, 0.07, () => { const d = vide(0.26); mode(d, 0.001, 92, 0.07, 0.4); grains(d, 34, 0.17, 2600, 0.5); return souffler(d, 0.005, 0.17, 2900, 0.5, 0.35, { monte: 0.04 }); }],
  sable: [4, 0.07, () => { const d = vide(0.26); mode(d, 0.001, 110, 0.05, 0.3); return grains(d, 90, 0.18, 3000, 1); }],
  bois: [4, 0.11, () => { const d = vide(0.26), k = entre(0.94, 1.06), t = entre(0.05, 0.07); for (const [q, a] of [[0.001, 1], [t, 0.5]]) { mode(d, q, 104 * k, 0.14, 0.6 * a); mode(d, q, 236 * k, 0.08, 0.34 * a); mode(d, q, 431 * k, 0.05, 0.16 * a); souffler(d, q, 0.014, 1300, 0.7, 0.3 * a, { monte: 0.0008 }); } return d; }],
  neige: [4, 0.07, () => { const d = vide(0.32); mode(d, 0.001, 96, 0.05, 0.25); return grains(d, 150, 0.24, 1500, 0.8); }],
};
/** De tout petits chocs serrés : gravier, brins d’herbe, neige tassée. */
function grains(d, combien, duree, f, force) { const g = vide(duree + 0.02); for (let i = 0; i < combien; i++) { const x = Math.random() ** 1.3, q = Math.floor(x * duree * CADENCE), a = entre(0.1, 1) ** 2 * Math.sin(Math.PI * Math.min(1, x + 0.12)); for (let k = 0; k < 50 && q + k < g.length; k++) g[q + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / 11); } filtrer(g, 'bande', f, 0.6); meler(d, g, 0, force * 2); return d; }

const boucles = {}, bruits = {}; let pretes = false;
/** Prépare les bruits de la ville en mémoire, par petites tranches. */
export function preparerAmbiance() {
  if (pretes) return; pretes = true; const un = (nom) => function* () { const [n, niveau, f] = BRUITS[nom]; bruits[nom] = []; for (let i = 0; i < n; i++) { let d = f(); if (d.next) d = yield* d; bruits[nom].push(tampon(adoucir(regler(d, niveau), 0.001, 0.02))); yield; } };
  for (const nom of ['pave', 'herbe', 'sable', 'bois', 'neige']) cuisiner(un(nom)); for (const nom in BOUCLES) cuisiner(function* () { boucles[nom] = yield* BOUCLES[nom](); }); for (const nom in BRUITS) if (!bruits[nom] && !['pave', 'herbe', 'sable', 'bois', 'neige'].includes(nom)) cuisiner(un(nom));
}

// ---------- Réglage en continu ----------
let E = null; // l’état des nappes, attaché à une sortie
const neuf = (M) => ({ M, nappes: {}, dans: {}, heure: null, minute: null, rafale: 0.5, tramV: 0, jeu: null });
/** Une nappe monte et descend sans à-coup ; éteinte depuis quatre secondes, elle est arrêtée et débranchée. */
function nappe(nom, son, niveau, { voile = 0, vitesse = 1, pan = 0, vers = E.M.ambiance, reverb = 0 } = {}) {
  const t = E.M.ctx.currentTime; let n = E.nappes[nom]; if (n && (n.vivant.fini || !E.M.actifs.has(n.vivant))) { delete E.nappes[nom]; n = null; } // coupée par taire()
  if (niveau < 0.002) { if (n) { if (n.vise > 0) { n.vise = 0; n.gain.setTargetAtTime(0, t, 0.7); n.vide = t; } else if (t - n.vide > 4) { n.source.stop(); delete E.nappes[nom]; } } return; }
  if (!n) { if (!son) return; const vivant = jouer(E.M, son, { t, gain: 0, vitesse, pan, voile, vers, reverb, boucle: true }); n = E.nappes[nom] = { vivant, source: vivant.source, gain: vivant.gain, vise: 0, vitesse }; }
  if (Math.abs(niveau - n.vise) > 0.04 * niveau) { n.vise = niveau; n.gain.setTargetAtTime(niveau, t, 0.5); } if (Math.abs(vitesse - n.vitesse) > 0.015) { n.vitesse = vitesse; n.source.playbackRate.setTargetAtTime(vitesse, t, 0.25); }
}
/** Vrai quand le moment est venu ; le suivant est tiré au sort autour de « ecart » secondes. */
function moment(nom, ecart) { const t = E.M.ctx.currentTime; if (!Number.isFinite(ecart)) { delete E.dans[nom]; return false; } const q = E.dans[nom] ??= t + ecart * entre(0.2, 0.9); if (t < q) return false; E.dans[nom] = t + ecart * entre(0.5, 1.5); return true; }
const isole = (nom, o) => { const l = bruits[nom]; if (l?.length) jouer(E.M, tirer(l), { vers: E.M.ambiance, vitesse: entre(0.95, 1.05), ...o, t: E.M.ctx.currentTime + (o.apres ?? 0) }); };
const pres = (d, portee) => (d === undefined || d === null ? 0 : 1 / (1 + (d / portee) ** 2)); // l’affaiblissement avec la distance, en mètres
const QUARTIERS = { centre: { oiseaux: 0.8, rumeur: 1.15, vent: 0.7 }, fonderie: { oiseaux: 0.7, rumeur: 1, vent: 1 }, rebberg: { oiseaux: 1.7, rumeur: 0.6, vent: 1.15 }, dornach: { oiseaux: 1.2, rumeur: 0.75, vent: 1 }, coteaux: { oiseaux: 0.8, rumeur: 0.9, vent: 1.2 }, bourtzwiller: { oiseaux: 1, rumeur: 0.85, vent: 1.1 } };
const COULEUR_DES_OISEAUX = [['corneille', 0.5], ['moineau', 0.5], ['mesange', 0.8], ['merle', 1], ['merle', 1], ['merle', 1], ['merle', 0.9], ['moineau', 0.8], ['moineau', 0.7], ['corneille', 0.5], ['corneille', 0.5], ['corneille', 0.4]]; // l’oiseau du mois, en plus des moineaux

/**
 * minute : depuis minuit. mois : 0 à 11. quartier : « centre », « fonderie »… culture : 0 à 100. foule : passants à moins de vingt mètres.
 * tram : { distance, vitesse, gene, cote } (cote : -1 à gauche, 1 à droite). eau : { fontaine, canal }, en mètres. pluie : 0 à 1. dansUneSalle : vrai pendant une soirée.
 */
export function ambiance({ minute = 720, mois = 5, quartier = 'centre', culture = 0, foule = 0, tram = null, eau = null, pluie = 0, dansUneSalle = false } = {}) {
  preparerAmbiance(); const M = sortie(); if (!M) return; if (E?.M !== M) E = neuf(M); couleurMusique({ minute, mois, dansUneSalle });
  const t = M.ctx.currentTime, dehors = dansUneSalle ? 0 : 1, Q = QUARTIERS[quartier] ?? QUARTIERS.centre, h = minute / 60, coucher = 19.1 + 2.1 * Math.cos((mois - 5.5) / 12 * 6.283), nuit = borne((h - coucher + 0.7) / 1.4), hiver = [11, 0, 1].includes(mois), noel = mois === 11 && quartier === 'centre' ? dehors : 0;
  if (moment('rafale', 5)) E.rafale = entre(0.15, 1);
  nappe('vent', boucles.vent, dehors * Q.vent * (0.07 + (hiver ? 0.17 : mois === 9 || mois === 10 || mois === 2 ? 0.12 : 0.03)) * (0.35 + 0.85 * E.rafale));
  nappe('rumeur', boucles.rumeur, dansUneSalle ? 0.03 : Q.rumeur * (0.13 - 0.06 * nuit)); nappe('pluie', boucles.pluie, dehors * 0.5 * borne(pluie), { voile: 6000 });
  nappe('fontaine', boucles.fontaine, dehors * (hiver ? 0.6 : 1) * 0.55 * pres(eau?.fontaine, 6), { voile: 5200 }); nappe('canal', boucles.canal, dehors * 0.42 * pres(eau?.canal, 8));
  // Le tram : il roule, chante un peu, et sonne quand il repart ou quand le joueur traîne sur les rails.
  const v = tram?.vitesse ?? 0, proche = pres(tram?.distance, 9), cote = borne(tram?.cote ?? 0, -0.8, 0.8); nappe('tram', boucles.tram, dehors * 1.1 * proche * borne(v / 8), { vitesse: 0.62 + 0.05 * v });
  if (dehors && tram && tram.distance < 45 && t > (E.dans.gong ?? 0) && ((v > 0.8 && E.tramV <= 0.8) || tram.gene)) { E.dans.gong = t + (tram.gene ? 2.2 : 9); jouer(M, gong(), { t, vers: M.ambiance, gain: 1.3 * pres(tram.distance, 20), pan: cote, reverb: 0.4, voile: 3800 }); } E.tramV = v;
  // Les voix : passants, marché de Noël, ou le public qui papote avant la soirée et se tait quand quelqu’un prend le micro.
  const S = etatSalle(), voix = dansUneSalle ? (S.enScene ? 0.03 : 0.5 * borne((S.public || 30) / 60, 0.15, 1) ** 0.4) : (0.22 * borne(foule / 12) + noel * 0.26) * (1 - 0.4 * nuit); nappe(dansUneSalle ? 'public' : 'voix', murmure(), voix, { voile: dansUneSalle ? 2400 : 1500, reverb: dansUneSalle ? 0.5 : 0.2 }); nappe(dansUneSalle ? 'voix' : 'public', null, 0);
  if (dansUneSalle) { if (moment('verre', S.enScene ? 38 : 5) && (S.places || 50) < 130) reaction('verre', 0, S.enScene ? 0.3 : 0.55); if (moment('toux', S.enScene ? 45 : 30)) reaction(tirer(['toux', 'chaise']), 0, 0.4); E.heure = null; return; }
  // Oiseaux : beaucoup au printemps et le matin, presque plus en hiver, aucun la nuit.
  const chant = [0.15, 0.3, 0.8, 1.2, 1.3, 1, 0.7, 0.5, 0.45, 0.3, 0.2, 0.12][mois] * Q.oiseaux * (1 - nuit) * (h < 12 ? 1.35 : 0.8) * (1 - 0.8 * pluie), loin = () => ({ gain: entre(0.12, 0.55), pan: entre(-0.85, 0.85), voile: entre(2600, 6500), reverb: 0.25 });
  if (moment('moineau', chant > 0.05 ? 5 / chant : Infinity)) isole('moineau', loin()); const [vedette, part] = COULEUR_DES_OISEAUX[mois]; if (moment('vedette', chant > 0.05 ? 13 / (chant * part + 0.3) : Infinity)) isole(vedette, loin());
  if (moment('pigeon', quartier === 'centre' && nuit < 0.3 ? 32 : Infinity)) isole('pigeon', { ...loin(), gain: entre(0.12, 0.3), voile: 2400 }); if (moment('cigogne', mois >= 2 && mois <= 7 && nuit < 0.3 ? 75 : Infinity)) isole('cigogne', { gain: 0.45, pan: entre(-0.6, 0.6), voile: 2600, reverb: 0.6 });
  // Le temple : un coup chaque heure, douze à midi, et huit coups à vingt heures, l’heure des spectacles.
  const heure = Math.floor(h); if (E.heure !== null && heure !== E.heure && heure > E.heure) { const coups = heure === 12 ? 12 : heure === 20 ? 8 : 1; for (let i = 0; i < coups; i++) isole('temple', { apres: i * (coups > 1 ? 1.25 : 0), vitesse: 1, gain: (quartier === 'centre' ? 0.6 : 0.36) * (coups > 1 ? 0.65 : 1), pan: 0.15, voile: quartier === 'centre' ? 3200 : 1500, reverb: 0.5 }); } E.heure = heure;
  if (moment('grelots', noel ? 9 : Infinity)) isole('grelots', { gain: entre(0.15, 0.35), pan: entre(-0.7, 0.7), reverb: 0.3 }); if (moment('sapin', noel ? 26 : Infinity)) isole('sapin', { gain: 0.55, vitesse: 1, pan: -0.3, voile: 2600, reverb: 0.5 });
  // La ville qui rit : plus la culture est haute, plus on entend des salles au loin, surtout le soir.
  const gaite = borne((culture - 18) / 70) * (0.45 + 0.75 * nuit); if (moment('rires', gaite > 0.02 ? 14 + 32 * (1 - gaite) : Infinity)) rireAuLoin(0.35 + 0.65 * gaite, entre(-0.8, 0.8));
}
/** Tout se tait en douceur : écran titre, fondu entre deux journées. */
export function silence() { if (E && sortie() === E.M) for (const nom in E.nappes) nappe(nom, null, 0); }
let leGong = null; const gong = () => (leGong ??= (() => { const d = vide(1.5); for (const t of [0.004, 0.26]) for (const [f, l, a] of [[610, 0.9, 0.4], [1255, 0.55, 0.22], [1840, 0.35, 0.12], [2600, 0.2, 0.06]]) mode(d, t, f, l, a); return tampon(adoucir(regler(d, 0.1), 0.001, 0.2)); })());

let pied = 1, dernier = null;
/** Un pas du joueur. sol : « pave », « herbe », « sable », « bois » ou « neige ». course : vrai si l’on court. */
export function pas(sol = 'pave', course = false) {
  const M = sortie(), l = bruits[{ pavé: 'pave' }[sol] ?? sol] ?? bruits.pave; if (!M || !l?.length) return; let s = tirer(l); if (s === dernier && l.length > 1) s = l[(l.indexOf(s) + 1) % l.length]; dernier = s; pied = -pied;
  jouer(M, s, { gain: (course ? 0.48 : 0.34) * entre(0.8, 1.12), vitesse: (course ? 1.07 : 1) * entre(0.94, 1.05), pan: pied * 0.12, reverb: 0.12, voile: course ? 0 : 5200 });
}
export const atelierAmbiance = { boucles, bruits, BRUITS, etat: () => E && { nappes: Object.fromEntries(Object.entries(E.nappes).map(([k, n]) => [k, +n.vise.toFixed(3)])), moments: Object.keys(E.dans) } };
/** Le sol sous les pieds du joueur : l’allée de sable et la pelouse du square, la berge du canal, les pavés partout ailleurs. */
export function solEn(x, z, mois = 5) { const square = x < -38 && z < -38 && x > -78 && z > -78, allee = square && Math.abs(x - z) < 2.4, berge = z > 111; return square || berge ? ([11, 0, 1].includes(mois) ? 'neige' : allee ? 'sable' : 'herbe') : 'pave'; }
