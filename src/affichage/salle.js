// La soirée : une salle, un micro, un public qui réagit. Lit un résultat du moteur, ne décide rien.
// show : { lieu, places, public, chezSoi, passages: [{ nom, age, metier, femme, style, look, qualite }], dejaVu }, troupe : nom affiché en fond de scène.
// dejaVu (facultatif) : tableau lu et complété ici, « noir3 » pour une réplique, « i2 » pour un incident.
import * as THREE from 'three';
import { Geo, GeoImage, Planche, toile, texteAjuste, hasard, indienne, bouche } from './geo.js';
import { personne, anime } from './gens.js';
import * as son from './son.js';
import { SCENE, INCIDENTS } from '../interface/textes.js';

const zS = -4.6, zF = zS - 2.4; // centre de la scène, mur du fond
const cyl = (r1, r2, h, n = 8, ouvert = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, ouvert);
const boule = (r) => new THREE.IcosahedronGeometry(r, 1);

// ---------- Matières ----------
// Chaque texture couvre 4 mètres de mur ; « entier » : elle couvre toute la hauteur, sinon elle se répète.
const nuance = (x, couleur, r, ampleur = 0.28) => { const c = new THREE.Color(couleur), h = {}; c.getHSL(h); c.setHSL(h.h, h.s, h.l * (1 - ampleur / 2 + r() * ampleur)); x.fillStyle = `#${c.getHexString()}`; };
const MURS = {
  briques: (x, D) => { x.fillStyle = D.joint; x.fillRect(0, 0, 256, 256); const r = hasard(4); for (let i = 0; i < 16; i++) for (let j = -1; j < 8; j++) { nuance(x, D.mur, r); x.fillRect(j * 32 + (i % 2) * 16 + 1, i * 16 + 1, 30, 14); } },
  winstub: (x, D) => { const r = hasard(6); x.fillStyle = D.mur; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 16; i++) { nuance(x, D.joint, r, 0.3); x.fillRect(i * 16, 132, 15, 124); } x.fillStyle = '#3f2417'; x.fillRect(0, 124, 256, 10); x.fillRect(0, 244, 256, 12); x.fillRect(0, 0, 16, 132); x.fillRect(0, 0, 256, 10); },
  faience: (x, D) => { const r = hasard(8); x.fillStyle = D.mur; x.fillRect(0, 0, 256, 256); x.fillStyle = '#d9cfae'; x.fillRect(0, 116, 256, 140); for (let i = 0; i < 8; i++) for (let j = 0; j < 14; j++) { nuance(x, D.joint, r, 0.36); x.fillRect(j * 18.3 + 1, 124 + i * 16.5 + 1, 16.6, 14.8); } x.fillStyle = '#7a4a2a'; x.fillRect(0, 112, 256, 10); },
  beton: (x, D) => { const r = hasard(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { nuance(x, D.mur, r, 0.16); x.fillRect(j * 128, i * 86, 128, 86); x.fillStyle = D.joint; x.fillRect(j * 128, i * 86, 128, 2); x.fillRect(j * 128, i * 86, 2, 86); for (const [a, b] of [[14, 14], [112, 14], [14, 70], [112, 70]]) { x.beginPath(); x.arc(j * 128 + a, i * 86 + b, 2.6, 0, 7); x.fill(); } } },
  municipale: (x, D) => { const r = hasard(3); x.fillStyle = D.mur; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 32; i++) { nuance(x, D.joint, r, 0.22); x.fillRect(i * 8, 118, 6.4, 138); } x.fillStyle = '#5a3a2a'; x.fillRect(0, 112, 256, 6); x.fillStyle = 'rgba(0,0,0,.12)'; for (let j = 0; j < 2; j++) x.fillRect(j * 128, 0, 2, 112); },
  damas: (x, D) => { x.fillStyle = D.mur; x.fillRect(0, 0, 256, 256); x.fillStyle = D.joint; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const X = i * 32 + (j % 2) * 16, y = j * 32; x.beginPath(); x.ellipse(X, y, 6, 11, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(X, y + 14, 10, 3, 0, 0, 7); x.fill(); } x.strokeStyle = '#b98a3a'; x.lineWidth = 3; x.strokeRect(20, 14, 216, 150); x.fillStyle = '#5a1a24'; x.fillRect(0, 178, 256, 78); x.fillStyle = '#b98a3a'; x.fillRect(0, 174, 256, 5); x.strokeRect(20, 192, 216, 50); },
};
const SOLS = {
  planches: (x, D) => { const r = hasard(2); for (let i = 0; i < 16; i++) { const d = r() * 128; for (let j = -1; j < 2; j++) { nuance(x, D.sol, r, 0.3); x.fillRect(j * 170 + d, i * 16, 169, 15); } } },
  damier: (x, D) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? D.sol : D.sol2; x.fillRect(j * 32, i * 32, 32, 32); } },
  beton: (x, D) => { const r = hasard(5); x.fillStyle = D.sol; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { nuance(x, D.sol, r, 0.22); x.globalAlpha = 0.5; x.beginPath(); x.ellipse(r() * 256, r() * 256, 12 + r() * 36, 8 + r() * 20, r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, 256, 2); x.fillRect(0, 0, 2, 256); },
};

// ---------- Le nom de la troupe, à la manière du lieu ----------
const ENSEIGNES = {
  neon: { l: 5.2, h: 1.3, y: 3.05, dessin: (x, nom, D) => { x.shadowColor = D.neon; x.shadowBlur = 34; x.fillStyle = '#fff1f4'; for (let i = 0; i < 3; i++) texteAjuste(x, nom, 512, 128, 900, 130); } },
  ardoise: { l: 4, h: 1, y: 2.72, dessin: (x, nom) => { x.fillStyle = '#6b4428'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#26302c'; x.fillRect(18, 18, 988, 220); x.fillStyle = '#efe8d6'; texteAjuste(x, nom, 512, 112, 880, 104, 640); x.fillStyle = '#c9a25a'; texteAjuste(x, 'ce soir, ici même', 512, 202, 700, 40, 500); } },
  carreaux: { l: 4.4, h: 1.1, y: 2.9, dessin: (x, nom) => { const r = hasard(3); for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { nuance(x, '#d8d2bd', r, 0.12); x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } x.fillStyle = '#24476b'; texteAjuste(x, nom, 512, 132, 940, 118); } },
  bache: { l: 7.2, h: 3.5, y: 3.35, hauteur: 512, dessin: (x, nom) => { x.fillStyle = '#3a4152'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#4a5266'; for (let i = 0; i < 6; i++) x.fillRect(i * 172, 0, 3, 512); x.fillStyle = '#ffb347'; texteAjuste(x, nom.toUpperCase(), 512, 108, 960, 120); x.strokeStyle = '#ffb347'; x.lineWidth = 8; x.strokeRect(14, 14, 996, 484); } },
  calicot: { l: 6, h: 0.95, y: 3.5, dessin: (x, nom) => { x.fillStyle = '#ece4d2'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#c4264b'; x.fillRect(0, 12, 1024, 9); x.fillRect(0, 235, 1024, 9); texteAjuste(x, nom, 512, 134, 960, 150); } },
  cartouche: { l: 5.6, h: 1, y: 6.95, dessin: (x, nom) => { x.fillStyle = '#d9a441'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#5a1420'; x.fillRect(16, 16, 992, 224); x.fillStyle = '#ffd98a'; texteAjuste(x, nom, 512, 134, 900, 140); } },
};

// ---------- Les lieux ----------
// H hauteur sous plafond, hS hauteur de scène, lS largeur de scène, marge : place de plus sur les côtés. orne : le décor propre au lieu.
const DECORS = {
  // Winstub : poutres basses, bois, comptoir, bretzels et ardoise.
  bretzel: { H: 3.8, hS: 0.42, lS: 6, marge: 2.6, murs: 'winstub', entier: true, mur: '#c99a55', joint: '#7a4a28', sols: 'planches', sol: '#6b4228', plafond: '#4a3020', ciel: '#ffcf9a', accent: '#ff9d4a', enseigne: 'ardoise', siege: 'coeur', bois: '#8a5a32', orne({ d, b, H, L, P, zD, hS, flanc, bar, pl, gi }) {
    for (let z = zF + 1; z < zD; z += 2.3) d.boite(0, H - 0.3, z, L, 0.3, 0.26, '#3f2417');
    bar(1, zF + 6.5, 5.4, '#5a3420', '#a5703f', ['#3f6b4a', '#a5703f', '#c9a25a', '#7a2f33']);
    for (let z = zF + 4; z < zD - 1; z += 3.4) { flanc(-1, z); d.boite(0, 1.5, 0.04, 1.7, 1.5, 0.08, '#3f2417'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.plaque(-0.57 + i * 0.38, 1.72 + j * 0.34, 0.1, 0.33, 0.29, ['#8f7a34', '#5f7a3a', '#9a6a2a', '#6f8a4a'][(i * 3 + j * 5) % 4]); }
    const bretzel = (x, y, z, s) => { d.ajoute(new THREE.TorusGeometry(0.26 * s, 0.06 * s, 5, 10), '#b8692f', x, y, z); for (const k of [-1, 1]) d.ajoute(new THREE.TorusGeometry(0.13 * s, 0.05 * s, 5, 8), '#c97f3d', x + k * 0.12 * s, y - 0.06 * s, z + 0.03); };
    d.repere(); for (const [x, y] of [[-3.7, 2.3], [3.7, 2.3]]) { d.barre([x, H - 0.3, zF + 0.5], [x, y + 0.2, zF + 0.5], 0.015, '#2a1a14'); bretzel(x, y, zF + 0.5, 1.7); }
    for (const k of [-1, 1]) for (let i = 0; i < 2; i++) { d.ajoute(cyl(0.38, 0.38, 0.95, 10), '#7a4a28', k * (4.3 + i * 0.85), 0.48, zF + 0.75 + i * 0.3); for (const y of [0.18, 0.78]) d.ajoute(cyl(0.395, 0.395, 0.07, 10, true), '#2f2a2a', k * (4.3 + i * 0.85), y, zF + 0.75 + i * 0.3); }
    for (let i = 0; i < 9; i++) d.boite(-2.65 + i * 0.66, 0.02, zS + 1.83, 0.6, hS - 0.06, 0.06, i % 2 ? '#8a3a2a' : '#a5703f'); // caisses de bière sous la scène
    const vichy = pl.image(256, 128, (x) => { x.fillStyle = '#efe4d0'; x.fillRect(0, 0, 256, 128); x.fillStyle = 'rgba(178,40,60,.55)'; for (let i = 0; i < 16; i += 2) { x.fillRect(i * 16, 0, 16, 128); x.fillRect(0, i * 16, 256, 16); } }); for (const k of [-1, 1]) gi.pose(vichy, k * 2.95, 1.75, zF + 0.1, 1.2, 2.5);
    for (let i = 0; i <= 14; i++) { const t = i / 14; b.ajoute(boule(0.055), '#ffc46a', -3.7 + 7.4 * t, H - 0.36 - Math.sin(t * Math.PI) * 0.28, zF + 0.55); }
  } },
  // Café : poêle en faïence, étagères de poteries, plantes et suspensions de terre cuite.
  potiers: { H: 4.4, hS: 0.4, lS: 6, marge: 2, murs: 'faience', entier: true, mur: '#a9b58e', joint: '#3f7a68', sols: 'damier', sol: '#a5553a', sol2: '#c9a583', plafond: '#5a5a44', ciel: '#d9e0b8', accent: '#ffb27a', enseigne: 'carreaux', siege: 'bistrot', bois: '#3f5a4a', orne({ d, b, H, L, zD, flanc, rnd }) {
    const TERRES = ['#b8573a', '#c98a4a', '#3f7a8a', '#d8cbb0', '#5a7a4a', '#7a3f3a', '#e0a03a'], pot = (x, y, z, s) => { const c = TERRES[Math.floor(rnd() * TERRES.length)], f = rnd(); d.ajoute(cyl(0.15 * s, 0.09 * s, 0.16 * s, 7), c, x, y + 0.08 * s, z); d.ajoute(cyl((f < 0.5 ? 0.06 : 0.12) * s, 0.15 * s, 0.13 * s, 7), c, x, y + 0.225 * s, z); if (f < 0.5) d.ajoute(cyl(0.085 * s, 0.06 * s, 0.06 * s, 7), c, x, y + 0.32 * s, z); };
    const etageres = (l, n) => { for (let e = 0; e < 3; e++) { d.boite(0, 1.95 + e * 0.62, 0.2, l, 0.05, 0.36, '#6b4428'); for (let i = 0; i < n; i++) if (rnd() < 0.86) pot(-l / 2 + (i + 0.5) * l / n, 2 + e * 0.62, 0.2, 0.9 + rnd() * 0.6); } };
    for (const x of [-5.1, 5.1]) if (Math.abs(x) + 0.7 < L / 2) { d.repere(x, 0, zF); etageres(1.5, 4); }
    for (const k of [-1, 1]) for (let z = zF + 5; z < zD - 1.5; z += 4.6) { flanc(k, z); etageres(2.6, 6); }
    d.repere(-4.35, 0, zF + 0.95); d.boite(0, 0, 0, 1.5, 0.25, 1.2, '#6b4428'); d.boite(0, 0.25, 0, 1.4, 1.35, 1.1, '#2f6b57'); d.boite(0, 1.6, 0, 1.5, 0.1, 1.2, '#cfe0c0'); d.boite(0, 1.7, 0, 1.05, 1.05, 0.85, '#2f6b57'); d.boite(0, 2.75, 0, 1.15, 0.1, 0.95, '#cfe0c0');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (j || i === 0 || i === 3) d.plaque(-0.51 + i * 0.34, 0.5 + j * 0.42, 0.56, 0.27, 0.34, '#4a9078'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) d.plaque(-0.32 + i * 0.32, 1.98 + j * 0.42, 0.435, 0.26, 0.34, '#4a9078'); b.repere(-4.35, 0, zF + 0.95).plaque(0, 0.52, 0.57, 0.5, 0.36, '#ff8a3a'); b.repere(); d.repere();
    for (const x of [-L / 2 + 1, L / 2 - 1]) for (let z = zS + 2.4; z < zD; z += 3.6) { d.barre([x, H, z], [x, H - 1, z], 0.012, '#2a2228'); d.ajoute(cyl(0.07, 0.3, 0.28, 9, true), '#c0603f', x, H - 1.1, z); b.ajoute(boule(0.09), '#ffd08a', x, H - 1.22, z); }
    for (const x of [-3.2, 3.2]) { d.ajoute(cyl(0.2, 0.13, 0.22, 8), '#c98a4a', x, H - 1, zF + 0.6); d.barre([x, H, zF + 0.6], [x, H - 0.9, zF + 0.6], 0.012, '#2a2228'); for (let i = 0; i < 7; i++) d.ajoute(new THREE.IcosahedronGeometry(0.13 + rnd() * 0.08, 0), i % 2 ? '#4a7a3f' : '#6b9a4a', x + (rnd() - 0.5) * 0.5, H - 0.92 - rnd() * 0.75, zF + 0.6 + (rnd() - 0.5) * 0.2); }
  } },
  // Bar de nuit : béton bleu, triangles de néon, comptoir rétroéclairé.
  triangle: { rampe: true, H: 5.2, hS: 0.55, lS: 6.4, marge: 2.6, murs: 'beton', mur: '#3a4676', joint: '#2a3358', sols: 'beton', sol: '#2c2f48', plafond: '#171a30', ciel: '#8f9aff', accent: '#ff5fa2', enseigne: 'neon', neon: '#ff4d9a', yNom: 4.55, siege: 'tabouret', bois: '#23263a', orne({ d, b, H, L, zD, hS, flanc, bar, triangle, rnd }) {
    triangle(b.repere(), 0, hS + 1.55, zF + 0.16, 2.15, 0.035, '#ffd65a'); triangle(b, 0, hS + 1.55, zF + 0.12, 2.5, 0.02, '#7a5fd0');
    for (const k of [-1, 1]) for (let z = zF + 3.4; z < zD - 1; z += 3.1) if (k < 0 || z > zF + 10.5) { flanc(k, z); triangle(b, 0, 2.5 + rnd() * 0.5, 0.06, 0.55 + rnd() * 0.5, 0.022, ['#c2456f', '#3f8fb0', '#b98a2a', '#6f55c0'][Math.floor(rnd() * 4)], rnd() < 0.5 ? Math.PI : 0); }
    bar(1, zF + 7, 6, '#1d2036', '#8f96b8', ['#c2456f', '#3f8fb0', '#ffc63a', '#8f6fe0', '#4ab09a'], '#2f3a8f');
    b.repere(); d.repere(); b.boite(0, 0.04, zS + 1.86, 6.5, 0.05, 0.03, '#ff5fa2'); b.boite(0, hS - 0.05, zS + 1.86, 6.5, 0.04, 0.03, '#5f8fff');
    for (let z = zS + 2; z < zD; z += 3.2) for (const k of [-1, 1]) { d.barre([k * L / 2, H - 0.7, z], [0, H - 0.05, z + 1.6], 0.05, '#0f1120'); d.barre([k * L / 2, H - 0.7, z + 3.2], [0, H - 0.05, z + 1.6], 0.05, '#0f1120'); }
    d.ajoute(new THREE.IcosahedronGeometry(0.34, 1), '#aeb6d8', 0, H - 0.5, zS + 3.6);
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) d.boite(k * (4.1 + i * 0.05), 0, zF + 0.6 + i * 0.02, 1.1 - i * 0.3, 0.9 + i * 0.75, 0.7 - i * 0.15, i % 2 ? '#1a1c2c' : '#15172a'); // enceintes
  } },
  // Friche : charpente d’acier, conteneurs, palettes et bâche peinte.
  hangar: { H: 7.8, hS: 0.62, lS: 7.4, marge: 3.4, murs: 'briques', mur: '#8a4f40', joint: '#5f3830', sols: 'beton', sol: '#565860', plafond: '#23262e', ciel: '#9fb0cf', accent: '#5fc0e0', enseigne: 'bache', siege: 'palette', bois: '#a5824f', orne({ d, b, H, L, P, zD, hS, flanc }) {
    const acier = '#39424e', alu = '#8f99a6';
    for (let z = zF + 0.5; z < zD; z += 4.4) { for (const k of [-1, 1]) { d.boite(k * (L / 2 - 0.2), 0, z, 0.32, H - 1.3, 0.1, acier); d.boite(k * (L / 2 - 0.2), 0, z, 0.08, H - 1.3, 0.34, acier); } d.boite(0, H - 1.4, z, L, 0.14, 0.2, acier); d.boite(0, H - 0.3, z, L, 0.14, 0.2, acier); const n = Math.round(L / 1.6), p = L / n; for (let i = 0; i < n; i++) d.barre([-L / 2 + i * p, i % 2 ? H - 0.25 : H - 1.35, z], [-L / 2 + (i + 1) * p, i % 2 ? H - 1.35 : H - 0.25, z], 0.045, acier, 4); }
    for (let z = zF + 2.7; z < zD - 1; z += 4.4) b.boite(0, H - 0.05, z, L * 0.72, 0.03, 1.5, '#27395c', false); // verrières, la nuit
    for (const [k, c, c2] of [[-1, '#a83a3a', '#8a2f30'], [1, '#2b6f73', '#235c60']]) { flanc(k, zF + 4.6); d.boite(0, 0, 0.85, 5, 2.5, 1.5, c); for (let i = 0; i < 14; i++) d.boite(-2.3 + i * 0.355, 0.12, 1.62, 0.16, 2.26, 0.07, c2); d.boite(0, 2.5, 0.85, 5.1, 0.08, 1.56, c2); }
    d.repere(); for (const k of [-1, 1]) { for (const a of [-0.16, 0.16]) for (const e of [-0.16, 0.16]) d.boite(k * 4.15 + a, 0, zS + 0.9 + e, 0.05, 5.2, 0.05, alu); for (let i = 0; i < 9; i++) d.barre([k * 4.15 - 0.16, 0.2 + i * 0.55, zS + 1.06], [k * 4.15 + 0.16, 0.75 + i * 0.55, zS + 1.06], 0.02, alu, 4); }
    for (const y of [5.05, 5.4]) d.boite(0, y, zS + 0.9, 8.6, 0.06, 0.06, alu); for (let i = 0; i < 16; i++) d.barre([-4.2 + i * 0.525, i % 2 ? 5.08 : 5.43, zS + 0.9], [-3.675 + i * 0.525, i % 2 ? 5.43 : 5.08, zS + 0.9], 0.02, alu, 4);
    for (let i = 0; i < 6; i++) { d.ajoute(cyl(0.12, 0.16, 0.34, 8), '#15171c', -3 + i * 1.2, 4.82, zS + 1, { rx: 0.6 }); b.ajoute(new THREE.CircleGeometry(0.13, 8), i % 2 ? '#c97f3a' : '#3f93b0', -3 + i * 1.2, 4.68, zS + 1.11, { rx: 2.17 }); }
    for (let i = 0; i < 12; i++) d.boite(-3.45 + i * 0.627, 0, zS + 1.84, 0.5, hS - 0.05, 0.05, i % 2 ? '#a5824f' : '#8f6f42'); // palettes
    for (const [x, z, r] of [[-5.4, zF + 1.1, 0.75], [5.5, zF + 1.2, 0.6]]) { for (const y of [0.05, r * 1.25]) d.ajoute(cyl(r, r, 0.09, 12), '#a5824f', x, y + 0.05, z); d.ajoute(cyl(r * 0.55, r * 0.55, r * 1.2, 10), '#c96a2f', x, r * 0.68, z); }
    for (const k of [-1, 1]) for (let z = zS + 4.5; z < zD; z += 4.4) { d.barre([k * L * 0.27, H - 1.4, z], [k * L * 0.27, H - 2.5, z], 0.02, '#15171c'); d.ajoute(cyl(0.1, 0.46, 0.34, 10, true), '#2b3a34', k * L * 0.27, H - 2.6, z); b.ajoute(boule(0.13), '#8a6a3f', k * L * 0.27, H - 2.72, z); }
  } },
  // Salle municipale : lés de tissu imprimé, métier à tisser, panier de basket replié et sortie de secours.
  tisserands: { rampe: true, H: 6, hS: 0.8, lS: 8, marge: 1.4, murs: 'municipale', entier: true, mur: '#b9c4b8', joint: '#a5814f', sols: 'planches', sol: '#a5784a', plafond: '#5f6670', ciel: '#d6dcf0', accent: '#ffd9a0', enseigne: 'calicot', siege: 'coque', bois: '#c96a3a', yNom: 4.95, orne({ d, b, H, L, zD, hS, flanc, pl, gi }) {
    const les = [['#8f1f3a', ['#f0c9a4', '#e0a03a', '#5a1024']], ['#1b2350', ['#c9d4ee', '#e0a03a', '#3a4a8f']], ['#c9952f', ['#8f1f3a', '#f6ead0', '#8a6018']], ['#275c50', ['#f0dcb0', '#c4264b', '#173f36']]].map(([f, e], i) => pl.image(256, 512, (x, l, h) => { indienne(x, l, h, f, e, 85, i + 2); x.fillStyle = 'rgba(0,0,0,.16)'; for (let k = 0; k < 4; k++) x.fillRect(k * 64, 0, 16, h); }));
    for (let i = 0; i < 6; i++) gi.pose(les[i % 2], -3.35 + i * 1.34, hS + 1.75, zF + 0.12, 1.3, 3.5);
    for (const k of [-1, 1]) for (let i = 0, z = zF + 4.2; z < zD - 1; z += 2.6, i++) { gi.repere(k * (L / 2 - 0.09), 0, z, -k * Math.PI / 2).pose(les[(i + (k > 0 ? 2 : 0)) % 4], 0, 3.9, 0, 1.25, 2.7); flanc(k, z); d.boite(0, 5.2, 0.12, 1.4, 0.07, 0.07, '#5a3a2a'); }
    gi.repere(); d.repere(); for (let i = 0; i < 9; i++) d.ajoute(cyl(0.52, 0.52, 0.5, 9, true), i % 2 ? '#8f1f3a' : '#a8294a', -4.4 + i * 1.1, 4.25, zF + 0.55, { sz: 0.3 });
    d.repere(-5.6, 0, zF + 1.5, 0.35); for (const a of [-0.8, 0.8]) for (const e of [-0.7, 0.7]) d.boite(a, 0, e, 0.12, 2.1, 0.12, '#7a4a28'); for (const e of [-0.7, 0.7]) d.boite(0, 1.98, e, 1.72, 0.12, 0.12, '#7a4a28'); for (const y of [0.95, 1.55]) d.boite(0, y, 0, 1.72, 0.1, 0.14, '#8f5a32'); d.quad([-0.7, 1, 0.75], [0.7, 1, 0.75], [0.7, 1.05, -0.7], [-0.7, 1.05, -0.7], '#ece4d2'); d.quad([-0.7, 0.3, 0.78], [0.7, 0.3, 0.78], [0.7, 1, 0.76], [-0.7, 1, 0.76], '#c4264b'); // métier à tisser
    d.repere(5.6, 0, zF + 1.2); for (let i = 0; i < 5; i++) d.ajoute(cyl(0.17, 0.17, 1.3 + (i % 3) * 0.3, 8), ['#c4264b', '#20275c', '#d9a02f', '#2f6b57', '#ece4d2'][i], -0.6 + i * 0.3, 0.7 + (i % 3) * 0.15, (i % 2) * 0.3, { rz: (i - 2) * 0.03 });
    d.repere(); for (let z = zS + 4; z < zD; z += 3) for (const x of [-L * 0.25, L * 0.25]) d.boite(x, H - 0.12, z, 2.2, 0.1, 0.3, '#9aa3b5', false);
    flanc(1, zD - 2); b.plaque(0, 2.75, 0.05, 0.75, 0.3, '#3fae6a'); d.plaque(0, 1.25, 0.04, 1.5, 2.5, '#5a7a8a'); flanc(-1, zD - 2); d.boite(0, 3.4, 0.5, 1.7, 1.1, 0.06, '#e8e4d8'); d.ajoute(new THREE.TorusGeometry(0.24, 0.02, 4, 12), '#e0603f', 0, 3.6, 0.8, { rx: Math.PI / 2 }); d.repere(); b.repere();
  } },
  // Grand Théâtre à l’italienne : cadre de scène doré, rideau rouge, loges et lustre.
  theatre: { H: 10.5, hS: 1, lS: 11, marge: 3.6, murs: 'damas', mur: '#7a2230', joint: '#652030', sols: 'planches', sol: '#5a2a28', plafond: '#6a5348', ciel: '#ffd9b0', accent: '#ffcf7a', enseigne: 'cartouche', siege: 'velours', bois: '#8f1f33', orne({ d, b, H, L, zD, hS, flanc, rnd }) {
    const or = '#c9963a', creme = '#cdbb98', velours = ['#8f1a30', '#a32039'];
    for (let i = 0; i < 40; i++) d.ajoute(cyl(0.17, 0.2, 6.4, 6, true), velours[i % 2], -5.46 + i * 0.28, hS + 3.2, zF + 0.4 + (i % 2) * 0.1); d.boite(0, hS + 0.02, zF + 0.72, 11.2, 0.22, 0.03, or);
    for (const k of [-1, 1]) { d.boite(k * 6.35, 0, zS + 1.4, 1.3, 7.6, 0.8, creme); d.boite(k * 6.35, 0, zS + 1.4, 1.5, 0.9, 1, or); d.boite(k * 6.35, 6.6, zS + 1.4, 1.5, 0.4, 1, or); for (let i = 0; i < 5; i++) d.boite(k * 6.35 - 0.4 + i * 0.2, 1.1, zS + 1.82, 0.08, 5.3, 0.05, or); for (let i = 0; i < 2; i++) d.ajoute(cyl(0.16, 0.26 + i * 0.02, 5.6 - i * 0.35, 6, true), velours[i % 2], k * (5.66 - i * 0.2), hS + 2.8 + i * 0.17, zS + 1 - (i % 2) * 0.12); }
    d.boite(0, 6.3, zS + 1.4, 14, 1.7, 0.8, creme); d.boite(0, 6.1, zS + 1.4, 11.4, 0.22, 0.95, or); d.boite(0, 7.9, zS + 1.4, 14.2, 0.25, 1, or); for (let i = 0; i < 13; i++) d.ajoute(cyl(0.48, 0.48, 0.62, 9, true), velours[i % 2], -5.1 + i * 0.85, 5.95 - Math.abs(i - 6) * 0.05, zS + 1.1, { sz: 0.35 });
    d.ajoute(new THREE.TorusGeometry(0.75, 0.1, 5, 14), or, 0, 8.7, zS + 1.6); d.ajoute(new THREE.SphereGeometry(0.6, 10, 8), creme, 0, 8.7, zS + 1.5, { sz: 0.35 }); for (const k of [-1, 1]) { d.ajoute(boule(0.07), '#3a1a20', k * 0.2, 8.85, zS + 1.72); } d.ajoute(new THREE.TorusGeometry(0.26, 0.06, 4, 9, Math.PI), '#3a1a20', 0, 8.62, zS + 1.72, { rz: Math.PI }); // le masque qui rit
    for (let i = 0; i < 15; i++) { d.ajoute(new THREE.SphereGeometry(0.13, 7, 4, 0, 6.29, 0, 1.6), or, -5 + i * 0.714, hS + 0.06, zS + 1.72, { rx: 0.7 }); b.ajoute(boule(0.05), '#ffd592', -5 + i * 0.714, hS + 0.1, zS + 1.62); }
    for (const k of [-1, 1]) for (let e = 0; e < 2; e++) for (let i = 0, z = zF + 4.6; z < zD - 1; z += 3, i++) { // loges
      flanc(k, z); const y = 2.7 + e * 3.1; d.boite(0, y - 0.22, 0.65, 2.96, 0.22, 1.35, creme, false); d.boite(0, y, 1.24, 2.96, 0.72, 0.12, creme); d.boite(0, y + 0.72, 1.24, 3, 0.09, 0.22, velours[0]); d.boite(0, y + 0.14, 1.31, 2.2, 0.42, 0.03, or); d.plaque(0, y + 1.25, 0.03, 2.5, 2.3, '#33101a'); for (const a of [-1, 1]) d.boite(a * 1.48, y, 0.65, 0.1, 2.7, 1.2, creme); b.ajoute(boule(0.07), '#ffcf8a', 1.45, y + 1.5, 1.3);
      for (let j = 0; j < 3; j++) if (rnd() < 0.75) { const x = -0.85 + j * 0.85, c = ['#3a2a4a', '#4a2430', '#24324a', '#4a3a2a'][Math.floor(rnd() * 4)]; d.ajoute(new THREE.CapsuleGeometry(0.2, 0.3, 2, 6), c, x, y + 0.75, 0.75); d.ajoute(new THREE.SphereGeometry(0.18, 7, 6), ['#a8866f', '#7a5a44', '#5a3a28'][Math.floor(rnd() * 3)], x, y + 1.26, 0.76); d.ajoute(new THREE.SphereGeometry(0.19, 7, 4, 0, 6.29, 0, 1.5), ['#2a1a14', '#4a2f1f', '#8a8a92', '#7a5a2a'][Math.floor(rnd() * 4)], x, y + 1.29, 0.73); } }
    d.repere(); b.repere(); const zL = zS + 8; d.barre([0, H, zL], [0, H - 1.6, zL], 0.03, or); for (const [r, y, n] of [[1.5, 2.3, 16], [1, 1.8, 11], [0.5, 1.4, 6]]) { d.ajoute(new THREE.TorusGeometry(r, 0.05, 5, 20), or, 0, H - y, zL, { rx: Math.PI / 2 }); for (let i = 0; i < n; i++) b.ajoute(boule(0.07), '#ffe2ae', Math.cos(i / n * 6.283) * r, H - y + 0.13, zL + Math.sin(i / n * 6.283) * r); }
    d.ajoute(new THREE.TorusGeometry(3.4, 0.12, 5, 30), or, 0, H - 0.05, zL, { rx: Math.PI / 2 }); d.ajoute(new THREE.CircleGeometry(3.4, 30), '#4f6a86', 0, H - 0.04, zL, { rx: Math.PI / 2 });
  } },
  // Comedy club : briques, néon, banquettes et portraits. Le local d’origine transparaît (voir ORIGINES).
  club: { rampe: true, H: 4.8, hS: 0.55, lS: 6.4, marge: 2.6, murs: 'briques', mur: '#8f4434', joint: '#5f2c24', sols: 'planches', sol: '#3b2a2c', plafond: '#1c1620', ciel: '#c9a4dc', accent: '#ff7a8f', enseigne: 'neon', neon: '#ff4d74', yNom: 3.72, siege: 'fauteuil', bois: '#a32646', rideau: ['#1b2250', '#252d66'], orne({ d, b, H, L, zD, flanc, bar, pl, gi, rnd }) {
    const visages = Array.from({ length: 6 }, (_, i) => pl.image(128, 160, (x, l, h) => { x.fillStyle = '#d9c9a4'; x.fillRect(0, 0, l, h); x.fillStyle = ['#3f5a6b', '#7a3f4a', '#6b5a2f', '#3f6b57', '#5a4a7a', '#8a4a2f'][i]; x.fillRect(12, 12, l - 24, h - 24); x.fillStyle = ['#d8a98a', '#a8744a', '#6b4430', '#e8c0a4', '#8a5a3a', '#d29b74'][i]; x.beginPath(); x.ellipse(64, 82, 27, 33, 0, 0, 7); x.fill(); x.fillStyle = ['#2a1a14', '#c9a25a', '#111', '#a4502a', '#d9d9e0', '#4a2f1f'][i]; x.beginPath(); x.ellipse(64, 60, 30, 19 + (i % 3) * 4, 0, Math.PI, 0); x.fill(); x.fillStyle = '#1d1722'; for (const k of [-1, 1]) { x.beginPath(); x.arc(64 + k * 10, 80, 3, 0, 7); x.fill(); } bouche(x, 64, 98, 13, '#a83a44'); }));
    for (let i = 0, z = zF + 3.6; z < zD - 0.8; z += 1.9, i++) { gi.repere(-L / 2 + 0.07, 0, z, Math.PI / 2).pose(visages[i % 6], 0, 2.35 + (i % 2) * 0.25, 0.02, 0.85); flanc(-1, z); d.boite(0, 1.8 + (i % 2) * 0.25, 0.02, 0.97, 1.18, 0.05, '#1d1722'); }
    gi.repere(); bar(1, zF + 7, 5.6, '#2a1c20', '#a5703f', ['#c4264b', '#ffc63a', '#4a8a9a', '#6b9a5a'], '#5a2030');
    for (let z = zF + 4.4; z < zD - 1; z += 2.6) { flanc(-1, z); d.boite(0, 0, 0.35, 2.3, 0.5, 0.6, '#7a1f38'); d.boite(0, 0.5, 0.12, 2.3, 0.75, 0.2, '#8f2542'); }
    d.repere(); b.repere(); for (const k of [-1, 1]) { d.ajoute(cyl(0.24, 0.24, zD - zF, 8), '#2f2a36', k * L * 0.3, H - 0.35, (zF + zD) / 2, { rx: Math.PI / 2 }); }
    { const x = 3.05, y = 2.45, z = zF + 0.6, t = (p, q) => b.barre([x + p[0], y + p[1], z], [x + q[0], y + q[1], z], 0.02, '#ffb84d'); b.ajoute(new THREE.TorusGeometry(0.22, 0.02, 4, 14), '#ffb84d', x, y + 0.1, z); t([-0.21, 0.04], [0.21, 0.04]); t([-0.19, 0.2], [0.19, 0.2]); t([-0.17, -0.12], [0.17, -0.12]); t([-0.14, -0.12], [-0.08, -0.75]); t([0.14, -0.12], [0.08, -0.75]); t([-0.08, -0.75], [0.08, -0.75]); } // micro de néon
  } },
};
// Ce qui reste du local quand il devient un club.
const ORIGINES = {
  mercerie: { orne({ d, zD, rnd, L }) { // mur de tiroirs et de bobines
    d.repere(0, 0, zD - 0.02, Math.PI); for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) { d.boite(-4.3 + i * 0.95, 0.2 + j * 0.42, 0.15, 0.88, 0.37, 0.3, '#7a5232'); d.ajoute(boule(0.035), '#c9a25a', -4.3 + i * 0.95, 0.38 + j * 0.42, 0.33); } for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) d.ajoute(cyl(0.12, 0.12, 0.26, 7), ['#c4264b', '#20275c', '#d9a02f', '#2f6b57', '#7a3f97', '#e0603f'][Math.floor(rnd() * 6)], -4.5 + i * 0.36, 2.1 + j * 0.5, 0.18); for (const y of [1.93, 2.43]) d.boite(0, y, 0.16, 9.8, 0.05, 0.34, '#5a3a24'); d.repere(); } },
  atelier: { H: 6, mur: '#94593f', joint: '#653a2a', orne({ d, b, H, L, zD, flanc }) { // baies cintrées et colonnes de fonte
    for (let z = zF + 5; z < zD - 1; z += 3.4) { flanc(-1, z); b.plaque(0, 4.1, 0.05, 1.9, 1.7, '#2c4066'); b.ajoute(new THREE.CircleGeometry(0.95, 12, 0, Math.PI), '#2c4066', 0, 4.95, 0.05); for (const x of [-0.5, 0, 0.5]) d.boite(x, 3.25, 0.07, 0.05, 2.4, 0.05, '#1d2028'); for (const y of [3.25, 4.1, 4.95]) d.boite(0, y, 0.07, 1.95, 0.05, 0.05, '#1d2028'); }
    d.repere(); b.repere(); for (const k of [-1, 1]) for (let z = zS + 2.6; z < zD; z += 4) { d.ajoute(cyl(0.11, 0.14, H, 8), '#2b3a38', k * (L / 2 - 1.15), H / 2, z); d.ajoute(cyl(0.3, 0.12, 0.3, 8), '#2b3a38', k * (L / 2 - 1.15), H - 0.15, z); } for (const [x, y, r] of [[-3.9, 4.6, 0.62], [-3, 5.15, 0.4], [3.6, 4.7, 0.55]]) { d.ajoute(new THREE.TorusGeometry(r, 0.07, 5, 16), '#6b5a4a', x, y, zF + 0.15); for (let i = 0; i < 4; i++) d.boite(x, y - r, zF + 0.12, 0.05, r * 2, 0.04, '#6b5a4a'); d.ajoute(cyl(0.09, 0.09, 0.1, 8), '#c9963a', x, y, zF + 0.17, { rx: Math.PI / 2 }); } } },
  cinema: { H: 7.4, siege: 'velours', orne({ d, b, H, L, zD, flanc }) { // écran, pilastres art déco, étoiles
    d.boite(0, 1, zF + 0.06, 8.6, 5.7, 0.05, '#14101a'); d.boite(0, 1.2, zF + 0.1, 8, 5.2, 0.03, '#4a4658'); for (const k of [-1, 1]) for (let z = zF + 3; z < zD; z += 3.8) { flanc(k, z); for (let i = 0; i < 3; i++) d.boite(0, 0, 0.1 + i * 0.05, 1.1 - i * 0.32, 5.6 + i * 0.5, 0.1, i === 1 ? '#c9963a' : '#5a1f30'); b.boite(0, 1.6, 0.3, 0.07, 4, 0.03, '#c98a3f'); }
    d.repere(); b.repere(); for (let i = 0; i < 46; i++) b.ajoute(boule(0.03 + (i % 3) * 0.012), '#8f93b8', Math.sin(i * 12.9) * L * 0.46, H - 0.04, zF + 1 + ((i * 7.7) % (zD - zF - 2))); } },
};

// ---------- Sièges ----------
const pieds = (g, l, p, h, c) => { for (const a of [-1, 1]) for (const b of [-1, 1]) g.boite(a * l, 0, b * p, 0.04, h, 0.04, c); };
const SIEGES = {
  bistrot: (g, c) => { pieds(g, 0.19, 0.18, 0.43, '#23202b'); g.boite(0, 0.42, 0, 0.46, 0.05, 0.44, c); g.boite(0, 0.86, 0.23, 0.46, 0.08, 0.04, c); for (const x of [-0.19, 0, 0.19]) g.boite(x, 0.45, 0.23, 0.035, 0.43, 0.035, c); },
  coeur: (g, c) => { pieds(g, 0.19, 0.18, 0.43, '#4a2c1c'); g.boite(0, 0.42, 0, 0.48, 0.06, 0.46, c); g.boite(0, 0.47, 0.24, 0.42, 0.3, 0.05, c); g.boite(0, 0.77, 0.24, 0.3, 0.17, 0.05, c); g.plaque(0, 0.74, 0.27, 0.12, 0.12, '#3f2417'); },
  tabouret: (g, c) => { g.ajoute(cyl(0.24, 0.24, 0.09, 10), '#8f3f6a', 0, 0.45, 0); g.ajoute(cyl(0.03, 0.03, 0.42, 6), '#8f99a6', 0, 0.21, 0); g.ajoute(cyl(0.2, 0.22, 0.03, 10), c, 0, 0.02, 0); g.boite(0, 0.5, 0.22, 0.4, 0.24, 0.04, c); },
  palette: (g, c) => { for (const y of [0, 0.2]) { g.boite(0, y + 0.06, 0, 0.62, 0.07, 0.5, c); g.boite(-0.24, y, 0, 0.09, 0.07, 0.46, '#7a5f38'); g.boite(0.24, y, 0, 0.09, 0.07, 0.46, '#7a5f38'); } g.boite(0, 0.33, 0, 0.5, 0.1, 0.44, '#4a5568'); g.boite(0, 0.43, 0.24, 0.5, 0.42, 0.06, c); },
  coque: (g, c) => { pieds(g, 0.2, 0.18, 0.42, '#8f99a6'); g.boite(0, 0.41, 0, 0.48, 0.06, 0.44, c); g.boite(0, 0.5, 0.23, 0.46, 0.4, 0.05, c); },
  velours: (g, c) => { g.boite(0, 0, 0.05, 0.5, 0.34, 0.42, '#4a1420'); g.boite(0, 0.34, 0, 0.56, 0.13, 0.5, c); g.boite(0, 0.42, 0.26, 0.56, 0.52, 0.1, c); g.ajoute(cyl(0.28, 0.28, 0.1, 10), c, 0, 0.92, 0.26, { rx: Math.PI / 2, sz: 0.45 }); for (const k of [-1, 1]) g.boite(k * 0.31, 0.3, 0.02, 0.06, 0.32, 0.46, '#a8813a'); },
  fauteuil: (g, c) => { g.boite(0, 0.05, 0, 0.56, 0.4, 0.5, c); g.boite(0, 0.42, 0.25, 0.6, 0.46, 0.13, c); for (const k of [-1, 1]) g.boite(k * 0.31, 0.05, 0.02, 0.1, 0.55, 0.5, '#7a1c35'); },
};

export function creerSoiree(show, troupe) {
  const chezSoi = !!show.chezSoi, origine = chezSoi ? ORIGINES[show.lieu] : null, D = { ...(chezSoi ? DECORS.club : DECORS[show.lieu] ?? DECORS.bretzel), ...origine };
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0a12');
  const rnd = hasard(show.public * 31 + 5), sieges = Math.min(168, show.places), col = Math.min(14, Math.max(7, Math.round(Math.sqrt(sieges * 1.7)))), rangs = Math.ceil(sieges / col);
  const { H, hS, lS } = D, L = Math.max(D.lS + 3.4, col * 0.92 + 2 + D.marge), P = rangs * 1.12 + 9, zD = zF + P;
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 80);

  // ---------- Murs, sol, plafond ----------
  const matiere = (dessin) => { const t = toile(256, 256, (x) => dessin(x, D)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshLambertMaterial({ map: t }); };
  const plan = (l, h, m, x, y, z, ry = 0, rx = 0, ru = 1, rv = 1) => { const g = new THREE.PlaneGeometry(l, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv); const p = new THREE.Mesh(g, m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; scene.add(p); return p; };
  const mur = matiere(MURS[D.murs]), sol = matiere(SOLS[D.sols]), rv = D.entier ? 1 : H / 4, zM = (zF + zD) / 2;
  plan(L, H, mur, 0, H / 2, zF, 0, 0, L / 4, rv); plan(P, H, mur, -L / 2, H / 2, zM, Math.PI / 2, 0, P / 4, rv); plan(P, H, mur, L / 2, H / 2, zM, -Math.PI / 2, 0, P / 4, rv); plan(L, H, mur, 0, H / 2, zD, Math.PI, 0, L / 4, rv);
  plan(L, P, sol, 0, 0, zM, 0, -Math.PI / 2, L / 4, P / 4); plan(L, P, new THREE.MeshLambertMaterial({ color: D.plafond }), 0, H, zM, 0, Math.PI / 2);

  // ---------- Décor : d reçoit la lumière, b en donne, gi porte les images ----------
  const d = new Geo(), b = new Geo(), pl = new Planche(1024, 1024), gi = new GeoImage();
  d.boite(0, 0, zS - 0.2, lS, hS - 0.05, 4, '#4a2f22'); d.boite(0, hS - 0.05, zS - 0.2, lS + 0.1, 0.06, 4.1, '#8a5a3a');
  const flanc = (k, z) => { d.repere(k * L / 2, 0, z, -k * Math.PI / 2); b.m.copy(d.m); }; // repère posé sur un mur latéral, tourné vers la salle
  const triangle = (g, x, y, z, r, e, c, rot = 0) => { const p = [0, 1, 2].map((i) => { const a = Math.PI / 2 + rot + i * 2.0944; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }); p.forEach((q, i) => g.barre(q, p[(i + 1) % 3], e, c, 5)); };
  const bar = (k, z, l, bois, plateau, bouteilles, fond = null) => { // comptoir, étagères et bouteilles
    flanc(k, z); d.boite(0, 0, 0.95, l, 1.08, 0.5, bois); d.boite(0, 1.08, 0.95, l + 0.2, 0.07, 0.68, plateau); for (let i = 0; i < l / 0.8 - 0.5; i++) d.boite(-l / 2 + 0.45 + i * 0.8, 0.15, 1.21, 0.62, 0.75, 0.02, plateau);
    if (fond) b.plaque(0, 2.05, 0.03, l - 0.6, 1.5, fond); for (const y of [1.45, 2, 2.55]) d.boite(0, y, 0.18, l - 0.4, 0.05, 0.32, plateau);
    for (const y of [1.5, 2.05]) for (let i = 0; i < l / 0.24 - 3; i++) if (rnd() < 0.85) { const x = -l / 2 + 0.45 + i * 0.24, c = bouteilles[Math.floor(rnd() * bouteilles.length)]; d.ajoute(cyl(0.05, 0.05, 0.24, 6), c, x, y + 0.12, 0.2); d.ajoute(cyl(0.018, 0.03, 0.13, 5), c, x, y + 0.3, 0.2); }
    for (let i = 0; i < 3; i++) { const x = -0.4 + i * 0.4; d.ajoute(cyl(0.035, 0.045, 0.4, 7), '#c9a25a', x, 1.35, 0.85); d.barre([x, 1.5, 0.85], [x, 1.46, 1.05], 0.022, '#c9a25a'); } d.repere(); b.repere();
  };
  const ctx = { d, b, pl, gi, L, H, P, zD, hS, flanc, bar, triangle, rnd };
  (chezSoi ? DECORS.club : D).orne(ctx); if (origine?.orne) origine.orne(ctx); d.repere(); b.repere();
  if (D.rideau) for (const k of [-1, 1]) for (let i = 0; i < 7; i++) d.ajoute(cyl(0.17, 0.2, H, 7, true), D.rideau[i % 2], k * (lS / 2 + 0.3 + i * 0.27), H / 2, zF + 0.3 + (i % 2) * 0.14);
  // Pied de micro vide, sur le côté : l’artiste tient le micro à la main et rien ne passe devant son visage.
  const xP = 1.7, zP = zS - 0.7; d.ajoute(cyl(0.018, 0.018, 1.4, 6), '#8f96a3', xP, hS + 0.72, zP); d.ajoute(cyl(0.19, 0.21, 0.05, 12), '#2a2a33', xP, hS + 0.04, zP); d.barre([xP, hS + 1.4, zP], [xP - 0.2, hS + 1.48, zP + 0.05], 0.018, '#8f96a3');
  const xT = -1.75, zT = zS - 0.75; d.ajoute(cyl(0.2, 0.17, 0.05, 10), '#a5703f', xT, hS + 0.72, zT); for (let i = 0; i < 3; i++) d.ajoute(cyl(0.02, 0.02, 0.7, 5), '#6b4428', xT + Math.cos(i * 2.1) * 0.13, hS + 0.36, zT + Math.sin(i * 2.1) * 0.13); d.ajoute(cyl(0.035, 0.035, 0.2, 7), '#9fd0e0', xT, hS + 0.85, zT);
  if (D.rampe) { d.ajoute(cyl(0.05, 0.05, L - 1, 6), '#15131c', 0, H - 0.35, zS + 3, { rz: Math.PI / 2 }); for (let i = 0; i < 5; i++) d.ajoute(cyl(0.11, 0.17, 0.36, 8), '#15131c', (i - 2) * 1.3, H - 0.6, zS + 2.9, { rx: 0.7 }); }
  const mSolide = d.maillage(new THREE.MeshLambertMaterial({ vertexColors: true })); scene.add(mSolide); if (b.pos.length) scene.add(new THREE.Mesh(b.geometrie(), new THREE.MeshBasicMaterial({ vertexColors: true }))); if (gi.pos.length) scene.add(gi.maillage(new THREE.MeshLambertMaterial({ map: pl.texture(), color: '#b9b2c4' }), false));
  const E = ENSEIGNES[D.enseigne], neon = D.enseigne === 'neon', image = toile(1024, E.hauteur ?? 256, (x) => E.dessin(x, troupe, D));
  const nom = plan(E.l, E.h, neon ? new THREE.MeshBasicMaterial({ map: image, transparent: true }) : new THREE.MeshLambertMaterial({ map: image, emissive: '#ffffff', emissiveMap: image, emissiveIntensity: 0.22 }), 0, D.yNom ?? E.y, D.enseigne === 'cartouche' ? zS + 1.83 : zF + (D.enseigne === 'calicot' ? 0.75 : 0.14));

  // ---------- Lumière : la poursuite et son contre-jour servent l’artiste, la salle reste dans l’ombre ----------
  scene.add(new THREE.HemisphereLight(D.ciel, '#3a2c3c', 1.5));
  const poursuite = new THREE.SpotLight('#fff3dc', 900, 30, 0.15, 0.55); poursuite.position.set(1.2, Math.min(H - 0.4, 6.4), zS + 9); poursuite.castShadow = true; poursuite.shadow.mapSize.set(1024, 1024);
  const contre = new THREE.SpotLight(D.accent, 150, 14, 0.75, 0.8); contre.position.set(0, Math.min(H - 0.3, 5.6), zF + 0.9); contre.target.position.set(0, hS, zS + 1.6);
  const proche = new THREE.PointLight('#ffe9cc', 7, 3.6, 1.4); // suit l’artiste et n’atteint que lui
  const salleL = new THREE.SpotLight('#ffc48a', 60, 30, 1.15, 0.9); salleL.position.set(0, hS + 2.6, zS + 1.2); salleL.target.position.set(0, 0.6, zS + 9); // rampe : éclaire les visages, pas les dos
  const halo = new THREE.PointLight(D.neon ?? D.accent, neon ? 9 : 5, 9); halo.position.set(0, (D.yNom ?? E.y) - 0.1, zF + 1.6);
  scene.add(poursuite, poursuite.target, contre, contre.target, proche, salleL, salleL.target, halo);

  // ---------- Public : instances, une par siège occupé ----------
  const presents = Math.min(sieges, Math.max(3, Math.round(sieges * Math.min(1, show.public / show.places))));
  const places = []; for (let i = 0; i < sieges; i++) { const r = Math.floor(i / col), n = Math.min(col, sieges - r * col), c = i % col; places.push([(c - (n - 1) / 2) * 0.92 + (rnd() - 0.5) * 0.08, r * 0.045, zS + 3.4 + r * 1.12, r]); }
  const gc = new Geo(); SIEGES[D.siege](gc, D.bois);
  const chaises = new THREE.InstancedMesh(gc.geometrie(), new THREE.MeshLambertMaterial({ vertexColors: true }), sieges);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), e = new THREE.Euler(), mb = new THREE.Matrix4(), q0 = new THREE.Quaternion(), un2 = new THREE.Vector3();
  places.forEach((p, i) => chaises.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2]))); scene.add(chaises);
  const occupe = places.map((p, i) => [p, p[3] * 0.6 + rnd() * rangs * 0.8, i]).sort((a, b) => a[1] - b[1]).slice(0, presents).map(([p]) => ({ p, ph: rnd() * 6.3, ent: 0.5 + rnd() * 0.8, seuil: rnd(), t: 0.92 + rnd() * 0.16, corps: new THREE.Vector3(0.92 + rnd() * 0.3, 1, 0.95 + rnd() * 0.15), coupe: new THREE.Vector3(1 + rnd() * 0.12, rnd() < 0.3 ? 1.35 : 0.95 + rnd() * 0.15, 1 + rnd() * 0.3) }));
  const gt = new Geo(); gt.ajoute(new THREE.CapsuleGeometry(0.21, 0.34, 2, 8), '#ffffff'); // tronc, bras posés sur les genoux, jambes pliées
  for (const k of [-1, 1]) { gt.barre([k * 0.24, 0.17, 0], [k * 0.25, -0.12, -0.05], 0.06, '#ececec'); gt.barre([k * 0.25, -0.12, -0.05], [k * 0.13, -0.22, -0.28], 0.055, '#e2e2e2'); gt.boite(k * 0.11, -0.36, -0.2, 0.15, 0.14, 0.44, '#4a4a55'); gt.boite(k * 0.11, -0.78, -0.4, 0.12, 0.44, 0.12, '#3f3f4a'); }
  const gy = new Geo(); for (const k of [-1, 1]) gy.ajoute(new THREE.IcosahedronGeometry(0.026, 0), '#1d1722', k * 0.07, 0.03, -0.178); gy.ajoute(new THREE.IcosahedronGeometry(0.03, 0), '#c98f74', 0, -0.012, -0.192);
  const yeux = new THREE.InstancedMesh(gy.geometrie(), new THREE.MeshLambertMaterial({ vertexColors: true }), presents), rires = new THREE.InstancedMesh(new THREE.CircleGeometry(0.06, 7, Math.PI, Math.PI).rotateY(Math.PI), new THREE.MeshLambertMaterial({ color: '#7a2430' }), presents);
  const ombre = { color: '#aaa3bd' }, torse = new THREE.InstancedMesh(gt.geometrie(), new THREE.MeshLambertMaterial({ ...ombre, vertexColors: true }), presents), tete = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 10, 8), new THREE.MeshLambertMaterial(ombre), presents), chev = new THREE.InstancedMesh(new THREE.SphereGeometry(0.205, 10, 7, 0, 6.29, 0, 1.6), new THREE.MeshLambertMaterial(ombre), presents), cc = new THREE.Color();
  const T = ['#c4264b', '#2f8f83', '#5670c4', '#d98f2f', '#7a3f97', '#d8d2c4', '#4d5a6c', '#8fb58a'], PX = ['#f2c9ae', '#eab79a', '#d29b74', '#a86e4a', '#7a4a30'], CX = ['#2a1a14', '#4a2f1f', '#8a5a2f', '#c9a25a', '#111111', '#b9b9c2'];
  occupe.forEach((o, i) => { torse.setColorAt(i, cc.set(T[Math.floor(rnd() * T.length)])); tete.setColorAt(i, cc.set(PX[Math.floor(rnd() * PX.length)])); chev.setColorAt(i, cc.set(CX[Math.floor(rnd() * CX.length)])); });
  for (const m of [torse, tete, chev, yeux, rires]) { m.frustumCulled = false; scene.add(m); }

  let artiste = null, hilarite = 0, t = 0, geste = 0, cible = 0, attentes = [], rapide = false, vue = 0, fini = false;
  const serre = 1 + Math.min(0.7, Math.max(0, rangs - 4) * 0.085); // grandes salles : on zoome doucement vers l’artiste
  const vues = [ // position, point visé, zoom
    () => [Math.sin(t * 0.07) * 1.6, Math.min(H - 0.5, hS + 1.95 + rangs * 0.13), zS + 6.4 + rangs * 0.75, 0, hS + 1.15, zS, serre],
    () => [2.5, hS + 1.75, zS + 3.6, 0.05, hS + 1.35, zS, 1],
    () => [-2.9 + Math.sin(t * 0.1) * 0.3, hS + 1.9, zS - 1.9, 0.6, hS + 0.65, zS + 5.5, 1],
    () => [-2.7, hS + 1.35, zS + 2.9, 0, hS + 1.3, zS, 1],
  ];
  const but = new THREE.Vector3(), regard = new THREE.Vector3(0, hS + 1.2, zS);
  function coupeVers(i) { vue = i; const c = vues[i](); cam.position.set(...c.slice(0, 3)); regard.set(...c.slice(3, 6)); cam.zoom = i ? c[6] : H > 7 ? 0.84 : 1 + (c[6] - 1) * 0.35; }
  coupeVers(0);

  function maj(dt) {
    t += dt;
    attentes = attentes.filter((a) => (a.r -= dt * (rapide ? 30 : 1)) > 0 || (a.f(), false));
    hilarite = Math.max(0, hilarite - dt * 0.42);
    occupe.forEach((o, i) => { const vif = hilarite > o.seuil * 0.75 ? hilarite : hilarite * 0.2, b = Math.abs(Math.sin(t * 11 * o.ent + o.ph)) * vif * 0.13, pen = Math.sin(t * 5.5 * o.ent + o.ph) * vif * 0.22 + Math.sin(t * 0.7 + o.ph) * 0.03, [x, y, z] = o.p, h = (o.t - 1) * 1.3;
      q.setFromEuler(e.set(-vif * 0.16, 0, pen * 0.5)); torse.setMatrixAt(i, m4.compose(v.set(x, y + 0.82 + b, z), q, o.corps)); q.setFromEuler(e.set(-vif * 0.4, Math.sin(t * 0.4 + o.ph) * 0.12, pen)); m4.compose(v.set(x + pen * 0.2, y + h + 1.38 + b * 1.2, z - 0.01), q, un); tete.setMatrixAt(i, m4); yeux.setMatrixAt(i, m4); rires.setMatrixAt(i, m4.multiply(mb.compose(v.set(0, -0.06, -0.186), q0, un2.set(1, 0.35 + vif * 1.1, 1)))); q.setFromEuler(e.set(0.35 - vif * 0.4, 0, pen)); chev.setMatrixAt(i, m4.compose(v.set(x + pen * 0.2, y + h + 1.4 + b * 1.2, z + 0.02), q, o.coupe)); });
    for (const m of [torse, tete, chev, yeux, rires]) m.instanceMatrix.needsUpdate = true;
    if (artiste) {
      const p = artiste.position, u = artiste.userData, dx = cible - p.x, vit = Math.abs(dx) > 0.05 ? 1.7 : 0; p.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * (rapide ? 30 : 1.9)); artiste.rotation.y += ((vit ? Math.sign(dx) * 1.3 : Math.sin(t * 0.8) * 0.3) - artiste.rotation.y) * Math.min(1, dt * 7); anime(artiste, dt, vit, geste);
      u.bras[1].rotation.set(-0.98 + Math.sin(u.phase * 1.3) * 0.05, 0, 0.02); // la main du micro reste sous le menton, l’autre parle
      poursuite.target.position.x += (p.x - poursuite.target.position.x) * Math.min(1, dt * 5); proche.position.set(p.x + 0.5, hS + 2.1, zS + 1.6);
    }
    const c = vues[vue](); cam.position.lerp(but.set(c[0], c[1], c[2]), Math.min(1, dt * 1.5)); regard.lerp(but.set(c[3] + (vue === 2 ? 0 : (artiste?.position.x ?? 0) * 0.7), c[4], c[5]), Math.min(1, dt * 2)); cam.lookAt(regard);
    cam.zoom += (c[6] - cam.zoom) * Math.min(1, dt * 0.4); cam.updateProjectionMatrix();
    salleL.intensity = 60 + hilarite * 70; if (neon) nom.material.opacity = 0.93 + Math.sin(t * 23) * 0.04; halo.intensity = (neon ? 9 : 5) + Math.sin(t * 9) * 0.4;
  }
  poursuite.target.position.set(0, hS + 1.1, zS); proche.position.set(0, hS + 2.1, zS + 1.6);
  const attendre = (s) => new Promise((f) => attentes.push({ r: s, f }));

  // ---------- Tirage des textes ----------
  const vus = Array.isArray(show.dejaVu) ? show.dejaVu : [], ceSoir = new Set();
  const melange = (l) => l.map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map((c) => c[1]);
  // Tire n numéros sur « total » : d’abord les inédits ; quand tout a été vu, on oublie ce préfixe et on recommence.
  function piocher(prefixe, total, n = 1) {
    const cle = (k) => prefixe + k, tous = Array.from({ length: total }, (_, k) => k), pris = melange(tous.filter((k) => !vus.includes(cle(k)))).slice(0, n);
    if (pris.length < Math.min(n, total)) {
      for (let i = vus.length - 1; i >= 0; i--) if (vus[i].startsWith(prefixe) && /^\d+$/.test(vus[i].slice(prefixe.length))) vus.splice(i, 1);
      pris.push(...melange(tous.filter((k) => !pris.includes(k))).sort((a, b) => ceSoir.has(cle(a)) - ceSoir.has(cle(b))).slice(0, n - pris.length));
    }
    for (const k of pris) { vus.push(cle(k)); ceSoir.add(cle(k)); }
    return pris;
  }

  async function jouer(ui) {
    let bonus = 0; const vues4 = [1, 3], moment = show.passages.length > 1 ? 1 : 0;
    son.volumeMusique(0.05); son.entrerSalle(show.places, show.public);
    ui.passage(show.nomLieu, `${show.public} personnes pour ${show.places} places`);
    await attendre(2.6); son.applaudir(1.6, 0.4);
    for (let i = 0; i < show.passages.length; i++) {
      const p = show.passages[i], a = p;
      if (i === moment && INCIDENTS.length) {
        const inc = INCIDENTS[piocher('i', INCIDENTS.length)[0]], qui = { nom: a.nom, femme: !!a.femme }, dit = (x) => (typeof x === 'function' ? x(qui) : x); coupeVers(2); rapide = false;
        const n = await ui.decision(inc.titre, dit(inc.texte), inc.choix.map((c) => c.t)), c = inc.choix[n], reussi = Math.random() < c.p || !c.ko, r = reussi ? c.ok : c.ko;
        bonus += r[1]; if (r[1] > 2) { hilarite = 0.9; son.rire(0.9, show.public); son.succes(); } else if (r[1] < 0) son.oooh(0.6, show.public);
        await ui.decision(inc.titre, dit(r[0]), ['Continuer la soirée']);
      }
      if (artiste) { scene.remove(artiste); }
      artiste = personne({ ...a.look, micro: true, fin: true }); artiste.position.set(-3, hS, zS + 0.2); scene.add(artiste); cible = 0; geste = 0; coupeVers(0);
      ui.passage(a.nom, a.metier ? `${a.age} ans, ${a.metier}` : 'Tête d’affiche'); son.applaudir(1.5, 0.45); await attendre(2.4); son.enScene(true);
      for (const [n, k] of piocher(a.style, SCENE[a.style].length, 2).entries()) {
        const l = SCENE[a.style][k]; coupeVers(vues4[(i + n) % 2]); geste = 0.55; cible = (Math.random() - 0.5) * 1.8;
        ui.replique(l[0]); await attendre(1.5 + l[0].length * 0.034); geste = 0.15; await attendre(0.35);
        ui.replique(l[1]); geste = 0.9; await attendre(0.5 + l[1].length * 0.022);
        const f = Math.max(0, Math.min(1, (p.qualite - 28 + (Math.random() - 0.5) * 24) / 62));
        coupeVers(n ? 2 : 0); geste = 0.1;
        if (f > 0.16) { hilarite = 0.25 + f * 0.8; if (!rapide) son.rire(f, show.public); } else if (!rapide) son.bide(f, show.public);
        ui.reaction(f); await attendre(1.6 + f);
      }
      ui.replique(''); ui.note(p.qualite); son.enScene(false); if (!rapide) { son.applaudir(1.6, 0.25 + p.qualite / 140); if (i === show.passages.length - 1) son.batterie(); } hilarite = p.qualite / 180; await attendre(1.9);
    }
    fini = true; son.volumeMusique(0.16); son.sortirSalle();
    return bonus;
  }
  function liberer() {
    if (artiste) scene.remove(artiste); poursuite.dispose(); // l’artiste rend sa mémoire en quittant la scène
    scene.traverse((o) => { o.geometry?.dispose?.(); if (o.isInstancedMesh) o.dispose(); if (o.material) { for (const k of ['map', 'emissiveMap']) o.material[k]?.dispose(); o.material.dispose(); } });
  }
  return { scene, cam, maj, jouer, liberer, accelerer: () => { rapide = true; }, get fini() { return fini; } };
}
