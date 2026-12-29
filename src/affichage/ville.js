// La ville : rues, maisons, monuments, mobilier, saisons et nuit.
import * as THREE from 'three';
import { Geo, GeoImage, Planche, compacter, secteurs, matOmbre, hasard, toile, texteAjuste, bouche, indienne } from './geo.js';

const oct = (r) => Array.from({ length: 9 }, (_, i) => { const t = (i % 8) * Math.PI / 4; return [Math.cos(t) * r, Math.sin(t) * r]; });
export const R_ANNEAU = 104, R_RUELLE = 57;
export const PLACE = { x: 34, z: 26 };

// Le nord est en -z. Angles : 0 = est, 45° = sud-est, 90° = sud…
export const RUES = [
  { id: 'anneau', nom: 'Boulevard de l’Europe', pts: oct(R_ANNEAU), l: 12, t: 3.4 },
  { id: 'ruelle', nom: 'Rue des Tanneurs', pts: oct(R_RUELLE), l: 5.4, t: 1.6 },
  { id: 'nord', nom: 'Rue des Trois-Rois', pts: [[0, -26], [0, -104]], l: 5.4, t: 1.6 },
  { id: 'est', nom: 'Rue de la Justice', pts: [[34, 0], [104, 0]], l: 5.4, t: 1.6 },
  { id: 'sud', nom: 'Rue Henriette', pts: [[0, 26], [0, 104]], l: 5.4, t: 1.6 },
  { id: 'ouest', nom: 'Rue des Fabriques', pts: [[-34, 0], [-104, 0]], l: 5.4, t: 1.6 },
  { id: 'sauvage', nom: 'Rue du Sauvage', pts: [[27, -26], [73.5, -73.5]], l: 7.5, t: 1.2, pave: true },
  { id: 'so', nom: 'Rue des Boulangers', pts: [[-27, 26], [-73.5, 73.5]], l: 5.4, t: 1.6 },
  { id: 'parc', nom: 'Square du Bollwerk', pts: [[-40.3, -40.3], [-73.5, -73.5]], l: 3.2, t: 0.2, sable: true },
];
const BORDS = {
  placeN: [[-34, -26], [34, -26]], placeE: [[34, -26], [34, 26]], placeS: [[34, 26], [-34, 26]], placeO: [[-34, 26], [-34, -26]],
};

// c : côté de la rue. seg : numéro du segment pour les rues en anneau.
const SITES = [
  { id: 'mairie', nom: 'Hôtel de ville', bord: 'placeS', p: 0.25, w: 19, d: 11 },
  { id: 'bretzel', nom: 'Le Bretzel penché', bord: 'placeO', p: 0.77, w: 10, d: 9 },
  { id: 'tribunal', nom: 'Tribunal', bord: 'placeE', p: 0.72, w: 12, d: 10 },
  { id: 'maison', nom: 'Chez toi', rue: 'ouest', p: 0.13, c: -1, w: 8, d: 8 },
  { id: 'banque', nom: 'Crédit rhénan', rue: 'sauvage', p: 0.51, c: -1, w: 11, d: 10 },
  { id: 'mercerie', nom: 'Ancienne mercerie', rue: 'sauvage', p: 0.49, c: 1, w: 9, d: 9, local: true },
  { id: 'radio', nom: 'Radio Klapper', rue: 'nord', p: 0.62, c: -1, w: 10, d: 9 },
  { id: 'cinema', nom: 'Ancien cinéma', rue: 'anneau', seg: 6, p: 0.42, c: 1, w: 19, d: 15, local: true },
  { id: 'hangar', nom: 'Le Hangar 1746', rue: 'ruelle', seg: 0, p: 0.55, c: -1, w: 22, d: 17 },
  { id: 'atelier', nom: 'Ancien atelier textile', rue: 'anneau', seg: 1, p: 0.52, c: 1, w: 20, d: 14, local: true },
  { id: 'theatre', nom: 'Grand Théâtre', rue: 'ruelle', seg: 2, p: 0.5, c: -1, w: 21, d: 18 },
  { id: 'tisserands', nom: 'Salle des Tisserands', rue: 'ouest', p: 0.57, c: 1, w: 20, d: 14 },
  { id: 'potiers', nom: 'Café des Potiers', rue: 'sud', p: 0.6, c: 1, w: 9, d: 9 },
  { id: 'triangle', nom: 'Le Triangle', rue: 'est', p: 0.53, c: -1, w: 9, d: 9 },
  { id: 'lycee', nom: 'Lycée du Bollwerk', rue: 'anneau', seg: 4, p: 0.5, c: -1, w: 34, d: 12 },
];

const arret = (id, nom, seg, p) => {
  const [ax, az] = RUES[0].pts[seg], [bx, bz] = RUES[0].pts[seg + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
  return { id, nom, x: ax + ux * L * p - uz * 8.4, z: az + uz * L * p + ux * 8.4 };
};
export const ARRETS = [arret('porte', 'Porte Jeune', 6, 0.83), arret('gare', 'Quai du Canal', 1, 0.86), arret('coteaux', 'Les Coteaux', 3, 0.84)];
export const COLONNES = [[-24, 18], [33.5, -41.5], [3.4, 49], [-61, -3.4], [48, 3.4], [-3.4, -72]];
// Coins où l’on croise les artistes.
export const COINS = [
  [26, 14, 'près de la fontaine'], [-29, 12, 'sur la place'], [-50, -46, 'au square'], [46, -39, 'rue du Sauvage'], [4.6, 44, 'rue Henriette'],
  [-64, 4.2, 'rue des Fabriques'], [80, 4.8, 'rue de la Justice'], [-4.6, -44, 'rue des Trois-Rois'], [-58, -68, 'près de la tour du Bollwerk'],
  [8, 109.5, 'au bord du canal'], [-40, 45, 'rue des Boulangers'], [12, -20, 'derrière le temple'], [58, -52, 'rue du Sauvage'], [-7, 109.5, 'au bord du canal'],
  [4.6, 82, 'rue Henriette'], [-4.8, -84, 'rue des Trois-Rois'], [-80, 5, 'rue des Fabriques'],
];

const FACADES = ['#e8b04b', '#d9694a', '#7fa8c9', '#e9cf9b', '#8fb58a', '#c98a9b', '#efe0c4', '#6f8fb5', '#d98f4e', '#b8c4a0', '#cf5f56', '#f0c9a4'];
const TUILES = ['#a34a32', '#8d3f2e', '#b5583a', '#94503c', '#7c4136'];
const VOLETS = ['#2f6b57', '#7a2f33', '#39507e', '#6d5a3a', '#e8e4d8', '#4a6b7a'];
const VITRE = '#39465c';
const PETALES = ['#c4264b', '#ff8fa0', '#ffc63a', '#f6f1e6', '#e0603f', '#b06fc0'];
const BANCS = [[-16, 15.5, Math.PI], [-9, 15.5, Math.PI], [27, 0, -1.57], [27, 9, -1.57], [-53.8, -50.2, 2.36], [-54.8, -46.4, 2.9], [-3.5, 111, Math.PI], [4, 111, Math.PI]];

// ---------- Images peintes : réclames anciennes, boutiques, tissus, affiches ----------
const rond = (x, cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
const ovale = (x, cx, cy, rx, ry, c, a = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, 7); x.fill(); };
const poly = (x, c, ...p) => { x.fillStyle = c; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); };
const trait = (x, c, e, ...p) => { x.strokeStyle = c; x.lineWidth = e; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
const couronne = (x, cx, cy, r, c) => { poly(x, c, [cx - r, cy + r * 0.5], [cx - r, cy - r * 0.5], [cx - r * 0.5, cy], [cx, cy - r * 0.8], [cx + r * 0.5, cy], [cx + r, cy - r * 0.5], [cx + r, cy + r * 0.5]); };
const cigogne = (x, cx, cy, k, plume = '#ffffff', noir = '#2a2228') => { trait(x, '#c4502f', 5 * k, [cx - 4 * k, cy + 30 * k], [cx - 4 * k, cy + 82 * k]); trait(x, '#c4502f', 5 * k, [cx + 12 * k, cy + 30 * k], [cx + 12 * k, cy + 82 * k]); ovale(x, cx, cy + 8 * k, 46 * k, 27 * k, plume, -0.2); ovale(x, cx - 26 * k, cy + 20 * k, 30 * k, 13 * k, noir, -0.45); trait(x, plume, 14 * k, [cx + 30 * k, cy], [cx + 44 * k, cy - 34 * k], [cx + 38 * k, cy - 58 * k]); rond(x, cx + 40 * k, cy - 64 * k, 14 * k, plume); poly(x, '#e0603f', [cx + 50 * k, cy - 70 * k], [cx + 108 * k, cy - 56 * k], [cx + 50 * k, cy - 58 * k]); rond(x, cx + 44 * k, cy - 68 * k, 3 * k, noir); };
const micro = (x, cx, cy, k, boule, manche, a = 0.5) => { x.save(); x.translate(cx, cy); x.rotate(a); poly(x, manche, [-20 * k, 30 * k], [20 * k, 30 * k], [11 * k, 170 * k], [-11 * k, 170 * k]); rond(x, 0, 0, 42 * k, boule); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 4 * k; for (const d of [-22, 0, 22]) { x.beginPath(); x.moveTo(-36 * k, d * k); x.lineTo(36 * k, d * k); x.moveTo(d * k, -36 * k); x.lineTo(d * k, 36 * k); x.stroke(); } x.fillStyle = '#2a2228'; x.fillRect(-27 * k, 26 * k, 54 * k, 13 * k); x.restore(); };
// La peinture murale s’écaille : on gratte l’image pour laisser voir le mur.
const use = (x, l, h, graine, force = 70) => { const r = hasard(graine); x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; for (let i = 0; i < force; i++) { const bord = r() < 0.6, a = bord ? (r() < 0.5 ? r() * 26 : l - r() * 26) : r() * l; x.beginPath(); x.ellipse(a, r() * h, 2 + r() * 9, 1.5 + r() * 5, r() * 3, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over'; };
const RECLAMES = [
  ['#e9d9b0', '#7a2f33', 'Cotonnades', 'Schnell & Fils', (x) => { x.save(); x.translate(150, 206); x.beginPath(); x.rect(0, 0, 212, 92); x.clip(); indienne(x, 212, 92, '#a83a4a', ['#f0dcb0', '#d9a02f', '#3f5a7a'], 60); x.restore(); }],
  ['#2f5a50', '#f0dcb0', 'Limonade', 'du Bollwerk', (x) => { for (const k of [0, 1, 2]) { const X = 196 + k * 60; x.fillStyle = '#c9d98a'; x.fillRect(X - 13, 226, 26, 70); poly(x, '#c9d98a', [X - 13, 228], [X + 13, 228], [X + 6, 204], [X - 6, 204]); x.fillStyle = '#c4502f'; x.fillRect(X - 7, 196, 14, 9); x.fillStyle = '#f0dcb0'; x.fillRect(X - 13, 250, 26, 22); } }],
  ['#c98f3a', '#3a2418', 'Pain d’épices', 'Huguette', (x) => { for (const k of [-1, 0, 1]) { const X = 256 + k * 82, y = 254; ovale(x, X, y + 14, 17, 26, '#7a4422'); rond(x, X, y - 24, 17, '#7a4422'); trait(x, '#7a4422', 12, [X - 26, y - 2], [X + 26, y - 2]); trait(x, '#7a4422', 13, [X - 9, y + 26], [X - 15, y + 46]); trait(x, '#7a4422', 13, [X + 9, y + 26], [X + 15, y + 46]); for (const j of [4, 16, 28]) rond(x, X, y + j - 6, 3, '#f6ead0'); rond(x, X - 6, y - 27, 2.4, '#f6ead0'); rond(x, X + 6, y - 27, 2.4, '#f6ead0'); } }],
  ['#24476b', '#f0dcb0', 'Fil à coudre', 'La Cigogne', (x) => cigogne(x, 244, 248, 0.72, '#f6f1e6', '#16263a')],
  ['#7a2f33', '#f0dcb0', 'Café Rossignol', 'torréfié ici', (x) => { poly(x, '#f0dcb0', [204, 214], [308, 214], [292, 284], [220, 284]); x.strokeStyle = '#f0dcb0'; x.lineWidth = 9; x.beginPath(); x.arc(310, 242, 17, -1.4, 1.6); x.stroke(); x.fillRect(192, 288, 128, 9); for (const k of [-1, 0, 1]) trait(x, 'rgba(240,220,176,.7)', 5, [256 + k * 24, 204], [262 + k * 24, 194], [256 + k * 24, 184]); }],
  ['#e4d2a6', '#24476b', 'Kougelhopf', 'chaque matin', (x) => { poly(x, '#a8622f', [180, 292], [332, 292], [306, 214], [206, 214]); for (let i = 0; i < 6; i++) trait(x, '#8a4a20', 5, [196 + i * 24, 290], [212 + i * 17.5, 216]); ovale(x, 256, 214, 50, 13, '#c98a4a'); ovale(x, 256, 213, 18, 6, '#6b3a1a'); for (let i = 0; i < 9; i++) rond(x, 212 + i * 11, 208 + (i % 3) * 4, 3, '#fff'); }],
  ['#5a6b3f', '#f3e4bd', 'Quincaillerie', 'des Trois-Rois', (x) => { for (const k of [-1, 0, 1]) couronne(x, 256 + k * 82, 250 + (k ? 8 : -8), 32, '#e0b04a'); }],
  ['#d9c7a0', '#8a3a2a', 'Vélos Klein', 'réparés pendant la sieste', (x) => { x.strokeStyle = '#24476b'; x.lineWidth = 7; for (const X of [204, 308]) { x.beginPath(); x.arc(X, 262, 31, 0, 7); x.stroke(); } trait(x, '#8a3a2a', 7, [204, 262], [236, 214], [290, 214], [250, 262], [204, 262]); trait(x, '#8a3a2a', 7, [236, 214], [250, 262]); trait(x, '#8a3a2a', 7, [308, 262], [286, 200], [300, 196]); trait(x, '#2a2228', 8, [226, 206], [246, 206]); }],
];
const reclame = ([fond, encre, titre, sous, dessin], i) => (x, l, h) => { x.fillStyle = fond; x.fillRect(0, 0, l, h); x.strokeStyle = encre; x.lineWidth = 8; x.strokeRect(20, 20, l - 40, h - 40); x.lineWidth = 2; x.strokeRect(32, 32, l - 64, h - 64); x.fillStyle = encre; texteAjuste(x, titre, l / 2, 104, l - 96, 92); dessin(x); x.fillStyle = encre; texteAjuste(x, sous, l / 2, 332, l - 120, 42, 640); use(x, l, h, i + 3); };
// Boutiques : nom de la devanture, couleur, dessin de l’enseigne en potence (cercle de 128 px).
const BOUTIQUES = [
  ['Au bretzel d’or', '#7a4a22', (x) => { x.strokeStyle = '#e0a04a'; x.lineWidth = 11; for (const [a, b, r] of [[48, 60, 19], [80, 60, 19], [64, 80, 17]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); } }],
  ['Librairie du Klapperstein', '#24476b', (x) => { poly(x, '#f6f1e6', [64, 46], [30, 38], [30, 86], [64, 94], [98, 86], [98, 38]); trait(x, '#24476b', 4, [64, 46], [64, 94]); for (const y of [56, 68]) { trait(x, '#9aa3b5', 3, [38, y - 6], [56, y - 2]); trait(x, '#9aa3b5', 3, [72, y - 2], [90, y - 6]); } }],
  ['Fleurs Henriette', '#2f6b57', (x) => { trait(x, '#8fb58a', 6, [64, 70], [64, 104]); for (let i = 0; i < 6; i++) rond(x, 64 + Math.cos(i * 1.047) * 18, 52 + Math.sin(i * 1.047) * 18, 13, '#ff8fa0'); rond(x, 64, 52, 11, '#ffc63a'); }],
  ['Aux ciseaux d’argent', '#7a3f97', (x) => { trait(x, '#e8e4d8', 8, [38, 32], [80, 84]); trait(x, '#e8e4d8', 8, [90, 32], [48, 84]); x.strokeStyle = '#ffc63a'; x.lineWidth = 7; for (const X of [42, 86]) { x.beginPath(); x.arc(X, 92, 11, 0, 7); x.stroke(); } }],
  ['Horlogerie du Temps perdu', '#3d4a5c', (x) => { rond(x, 64, 64, 38, '#f6f1e6'); trait(x, '#20275c', 7, [64, 64], [64, 38]); trait(x, '#20275c', 7, [64, 64], [82, 74]); rond(x, 64, 64, 5, '#c4264b'); }],
  ['Au bon pied', '#a5523e', (x) => { poly(x, '#3a2418', [46, 28], [72, 28], [74, 68], [100, 80], [100, 96], [46, 96]); x.fillStyle = '#ffc63a'; x.fillRect(46, 28, 26, 9); }],
  ['Épicerie Zeller', '#4f7a3a', (x) => { rond(x, 52, 72, 21, '#c4264b'); rond(x, 76, 72, 21, '#c4264b'); trait(x, '#3a2418', 6, [64, 54], [68, 34]); ovale(x, 82, 36, 14, 7, '#8fb58a', -0.4); }],
  ['Chez Munster, fromages', '#c98f2f', (x) => { poly(x, '#ffd96a', [26, 84], [102, 84], [102, 56], [74, 38]); for (const [a, b, r] of [[52, 74, 6], [78, 68, 8], [92, 78, 4]]) rond(x, a, b, r, '#c98f2f'); }],
  ['Tissus Schnell', '#c4264b', (x) => { x.fillStyle = '#7a4a2a'; x.fillRect(38, 32, 52, 12); x.fillRect(38, 86, 52, 12); x.fillStyle = '#ffc63a'; x.fillRect(46, 44, 36, 42); for (let i = 0; i < 5; i++) trait(x, '#d98f2f', 2, [46, 50 + i * 8], [82, 46 + i * 8]); }],
  ['Aux trois clés', '#5a6b3f', (x) => { x.strokeStyle = '#ffc63a'; x.lineWidth = 8; x.beginPath(); x.arc(64, 42, 15, 0, 7); x.stroke(); trait(x, '#ffc63a', 8, [64, 57], [64, 100], [80, 100]); trait(x, '#ffc63a', 8, [64, 86], [78, 86]); }],
  ['Pharmacie du Temple', '#1d7a6e', (x) => { x.fillStyle = '#f6f1e6'; x.fillRect(52, 28, 24, 72); x.fillRect(28, 52, 72, 24); }],
  ['Café du Coin', '#6b3a2a', (x) => { poly(x, '#f6f1e6', [36, 50], [84, 50], [76, 88], [44, 88]); x.strokeStyle = '#f6f1e6'; x.lineWidth = 6; x.beginPath(); x.arc(86, 64, 10, -1.5, 1.6); x.stroke(); for (const X of [52, 68]) trait(x, '#e8c9a0', 4, [X, 42], [X + 4, 34], [X, 26]); }],
];
// Tissus imprimés pendus dans les rues marchandes.
const TISSUS = [['#c4264b', ['#ffe6c4', '#ffc63a', '#7a1430']], ['#20275c', ['#cfe0ff', '#ffc63a', '#5670c4']], ['#ffc63a', ['#c4264b', '#fff6dc', '#b9801a']], ['#f3ead6', ['#c4264b', '#20275c', '#8fb58a']], ['#1d7a6e', ['#ffe6c4', '#ffc63a', '#0f4a42']], ['#e0603f', ['#fff2dc', '#20275c', '#a83a20']], ['#7a3f97', ['#ffd9ec', '#ffc63a', '#4a2160']], ['#cfe0ea', ['#5670c4', '#c4264b', '#8fb0c8']]];
const PETITES = [['Bal du samedi', '#c4264b', '#fff2c9'], ['Marché', '#2f6b57', '#fff2c9'], ['Chorale', '#20275c', '#ffc63a'], ['Belote', '#ffc63a', '#20275c'], ['Chat perdu', '#f3ead6', '#2a2228'], ['Brocante', '#e0603f', '#fff6dc'], ['Vélo à vendre', '#cfe0ea', '#24476b'], ['Fête du quartier', '#7a3f97', '#ffd9ec']];

// ---------- Images de la ville du rire ----------
const rayons = (x, l, h, cx, cy, c1, c2, n = 20) => { x.fillStyle = c1; x.fillRect(0, 0, l, h); for (let i = 0; i < n; i += 2) poly(x, c2, [cx, cy], [cx + Math.cos(i / n * 6.283) * l * 1.5, cy + Math.sin(i / n * 6.283) * l * 1.5], [cx + Math.cos((i + 1) / n * 6.283) * l * 1.5, cy + Math.sin((i + 1) / n * 6.283) * l * 1.5]); };
const FRESQUES = [
  (x, l, h) => { x.fillStyle = '#20275c'; x.fillRect(0, 0, l, h); for (let i = 0; i < 16; i++) rond(x, 256 + Math.cos(i / 16 * 6.283) * 236, 256 + Math.sin(i / 16 * 6.283) * 226, 11, '#ffc63a'); bouche(x, 256, 258, 196); },
  (x, l, h) => { rayons(x, l, h, 210, 200, '#ffc63a', '#ffd970'); micro(x, 205, 170, 1.75, '#e8e4d8', '#c4264b', -0.5); },
  (x, l, h) => { x.fillStyle = '#2f8f83'; x.fillRect(0, 0, l, h); ovale(x, 256, 470, 330, 110, '#1d6b60'); cigogne(x, 210, 300, 2.25); trait(x, '#5a0f22', 12, [318, 196], [352, 218], [392, 204]); texteAjuste(x, 'Ha !', 390, 90, 200, 110); x.fillStyle = '#ffc63a'; texteAjuste(x, 'Ha !', 386, 86, 200, 110); },
  (x, l, h) => { x.fillStyle = '#c4264b'; x.fillRect(0, 0, l, h); for (const [i, c] of [[0, '#ffc63a'], [1, '#ffffff'], [2, '#ffc63a']]) { x.fillStyle = '#7a1430'; texteAjuste(x, 'HA HA', 264, 104 + i * 156, 470, 168); x.fillStyle = c; texteAjuste(x, 'HA HA', 256, 96 + i * 156, 470, 168); } },
  (x, l, h) => { rayons(x, l, h, 256, 260, '#5670c4', '#6d86d6', 24); ovale(x, 256, 250, 200, 214, '#3a2418'); ovale(x, 256, 284, 132, 158, '#d29b74'); for (const k of [-1, 1]) { x.strokeStyle = '#2a1a14'; x.lineWidth = 11; x.beginPath(); x.arc(256 + k * 56, 252, 26, 3.5, 5.9); x.stroke(); ovale(x, 256 + k * 88, 316, 24, 16, '#e08a72'); } bouche(x, 256, 356, 70); x.fillStyle = '#ffc63a'; x.fillRect(180, 446, 152, 66); },
  (x, l, h) => { rayons(x, l, h, 256, 256, '#f3ead6', '#ecdcb8'); x.strokeStyle = '#b8692f'; x.lineWidth = 46; for (const [a, b, r] of [[178, 214, 84], [334, 214, 84], [256, 318, 84]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); } for (const X of [178, 334]) { rond(x, X, 214, 40, '#fff'); rond(x, X + 8, 222, 17, '#2a2228'); } rond(x, 256, 262, 34, '#e0203f'); bouche(x, 256, 346, 58); },
];

export const obstacles = []; // { x, z, hw, hd, rot } ou { x, z, r }
export const lieux = {};
export const empreintes = []; // pour le plan

const dedans = (o, x, z, m = 0) => {
  const dx = x - o.x, dz = z - o.z, portee = (o.r ?? o.hw + o.hd) + m;
  if (dx > portee || dx < -portee || dz > portee || dz < -portee) return false; // trop loin : inutile de tourner le repère
  if (o.r !== undefined) return dx * dx + dz * dz < (o.r + m) ** 2;
  const co = Math.cos(o.rot), si = Math.sin(o.rot);
  return Math.abs(dx * co - dz * si) < o.hw + m && Math.abs(dx * si + dz * co) < o.hd + m;
};
// Rangement par cases de 6 m : on n’interroge que les voisins au lieu de parcourir toute la ville à chaque pas.
const PAS = 6, COTE = 50;
class Grille {
  constructor(liste) { this.liste = liste; this.vider(); }
  vider() { this.cases = Array.from({ length: COTE * COTE }, () => []); this.n = 0; }
  // Les nouveaux venus sont rangés à la première question ; après un retrait, on range tout de nouveau.
  aJour() {
    if (this.n > this.liste.length) this.vider();
    while (this.n < this.liste.length) {
      const o = this.liste[this.n++], c = Math.abs(Math.cos(o.rot ?? 0)), s = Math.abs(Math.sin(o.rot ?? 0)), ex = o.r ?? o.hw * c + o.hd * s, ez = o.r ?? o.hw * s + o.hd * c, [i0, i1, j0, j1] = [o.x - ex, o.x + ex, o.z - ez, o.z + ez].map(Grille.rang);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.cases[j * COTE + i].push(o);
    }
  }
  static rang(v) { return Math.max(0, Math.min(COTE - 1, Math.floor(v / PAS) + COTE / 2)); }
  touche(x, z, m) {
    this.aJour(); const i0 = Grille.rang(x - m), i1 = Grille.rang(x + m), j0 = Grille.rang(z - m), j1 = Grille.rang(z + m);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const l = this.cases[j * COTE + i]; for (let k = 0; k < l.length; k++) if (dedans(l[k], x, z, m)) return l[k]; }
    return null;
  }
}
const grille = new Grille(obstacles);
export const heurte = (x, z, m = 0) => grille.touche(x, z, m) !== null;
/** Les obstacles à moins de « portee » mètres, rangés dans « liste » (réutilisée d’une image à l’autre). */
export function voisinage(x, z, portee, liste = []) {
  grille.aJour(); liste.length = 0; const i0 = Grille.rang(x - portee), i1 = Grille.rang(x + portee), j0 = Grille.rang(z - portee), j1 = Grille.rang(z + portee);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const o of grille.cases[j * COTE + i]) if (!liste.includes(o)) liste.push(o);
  return liste;
}
const retirer = (l) => { for (const o of l) { const i = obstacles.indexOf(o); if (i >= 0) obstacles.splice(i, 1); } grille.vider(); };

// Limites de la ville : un octogone un peu plus large que le boulevard.
const BORD = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * Math.PI / 4), Math.sin((i + 0.5) * Math.PI / 4)]), LIMITE = R_ANNEAU * 0.9239 + 8.4;
// Repousse un cercle hors des obstacles.
export function degage(p, rayon) {
  grille.aJour(); const i0 = Grille.rang(p.x - rayon), i1 = Grille.rang(p.x + rayon), j0 = Grille.rang(p.z - rayon), j1 = Grille.rang(p.z + rayon);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const l = grille.cases[j * COTE + i];
    for (let k = 0; k < l.length; k++) {
      const o = l[k], dx = p.x - o.x, dz = p.z - o.z, portee = (o.r ?? o.hw + o.hd) + rayon;
      if (dx > portee || dx < -portee || dz > portee || dz < -portee) continue;
      if (o.r !== undefined) {
        const d = Math.hypot(dx, dz), lim = o.r + rayon;
        if (d < lim && d > 1e-4) { p.x = o.x + dx / d * lim; p.z = o.z + dz / d * lim; }
        continue;
      }
      const co = Math.cos(o.rot), si = Math.sin(o.rot);
      let lx = dx * co - dz * si, lz = dx * si + dz * co;
      const px = o.hw + rayon - Math.abs(lx), pz = o.hd + rayon - Math.abs(lz);
      if (px > 0 && pz > 0) {
        if (px < pz) lx += Math.sign(lx || 1) * px; else lz += Math.sign(lz || 1) * pz;
        p.x = o.x + lx * co + lz * si; p.z = o.z - lx * si + lz * co;
      }
    }
  }
  for (const [c, s] of BORD) { const k = p.x * c + p.z * s - LIMITE; if (k > 0) { p.x -= c * k; p.z -= s * k; } }
}

const distSegment = (px, pz, [ax, az], [bx, bz]) => {
  const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz)));
  return Math.hypot(px - ax - ux * t, pz - az - uz * t);
};
// Tous les tronçons de rue, prêts pour des milliers de mesures. demi : demi-largeur, trottoir compris.
const TRONCONS = RUES.flatMap((r) => r.pts.slice(1).map((b, i) => { const a = r.pts[i], ux = b[0] - a[0], uz = b[1] - a[1]; return { id: r.id, ax: a[0], az: a[1], ux, uz, k: 1 / (ux * ux + uz * uz), demi: r.l / 2 + r.t, chaussee: r.l / 2 }; }));
const distTroncon = (s, x, z) => { const t = Math.max(0, Math.min(1, ((x - s.ax) * s.ux + (z - s.az) * s.uz) * s.k)), a = x - s.ax - s.ux * t, b = z - s.az - s.uz * t; return Math.sqrt(a * a + b * b); };
/** Distance au bord de la rue ou de la place la plus proche ; négative quand on est dessus. */
const distRue = (x, z) => { let m = Math.max(Math.abs(x) - PLACE.x, Math.abs(z) - PLACE.z); for (const s of TRONCONS) { const d = distTroncon(s, x, z) - s.demi; if (d < m) m = d; } return m; };

// ---------- Matière commune ----------
// Toute la ville partage un seul matériau. La classe d’une surface dit quelle teinte de saison et quelle lueur de nuit elle prend.
const C = { mur: 0, fenetre: 1, vitrail: 2, verdure: 3, fleurs: 4, gazon: 5, route: 6, pave: 7, dalle: 8, plaine: 9, feuille: 10, bulbe: 11, image: 12, nom: 13, fresque: 14, ampoule: 15, or: 16 }, NB = 17;
const teintes = { value: Array.from({ length: NB }, () => new THREE.Vector3(1, 1, 1)) }, lueurs = { value: Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 0, 0)) }; // lueur : couleur fixe, puis part de la couleur propre
const PALETTE = new THREE.Color(), teinter = (classe, couleur, k = 1) => { PALETTE.set(couleur); teintes.value[classe].set(PALETTE.r * k, PALETTE.g * k, PALETTE.b * k); }, luire = (classe, couleur, k = 1, propre = 0) => { PALETTE.set(couleur); lueurs.value[classe].set(PALETTE.r * k, PALETTE.g * k, PALETTE.b * k, propre); };
teintes.value[C.ampoule].set(0, 0, 0); luire(C.ampoule, '#000000', 0, 1); luire(C.or, '#5a3a00', 0.5);
/** sol : pavés posés d’après la position. voile : ce qui frôle la caméra s’efface en trame, pour ne jamais cacher le joueur. */
function matiere({ map = null, sol = false, voile = false, decoupe = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map, alphaTest: decoupe ? 0.5 : 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.teintes = teintes; s.uniforms.lueurs = lueurs;
    s.vertexShader = s.vertexShader.replace('void main() {', `uniform vec3 teintes[${NB}];\nuniform vec4 lueurs[${NB}];\nvarying vec3 vLueur;\n${sol ? 'varying float vPave;' : ''}\nvoid main() {\nint genre = int(color.a * 255. + .5);`)
      .replace('#include <color_vertex>', 'vec3 brut = color.rgb * color.rgb; vLueur = lueurs[genre].rgb + lueurs[genre].w * brut; vColor = vec4(brut * teintes[genre], 1.);\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb *= instanceColor.rgb;\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = teintes[genre].r < 0. ? vec3(0.) : position;'); // une teinte négative efface la classe
    if (sol) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `vPave = genre == ${C.pave} || genre == ${C.dalle} ? 1. : 0.; vMapUv = genre == ${C.dalle} ? mat2(.8253, .5646, -.5646, .8253) * position.xz / 2.2 : position.xz / 3.2;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vLueur;\n${sol ? 'varying float vPave;' : ''}\nvoid main() {`).replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vLueur;');
    if (sol) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(vec3(1.), texture2D(map, vMapUv).rgb, vPave);');
    else if (map) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= sampledDiffuseColor.rgb;');
    if (voile) s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', 'float pres = smoothstep(4.75, 6.6, length(vViewPosition)); if (pres < 1. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > pres + 0.06) discard;');
  };
  m.customProgramCacheKey = () => `ville${sol}${voile}${!!map}`; return m;
}
// Une lampe éteinte, ou une face qui tourne le dos au soleil, ne coûte rien à la carte graphique.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin
  .replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'if ( pointLight.color.r + pointLight.color.g + pointLight.color.b > 0.0 ) {\n\t\tgetPointLightInfo( pointLight, geometryPosition, directLight );')
  .replace(/(vPointShadowCoord\[ i \], pointLightShadow\.shadowCameraNear[^\n]*\n\s*#endif\s*\n\s*RE_Direct\([^\n]*\n)/, '$1\t\t}\n')
  .replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', 'directLight.color *= ( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap');

/** Construit la ville d’un trait. */
export function construireVille(scene) { const e = batir(scene); for (;;) { const { done, value } = e.next(); if (done) return value; } }
/** La même, en rendant la main au navigateur toutes les 14 ms. avance(part) : où l’on en est, de 0 à 1. */
export async function construireVilleParEtapes(scene, avance = null) {
  const e = batir(scene), relais = new MessageChannel(); let etape = null, t = performance.now(), fait = 0; relais.port1.onmessage = () => etape();
  for (;;) { const { done, value } = e.next(); if (done) { relais.port1.close(); return value; } fait = value ?? fait; if (performance.now() - t < 14) continue; avance?.(fait); await new Promise((ok) => { etape = ok; relais.port2.postMessage(0); }); t = performance.now(); }
}
function* batir(scene) {
  const rnd = hasard(1746);
  // murs : volumes qui portent ombre ; plat : tout ce qui est peint ou posé sur un mur ; verdure et fleurs suivent les saisons.
  const murs = new Geo(), plat = new Geo(), sol = new Geo(), dalles = new Geo(), gazon = new Geo(), eau = new Geo(), vitres = plat, allumees = new Geo(), vitraux = new Geo(), verdure = new Geo(), herbes = new Geo(), fleurs = new Geo(), images = new GeoImage(), noms = new GeoImage(), lointain = new Geo();
  // vitres et plat ne font qu’un : une vitre éteinte est une surface peinte comme une autre.
  for (const g of [plat, allumees, vitraux, verdure, herbes, fleurs, images, noms]) g.m = murs.m; // un seul repère : ce qu’on pose sur une maison la suit
  const rf = hasard(2026), maisons = [], boutiques = [], saules = []; // rf : second hasard, pour enrichir la ville sans déplacer ses maisons
  const ancienne = new Planche(2048, 2048), enseignePeinte = (fond, encre, texte, taille = 0.8) => (x, l, h) => { x.fillStyle = fond; x.fillRect(0, 0, l, h); x.fillStyle = encre; texteAjuste(x, texte, l / 2, h * 0.54, l * 0.94, h * taille); };
  const reclames = RECLAMES.map((d, i) => ancienne.image(512, 384, reclame(d, i))), tissus = TISSUS.map(([f, e], i) => ancienne.image(256, 384, (x, l, h) => indienne(x, l, h, f, e, 64, i + 2)));
  const petites = PETITES.map(([t, f, e], i) => ancienne.image(128, 180, (x, l, h) => { x.fillStyle = f; x.fillRect(0, 0, l, h); x.fillStyle = e; texteAjuste(x, t, l / 2, 26, 112, 30); if (i % 4 === 0) { rond(x, 64, 92, 32, e); rond(x, 64, 92, 18, f); } else if (i % 4 === 1) for (let k = 0; k < 6; k++) rond(x, 34 + (k % 3) * 30, 78 + Math.floor(k / 3) * 30, 12, e); else if (i % 4 === 2) poly(x, e, [64, 50], [98, 126], [30, 126]); else for (let k = 0; k < 4; k++) x.fillRect(22, 58 + k * 20, 84 - k * 12, 10); x.fillStyle = e; x.fillRect(18, 144, 92, 6); x.fillRect(30, 158, 68, 6); }));
  const guinguette = ancienne.image(512, 68, enseignePeinte('#f6f1e6', '#20275c', 'La Guinguette du canal')), devantures = [...BOUTIQUES, ...['Boulangerie Keller', 'Livres d’occasion', 'La Rose du Bollwerk', 'Salon Monique', 'Montres et réveils', 'Cordonnerie Meyer', 'Primeurs du canal', 'La Cave à comté', 'Laines et boutons', 'Bricolage Ritter', 'Herboristerie', 'Salon de thé Lili']].map((b, i) => ancienne.image(384, 44, enseignePeinte(BOUTIQUES[i % 12][1], '#fff6dc', typeof b === 'string' ? b : b[0])));
  const pictos = BOUTIQUES.map(([, c, dessin]) => ancienne.image(128, 128, (x) => { rond(x, 64, 64, 63, '#e8d9b8'); rond(x, 64, 64, 56, c); dessin(x); }));
  const plaquesRue = ['nord', 'est', 'sud', 'ouest', 'sauvage', 'so'].map((id) => ancienne.image(256, 64, (x, l, h) => { x.fillStyle = '#f6f1e6'; x.fillRect(0, 0, l, h); x.fillStyle = '#24407a'; x.fillRect(5, 5, l - 10, h - 10); x.fillStyle = '#f6f1e6'; texteAjuste(x, RUES.find((q) => q.id === id).nom, l / 2, h * 0.54, l - 34, 36, 700); }));
  const racine = new THREE.Group(); scene.add(racine);
  const pris = [], grillePris = new Grille(pris);

  // ---------- Sol ----------
  const pavage = toile(256, 256, (x, l) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, l, l);
    const r = hasard(7);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) {
      const g = 205 + r() * 50; x.fillStyle = `rgb(${g},${g},${g})`;
      x.fillRect(j * 32 + (i % 2) * 16 + 1, i * 16 + 1, 30, 14);
      if (j === 7 && i % 2) x.fillRect(-15, i * 16 + 1, 30, 14);
    }
  });
  pavage.wrapS = pavage.wrapT = THREE.RepeatWrapping; yield 0.12;
  const plaine = new Geo(); plaine.ajoute(new THREE.CircleGeometry(420, 48).rotateX(-Math.PI / 2), '#ffffff', 0, -0.06, 0);
  dalles.ajoute(new THREE.CircleGeometry(122, 48).rotateX(-Math.PI / 2), '#b3a78f', 0, -0.03, 0); // les cours sont pavées, plus serré que les rues

  const ruban = (geo, pts, large, y, couleur) => {
    for (let i = 0; i < pts.length; i++) {
      geo.ajoute(new THREE.CircleGeometry(large / 2, 20).rotateX(-Math.PI / 2), couleur, pts[i][0], y, pts[i][1]);
      if (!i) continue;
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], d = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / d * large / 2, nz = (bx - ax) / d * large / 2;
      geo.quad([ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], couleur);
    }
  };
  const trottoirs = new Geo(), paves = new Geo();
  for (const r of RUES) ruban(trottoirs, r.pts, r.l + r.t * 2, 0.0, r.sable ? '#d8c79f' : '#cfc7bb');
  for (const r of RUES) if (!r.sable && !r.pave) ruban(r.id === 'anneau' ? sol : paves, r.pts, r.l, r.id === 'anneau' ? 0.05 : 0.035, r.id === 'anneau' ? '#6d717c' : '#a39c98');
  ruban(paves, RUES.find((r) => r.id === 'sauvage').pts, 9.4, 0.065, '#d9b99f');
  paves.quad([-PLACE.x, 0.08, PLACE.z], [PLACE.x, 0.08, PLACE.z], [PLACE.x, 0.08, -PLACE.z], [-PLACE.x, 0.08, -PLACE.z], '#dcc7ad');
  // Médaillon au centre de la place, façon tissu imprimé.
  for (let i = 0; i < 16; i++) paves.ajoute(new THREE.CircleGeometry(1.1, 4).rotateX(-Math.PI / 2), i % 2 ? '#b8574a' : '#6b7aa8', 20 + Math.cos(i / 16 * 6.283) * 6.6, 0.1, 5 + Math.sin(i / 16 * 6.283) * 6.6, { ry: -i / 16 * 6.283 });
  for (let t = 4; t < 62; t += 4.2) for (const c of [-1, 1]) { const u = 0.6993, w = 0.7148; paves.ajoute(new THREE.CircleGeometry(0.62, 4).rotateX(-Math.PI / 2), Math.round(t) % 2 ? '#b8574a' : '#6b7aa8', 27 + u * t + w * 3.7 * c, 0.082, -26 - w * t + u * 3.7 * c); } // losanges de la rue du Sauvage
  // Rails
  for (const dec of [-0.72, 0.72]) ruban(sol, oct(R_ANNEAU + dec * 1.08), 0.13, 0.075, '#c9ced6');

  // ---------- Placement ----------
  const zoneLibre = (x, z, hw, hd, rot, marge = 0.3) => {
    const co = Math.cos(rot), si = Math.sin(rot);
    for (const lx of [-1, -0.5, 0, 0.5, 1]) for (const lz of [-1, 0, 1]) {
      const px = x + lx * hw * co + lz * hd * si, pz = z - lx * hw * si + lz * hd * co;
      if (Math.abs(px) < PLACE.x - 0.2 && Math.abs(pz) < PLACE.z - 0.2) return false;
      if (Math.hypot(px + 57, pz + 57) < 17) return false;
      if (pz > 113 && Math.abs(px) < 80) return false;
      for (const s of TRONCONS) if (distTroncon(s, px, pz) < s.demi - 0.25) return false;
      if (grillePris.touche(px, pz, marge)) return false;
    }
    const moi = { x, z, hw, hd, rot }, rayon = Math.hypot(hw, hd) + marge;
    for (const o of pris) {
      if (Math.abs(o.x - x) > rayon + o.hw + o.hd || Math.abs(o.z - z) > rayon + o.hw + o.hd) continue;
      const c2 = Math.cos(o.rot), s2 = Math.sin(o.rot);
      for (const lx of [-1, 0, 1]) for (const lz of [-1, 0, 1]) if (dedans(moi, o.x + lx * o.hw * c2 + lz * o.hd * s2, o.z - lx * o.hw * s2 + lz * o.hd * c2, marge)) return false;
    }
    return true;
  };
  const surBord = ([ax, az], [bx, bz], cote, recul, avance, w, d) => {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * cote, nz = ux * cote;
    return { x: ax + ux * avance + nx * (recul + d / 2), z: az + uz * avance + nz * (recul + d / 2), rot: Math.atan2(-nx, -nz), hw: w / 2, hd: d / 2, L };
  };
  const bordDe = (s) => {
    if (s.bord) return { a: BORDS[s.bord][0], b: BORDS[s.bord][1], c: -1, recul: 0.4 };
    const r = RUES.find((x) => x.id === s.rue), i = s.seg ?? 0;
    return { a: r.pts[i], b: r.pts[i + 1], c: s.c, recul: r.l / 2 + r.t };
  };
  for (const s of SITES) {
    const b = bordDe(s), L = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
    const o = surBord(b.a, b.b, b.c, b.recul, L * s.p, s.w, s.d);
    if (!zoneLibre(o.x, o.z, o.hw - 0.3, o.hd - 0.3, o.rot, 0)) console.warn('Site mal placé :', s.id);
    pris.push(o); obstacles.push(o); empreintes.push({ ...o, site: s.id });
    const fx = Math.sin(o.rot), fz = Math.cos(o.rot);
    lieux[s.id] = { ...s, x: o.x, z: o.z, rot: o.rot, porte: { x: o.x + fx * (s.d / 2 + 1.7), z: o.z + fz * (s.d / 2 + 1.7) }, fx, fz };
  }

  // ---------- Maisons ----------
  const fenetre = (x, y, z, l, h, volet, dos = false, eclaire = 0.45, tirage = rnd) => {
    const s = dos ? -1 : 1;
    plat.plaque(x, y, z + 0.03 * s, l + 0.26, h + 0.26, '#f3ece0', dos);
    (tirage() < eclaire ? allumees : vitres).plaque(x, y, z + 0.06 * s, l, h, VITRE, dos);
    plat.plaque(x, y, z + 0.075 * s, 0.07, h, '#f3ece0', dos);
    if (volet) for (const k of [-1, 1]) plat.plaque(x + k * (l / 2 + 0.36), y, z + 0.08 * s, 0.46, h + 0.1, volet, dos);
  };
  const rebord = (x, y, z, c) => { plat.boite(x, y, z + 0.17, 1.06, 0.17, 0.26, '#7a4a2a'); for (let i = 0; i < 3; i++) { herbes.touffe(x - 0.34 + i * 0.34, y + 0.14, z + 0.18, 0.17, 0.2, '#5f9148'); fleurs.touffe(x - 0.32 + i * 0.32, y + 0.2, z + 0.22, 0.12, 0.19, c); } }; // géraniums
  const maison = (o, opt = {}) => {
    const w = o.hw * 2, d = o.hd * 2, etages = opt.etages ?? (2 + Math.floor(rnd() * 2.6)), rdc = 3.5, H = rdc + (etages - 1) * 2.9;
    const teinte = opt.teinte ?? FACADES[Math.floor(rnd() * FACADES.length)], volet = VOLETS[Math.floor(rnd() * VOLETS.length)], tuile = TUILES[Math.floor(rnd() * TUILES.length)];
    murs.repere(o.x, 0, o.z, o.rot);
    murs.boite(0, 0, 0, w, H, d, teinte);
    murs.boite(0, 0, 0, w + 0.044, 0.6, d + 0.044, '#a99b8b'); // il reste en retrait des portes et des vitrines : à fleur, les deux surfaces scintillaient
    murs.boite(0, H - 0.22, 0, w + 0.24, 0.22, d + 0.24, '#efe6d6');
    const pignon = opt.pignon ?? rnd() < 0.4;
    const ht = pignon ? w * 0.62 : d * 0.5;
    murs.toit(0, H, 0, w, d, ht, tuile, teinte, pignon ? 'z' : 'x');
    if (rnd() < 0.7) { const cx = (rnd() - 0.5) * w * 0.4; murs.boite(cx, H + ht * 0.35, -d * 0.18, 0.7, ht * 0.75, 0.6, '#8c5a48'); }
    const n = Math.max(2, Math.round(w / 2.6)), pas = w / n, fleuri = rf() < 0.55 ? PETALES[Math.floor(rf() * 5)] : null;
    for (let e = 1; e < etages; e++) for (let i = 0; i < n; i++) {
      const x = -w / 2 + pas * (i + 0.5), y = rdc + (e - 1) * 2.9 + 1.45;
      fenetre(x, y, d / 2, 0.95, 1.5, pas > 2.1 ? volet : null); if (fleuri && e < 4) rebord(x, y - 0.98, d / 2, fleuri);
      if (o.dos) fenetre(x, y, -d / 2, 0.95, 1.4, null, true);
    }
    if (pignon) fenetre(0, H + ht * 0.34, d / 2, 0.8, 1.1, null);
    else if (rnd() < 0.55) for (let i = 0; i < n - 1; i++) { // lucarnes
      const x = -w / 2 + pas * (i + 1);
      murs.boite(x, H + ht * 0.16, d * 0.31, 1.15, 1.35, 1.6, teinte); murs.toit(x, H + ht * 0.16 + 1.35, d * 0.31, 1.15, 1.6, 0.6, tuile, teinte, 'z', 0.15);
      vitres.plaque(x, H + ht * 0.16 + 0.75, d * 0.31 + 0.82, 0.7, 0.85, VITRE);
    }
    if (!opt.nu && rnd() < 0.28 && etages > 1) { // colombages
      const bois = '#5a3a2a', z = d / 2 + 0.02;
      for (let e = 1; e < etages; e++) {
        const y = rdc + (e - 1) * 2.9;
        plat.plaque(0, y + 0.1, z, w, 0.2, bois);
        for (let i = 0; i <= n; i++) plat.plaque(Math.max(-w / 2 + 0.1, Math.min(w / 2 - 0.1, -w / 2 + pas * i)), y + 1.45, z, 0.2, 2.9, bois);
      }
      plat.plaque(0, H - 0.3, z, w, 0.2, bois);
    }
    // Rez-de-chaussée
    if (opt.rdc !== false) {
      const boutique = rnd() < 0.55;
      if (boutique) {
        const cb = VOLETS[Math.floor(rnd() * 4)]; boutiques.push({ o, w, d });
        plat.plaque(0, 1.6, d / 2 + 0.03, w - 0.7, 2.9, cb);
        (rnd() < 0.6 ? allumees : vitres).plaque(-w * 0.12, 1.65, d / 2 + 0.06, w * 0.5, 1.9, VITRE);
        vitres.plaque(w * 0.31, 1.35, d / 2 + 0.06, 1, 2.3, VITRE);
        if (rnd() < 0.7) auvent(0, 2.95, d / 2, w - 0.9, 1.25, rnd() < 0.5 ? '#c4264b' : cb, '#f6f1e6');
      } else {
        const x = (rnd() < 0.5 ? -1 : 1) * (w / 2 - 1.3);
        plat.plaque(x, 1.25, d / 2 + 0.03, 1.5, 2.6, '#d8cbb8'); plat.plaque(x, 1.15, d / 2 + 0.06, 1.15, 2.25, volet);
        for (let i = 0; i < n; i++) { const fx = -w / 2 + pas * (i + 0.5); if (Math.abs(fx - x) > 1.5) fenetre(fx, 1.9, d / 2, 0.95, 1.4, volet); }
      }
    }
    maisons.push({ o, w, d, H, ht, etages, teinte, volet, pignon });
    return { w, d, H, ht };
  };
  function auvent(x, y, z, l, p, c1, c2) {
    const n = Math.round(l / 0.6), pas = l / n;
    for (let i = 0; i < n; i++) { const a = x - l / 2 + i * pas; murs.quad([a, y - 0.55, z + p], [a + pas, y - 0.55, z + p], [a + pas, y, z], [a, y, z], i % 2 ? c1 : c2); murs.quad([a, y - 0.8, z + p], [a + pas, y - 0.8, z + p], [a + pas, y - 0.55, z + p], [a, y - 0.55, z + p], i % 2 ? c1 : c2); }
  }
  const rangee = (a, b, cote, recul, opt = {}) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = opt.debut ?? 0.3;
    while (t < L - 4) {
      const w = 6.2 + rnd() * 4, d = 8 + rnd() * 1.5, o = surBord(a, b, cote, recul, t + w / 2, w, d);
      if (zoneLibre(o.x, o.z, o.hw, o.hd, o.rot, 0.02)) { o.dos = rnd() < 0.5; pris.push(o); obstacles.push(o); empreintes.push(o); maison(o, opt); t += w + (rnd() < 0.12 ? 1.6 : 0.04); } else t += 0.8;
    }
  };
  for (const k in BORDS) rangee(BORDS[k][0], BORDS[k][1], -1, 0.4);
  for (const r of ['sauvage', 'est', 'nord', 'sud', 'ouest', 'so'].map((id) => RUES.find((x) => x.id === id))) for (const c of [1, -1]) rangee(r.pts[0], r.pts[1], c, r.l / 2 + r.t);
  for (const id of ['ruelle', 'anneau']) { const r = RUES.find((x) => x.id === id); for (let i = 0; i < 8; i++) for (const c of [1, -1]) rangee(r.pts[i], r.pts[i + 1], c, r.l / 2 + r.t, id === 'anneau' && c === -1 ? { etages: 3 + Math.floor(rnd() * 3) } : {}); }
  // Au loin : des maisons simples, avec des fenêtres du côté de la ville.
  for (let i = 0; i < 230; i++) {
    const t = rnd() * 6.283, r = 142 + rnd() * 90, x = Math.cos(t) * r, z = Math.sin(t) * r; if (z > 106 && z < 136 ) continue;
    const rot = rnd() * 3.14, h = 7 + rnd() * 8, w = 8 + rnd() * 8, d = 8 + rnd() * 4; lointain.repere(x, 0, z, rot);
    lointain.boite(0, 0, 0, w, h, d, FACADES[i % FACADES.length]); lointain.toit(0, h, 0, w, d, d * 0.45, TUILES[i % 5], FACADES[i % FACADES.length]);
    for (let k = 0; k < 4; k++) { const a = rot + k * Math.PI / 2; if (Math.sin(a) * x + Math.cos(a) * z > -r * 0.35) continue; lointain.repere(x, 0, z, a); const l = k % 2 ? d : w, p = (k % 2 ? w : d) / 2 + 0.05, n = Math.floor(l / 2.7); for (let e = 0; e < Math.floor(h / 3); e++) for (let j = 0; j < n; j++) lointain.plaque((j - (n - 1) / 2) * 2.7, 1.9 + e * 3, p, 1.1, 1.5, (i + e * 3 + j) % 5 ? '#4a566c' : '#e8d9b0'); }
  }

  // ---------- Enseignes ----------
  // Les locaux à louer changeront de nom : leur enseigne est un maillage à part. Les autres rejoignent la planche d’images.
  const enseigne = (id, texte, y, l, h, fond, encre, z = 0.14, lumineuse = true) => {
    const s = lieux[id], dessin = (x, W, H) => { x.fillStyle = fond; x.fillRect(0, 0, W, H); x.fillStyle = encre; texteAjuste(x, texte, W / 2, H / 2 + H * 0.03, W * 0.9, H * 0.72); };
    if (!s.local) { murs.repere(s.x, 0, s.z, s.rot); (lumineuse ? noms : images).pose(ancienne.image(510, Math.round(510 * h / l), dessin), 0, y, s.d / 2 + z, l, h); return null; }
    const t = toile(512, Math.round(512 * h / l), dessin), m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0 }));
    m.position.set(s.x + s.fx * (s.d / 2 + z), y, s.z + s.fz * (s.d / 2 + z)); m.rotation.y = s.rot; racine.add(m); neons.push(m.material);
    return m;
  };
  const neons = [];
  const local = (id) => { const s = lieux[id]; murs.repere(s.x, 0, s.z, s.rot); return s; };
  const grille = (w, y0, etages, h, z, l, ht, volet = null, trou = () => false, pas = 2.8) => { const n = Math.floor((w - 1) / pas); for (let e = 0; e < etages; e++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * pas; if (!trou(x, e)) fenetre(x, y0 + e * h, z, l, ht, volet); } };
  const cyl = (r1, r2, h, n = 8) => new THREE.CylinderGeometry(r1, r2, h, n);

  { // Hôtel de ville : façade rouge peinte, double escalier, pierre du Klapperstein
    const s = local('mairie'), w = s.w, d = s.d, r = '#c0563f';
    murs.boite(0, 0, 0, w, 11, d, r); murs.toit(0, 11, 0, w, d, 7.5, '#7c4136', r, 'x', 0.7);
    murs.boite(0, 10.6, 0, w + 0.5, 0.4, d + 0.5, '#f0dfb8');
    for (const y of [3.7, 7.3]) plat.plaque(0, y, d / 2 + 0.03, w, 0.34, '#f0cf7e');
    for (let i = 0; i < 7; i++) plat.plaque(-w / 2 + 0.35 + i * (w - 0.7) / 6, 5.4, d / 2 + 0.035, 0.4, 10.4, '#f0cf7e');
    for (let e = 0; e < 3; e++) for (let i = 0; i < 6; i++) { const x = -w / 2 + 0.35 + (i + 0.5) * (w - 0.7) / 6; if (e === 1 && (i === 2 || i === 3)) continue; fenetre(x, 2 + e * 3.55, d / 2, 1.25, 1.9, null); if (e) murs.ajoute(new THREE.ConeGeometry(0.8, 0.5, 3), '#f0cf7e', x, 3.35 + e * 3.55, d / 2 + 0.05, { sz: 0.1 }); }
    plat.plaque(0, 5.4, d / 2 + 0.05, 2.4, 3.2, '#f0cf7e'); plat.plaque(0, 5.2, d / 2 + 0.08, 1.9, 2.8, '#3f5a3c');
    for (const k of [-1, 1]) for (let i = 0; i < 8; i++) murs.boite(k * (1.6 + i * 0.6), 0, d / 2 + 0.85, 0.62, 3.6 - i * 0.45, 1.5, '#d9c6a6');
    murs.boite(0, 0, d / 2 + 0.85, 2.7, 3.6, 1.7, '#d9c6a6'); murs.boite(0, 3.6, d / 2 + 1.6, 2.9, 0.9, 0.14, '#8a7a64');
    murs.toit(0, 7.2, d / 2 + 0.7, 2.9, 1.6, 1.3, '#7c4136', '#f0cf7e', 'z', 0.2); for (const k of [-1, 1]) murs.ajoute(cyl(0.1, 0.1, 3.6), '#f0dfb8', k * 1.25, 5.4, d / 2 + 1.4);
    murs.ajoute(new THREE.SphereGeometry(0.42, 7, 6), '#8d8d8d', w / 2 - 1.1, 7.2, d / 2 + 0.45, { sy: 1.2 }); // la pierre des bavards
    murs.boite(0, 14.5, 0, 2, 4, 2, '#f0dfb8'); murs.ajoute(new THREE.ConeGeometry(1.7, 4, 8), '#4d7a6b', 0, 20.4, 0);
    obstacles.push({ x: s.x + s.fx * (d / 2 + 0.8), z: s.z + s.fz * (d / 2 + 0.8), hw: 6, hd: 0.9, rot: s.rot }); s.porte.x += s.fx * 1.4; s.porte.z += s.fz * 1.4;
  }
  // Un vitrail : du plomb sombre, des losanges de verre et une petite rose. La nuit, il luit doucement de l’intérieur.
  const VERRES = [['#8f2f45', '#c9803a', '#5a2440', '#d9b25a'], ['#2f5a86', '#4f8f8a', '#27406b', '#c9a24a'], ['#a8742f', '#7a3a2f', '#d9b86a', '#3f6b5a']];
  const vitrail = (x, z, dos, n) => {
    const v = VERRES[n % 3], e = dos ? -0.03 : 0.03, sens = (p) => (dos ? p.reverse() : p), rc = hasard(n + 31), l = 1.7 / 3, h = 7 / 9;
    plat.plaque(x, 6.6, z, 1.7, 7, '#2a2430', dos); plat.ajoute(new THREE.CircleGeometry(0.85, 12), '#2a2430', x, 10.1, z, { ry: dos ? Math.PI : 0 });
    for (let j = 0; j < 9; j++) for (let i = 0; i < 3; i++) { const a = x - 0.85 + (i + 0.5) * l, b = 3.1 + (j + 0.5) * h, m = l / 2 - 0.035, q = h / 2 - 0.035, c = v[(i + j) % 2 ? Math.floor(rc() * 2) : 2 + Math.floor(rc() * 2)];
      vitraux.quad(...sens([[a - m, b, z + e], [a, b - q, z + e], [a + m, b, z + e], [a, b + q, z + e]]), c); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [[a + s * m, b + t * 0.05, z + e], [a + s * m, b + t * q, z + e], [a + s * 0.05, b + t * q, z + e]]; vitraux.tri(...sens(s * t > 0 ? p : p.reverse()), v[(i + j + (t > 0 ? 1 : 0)) % 4]); } }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.08, b = a + Math.PI / 4 - 0.16, p = (t, r) => [x + Math.cos(t) * r, 10.1 + Math.sin(t) * r, z + e]; vitraux.quad(...sens([p(a, 0.26), p(a, 0.76), p(b, 0.76), p(b, 0.26)]), v[i % 4]); }
    vitraux.ajoute(new THREE.CircleGeometry(0.2, 8, 0, Math.PI), v[3], x, 10.13, z + e, { ry: dos ? Math.PI : 0 });
  };
  yield 0.3;
  { // Temple Saint-Étienne
    const g = '#d8b89a', fonce = '#c09c7e', cx = -9, cz = -7; murs.repere(cx, 0, cz, 0);
    murs.boite(2, 0, 0, 26, 13, 11, g); murs.toit(2, 13, 0, 26, 11, 9, '#5f7a63', g, 'x', 0.6);
    murs.boite(-14, 0, 0, 8, 27, 8, g); for (const y of [9, 18, 26.4]) murs.boite(-14, y, 0, 8.5, 0.6, 8.5, fonce);
    murs.ajoute(new THREE.ConeGeometry(4.4, 25, 8), '#6f8f7a', -14, 39.5, 0, { ry: Math.PI / 8 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { murs.boite(-14 + a * 3.7, 27, b * 3.7, 0.9, 3, 0.9, fonce); murs.ajoute(new THREE.ConeGeometry(0.75, 3.4, 4), fonce, -14 + a * 3.7, 31.7, b * 3.7, { ry: Math.PI / 4 }); }
    for (let i = 0; i < 6; i++) { const x = -7 + i * 4.3; for (const k of [-1, 1]) { murs.boite(x - 1.6, 0, k * 6.1, 0.8, 12, 1.3, fonce); murs.ajoute(new THREE.ConeGeometry(0.6, 2.4, 4), fonce, x - 1.6, 13.2, k * 6.1, { ry: Math.PI / 4 }); { vitrail(x + 0.6, k * 5.56, k < 0, i); } } }
    for (const k of [-1, 1]) { plat.plaque(-14, 13.5, k * 4.06, 2.2, 5, '#4a3a35', k < 0); murs.ajoute(new THREE.CircleGeometry(1.5, 16), '#f3ecd8', -14, 22, k * 4.08, { ry: k < 0 ? Math.PI : 0 }); plat.plaque(-14, 22.5, k * 4.12, 0.16, 1.1, '#20275c', k < 0); plat.plaque(-13.6, 22, k * 4.12, 0.8, 0.16, '#20275c', k < 0); }
    murs.boite(-18.1, 0, 0, 0.3, 5, 3.4, '#5a3a2a');
    // Nid de cigogne
    murs.ajoute(cyl(1.1, 0.7, 0.6, 9), '#7a5c3a', 11, 22.2, 0); murs.ajoute(new THREE.SphereGeometry(0.42, 8, 6), '#ffffff', 11, 23.3, 0, { sx: 1.5 }); murs.ajoute(cyl(0.07, 0.09, 0.9), '#ffffff', 11.5, 23.9, 0, { rz: -0.3 }); murs.ajoute(new THREE.SphereGeometry(0.17, 7, 6), '#ffffff', 11.65, 24.35, 0); murs.ajoute(new THREE.ConeGeometry(0.06, 0.7, 5), '#e0603f', 12.1, 24.3, 0, { rz: -1.7 });
    const ob = [{ x: cx + 2, z: cz, hw: 13.2, hd: 6.8, rot: 0 }, { x: cx - 14, z: cz, hw: 4.4, hd: 4.4, rot: 0 }]; obstacles.push(...ob); empreintes.push(...ob.map((o) => ({ ...o, site: 'temple' })));
  }
  { const s = local('bretzel'); maison({ x: s.x, z: s.z, hw: s.w / 2, hd: s.d / 2, rot: s.rot }, { etages: 3, teinte: '#f0c052', rdc: false, pignon: true });
    plat.plaque(0, 1.65, s.d / 2 + 0.03, s.w - 0.6, 3, '#5a2c2a'); allumees.plaque(-2, 1.7, s.d / 2 + 0.06, 4, 2, VITRE); allumees.plaque(3.1, 1.4, s.d / 2 + 0.06, 1.2, 2.4, VITRE);
    auvent(0, 3.2, s.d / 2, s.w - 0.8, 1.5, '#c4264b', '#fff4dc');
    enseigne('bretzel', 'Le Bretzel penché', 3.75, 7, 0.8, '#5a2c2a', '#ffc63a');
    murs.ajoute(new THREE.TorusGeometry(0.62, 0.15, 7, 14), '#b8692f', s.w / 2 - 0.9, 5.6, s.d / 2 + 0.9, { ry: Math.PI / 2, rz: 0.3 }); murs.ajoute(new THREE.TorusGeometry(0.34, 0.13, 6, 12), '#b8692f', s.w / 2 - 0.9, 5.45, s.d / 2 + 0.75, { ry: Math.PI / 2 }); murs.boite(s.w / 2 - 0.9, 6.4, s.d / 2 + 0.5, 0.08, 0.08, 1.2, '#222');
    for (let i = 0; i < 4; i++) terrasse(i % 2 ? -1.9 : -4.6, s.d / 2 + (i < 2 ? 3.4 : 6), s, i); }
  function terrasse(lx, lz, s, i) {
    murs.repere(s.x, 0, s.z, s.rot); murs.ajoute(cyl(0.5, 0.5, 0.06, 12), '#f6f1e6', lx, 0.82, lz); murs.ajoute(cyl(0.05, 0.05, 0.8), '#555', lx, 0.42, lz);
    for (const k of [-1, 1]) { murs.boite(lx + k * 0.9, 0.45, lz, 0.45, 0.06, 0.45, '#7a4a2a'); murs.boite(lx + k * 1.1, 0.45, lz, 0.06, 0.6, 0.45, '#7a4a2a'); murs.boite(lx + k * 0.9, 0.08, lz, 0.3, 0.4, 0.3, '#5a3520'); }
    if (i === 0) { murs.ajoute(cyl(0.05, 0.05, 2.5), '#eee', lx, 1.3, lz); murs.ajoute(new THREE.ConeGeometry(1.7, 0.7, 8), '#c4264b', lx, 2.75, lz); }
    obstacles.push({ x: s.x + lx * Math.cos(s.rot) + lz * Math.sin(s.rot), z: s.z - lx * Math.sin(s.rot) + lz * Math.cos(s.rot), r: 0.9 });
  }
  const colonnade = (w, d, n, h, y0 = 0.6, c = '#efe6d2') => { for (let i = 0; i < n; i++) murs.ajoute(cyl(0.42, 0.5, h, 10), c, -w / 2 + 1 + i * (w - 2) / (n - 1), y0 + h / 2, d / 2 + 1.1); murs.boite(0, 0, d / 2 + 1.1, w, y0, 2.4, '#c9bda8'); murs.boite(0, y0 + h, d / 2 + 0.9, w, 0.8, 2, c); murs.toit(0, y0 + h + 0.8, d / 2 + 0.9, w, 2, 2.1, '#8a8f98', c, 'z', 0.1); };
  { const s = local('tribunal'); murs.boite(0, 0, 0, s.w, 10, s.d, '#e4d6b9'); murs.boite(0, 9.6, 0, s.w + 0.5, 0.6, s.d + 0.5, '#efe6d2'); murs.toit(0, 10.2, 0, s.w, s.d, 3, '#6b7280', '#e4d6b9'); grille(s.w, 7.2, 1, 3, s.d / 2, 1.1, 1.8); colonnade(9, s.d, 5, 5.2); plat.plaque(0, 2.3, s.d / 2 + 0.04, 2, 3.4, '#5a3a2a'); enseigne('tribunal', 'Tribunal', 6.25, 4, 0.6, '#efe6d2', '#20275c', 2.0, false); obstacles.push({ x: s.x + s.fx * (s.d / 2 + 1.1), z: s.z + s.fz * (s.d / 2 + 1.1), hw: 4.5, hd: 1.2, rot: s.rot }); s.porte.x += s.fx * 1.8; s.porte.z += s.fz * 1.8; }
  { const s = local('maison'); maison({ x: s.x, z: s.z, hw: 4, hd: 4, rot: s.rot }, { etages: 3, teinte: '#7fa8c9', rdc: false, pignon: false, nu: true }); plat.plaque(1.6, 1.25, 4.03, 1.6, 2.6, '#f3ece0'); plat.plaque(1.6, 1.15, 4.06, 1.2, 2.3, '#c4264b'); fenetre(-1.4, 1.9, 4, 1.4, 1.5, '#39507e'); }
  { const s = local('banque'); murs.boite(0, 0, 0, s.w, 11, s.d, '#cfd3d6'); murs.boite(0, 11, 0, s.w + 0.4, 0.7, s.d + 0.4, '#9aa3ab'); grille(s.w, 5.6, 2, 3.2, s.d / 2, 1.3, 2); plat.plaque(0, 1.9, s.d / 2 + 0.04, s.w - 1, 3.4, '#2f4f6b'); allumees.plaque(-2, 1.9, s.d / 2 + 0.07, 4.2, 2.4, VITRE); vitres.plaque(2.7, 1.6, s.d / 2 + 0.07, 1.8, 2.8, VITRE); enseigne('banque', 'Crédit rhénan', 3.95, 7, 0.75, '#2f4f6b', '#ffffff'); }
  { const s = local('mercerie'); maison({ x: s.x, z: s.z, hw: s.w / 2, hd: s.d / 2, rot: s.rot }, { etages: 3, teinte: '#c98a9b', rdc: false, pignon: false }); plat.plaque(0, 1.7, s.d / 2 + 0.03, s.w - 0.5, 3.2, '#6d5a7a'); vitres.plaque(-1.6, 1.7, s.d / 2 + 0.06, 4, 2, '#8a8f98'); vitres.plaque(2.7, 1.5, s.d / 2 + 0.06, 1.3, 2.5, '#8a8f98'); s.enseigne = enseigne('mercerie', 'Mercerie Schnell, à louer', 3.65, 6.6, 0.7, '#6d5a7a', '#efe0c4'); }
  { const s = local('radio'); maison({ x: s.x, z: s.z, hw: s.w / 2, hd: s.d / 2, rot: s.rot }, { etages: 4, teinte: '#e9e4da', rdc: false, pignon: false, nu: true }); plat.plaque(0, 1.7, s.d / 2 + 0.03, s.w - 0.5, 3.1, '#e0603f'); allumees.plaque(-1.5, 1.7, s.d / 2 + 0.06, 5, 2, VITRE); vitres.plaque(3.2, 1.5, s.d / 2 + 0.06, 1.3, 2.5, VITRE); enseigne('radio', 'Radio Klapper 98.6', 3.7, 7, 0.8, '#e0603f', '#ffffff'); murs.ajoute(cyl(0.12, 0.3, 11, 5), '#d0d4da', 2, 20, 0); for (let i = 0; i < 3; i++) murs.ajoute(new THREE.TorusGeometry(0.5 + i * 0.35, 0.06, 5, 16), '#c4264b', 2, 25.4, 0); }
  { const s = local('cinema'), w = s.w; murs.boite(0, 0, 0, w, 10, s.d, '#e6dcc6'); murs.boite(0, 0, s.d / 2 - 0.5, 5, 15, 1.4, '#c4264b'); murs.boite(0, 10, 0, w + 0.4, 0.5, s.d + 0.4, '#b9a98a'); murs.boite(0, 3.8, s.d / 2 + 1.2, w - 2, 0.9, 2.6, '#c4264b'); for (let i = 0; i < 5; i++) vitres.plaque(-5.6 + i * 2.8, 1.7, s.d / 2 + 0.24 + (i === 2 ? 0 : -0.18), 2.2, 2.9, '#6a7080'); for (const k of [-1, 1]) plat.plaque(k * 6, 7, s.d / 2 + 0.05, 5, 3.4, '#d9cba9'); s.enseigne = enseigne('cinema', 'Le Rex, à louer', 4.25, w - 2.4, 0.75, '#c4264b', '#ffe7b0', 2.53); }
  for (const [id, texte, teinte, bois, encre] of [['potiers', 'Café des Potiers', '#8fb58a', '#2f5a50', '#f6f1e6'], ['triangle', 'Le Triangle', '#6f8fb5', '#20275c', '#ffc63a']]) { const s = local(id); maison({ x: s.x, z: s.z, hw: s.w / 2, hd: s.d / 2, rot: s.rot }, { etages: 3, teinte, rdc: false, pignon: id === 'triangle' }); plat.plaque(0, 1.65, s.d / 2 + 0.03, s.w - 0.6, 3, bois); allumees.plaque(-1.6, 1.7, s.d / 2 + 0.06, 4, 2, VITRE); allumees.plaque(2.8, 1.4, s.d / 2 + 0.06, 1.2, 2.4, VITRE); auvent(0, 3.2, s.d / 2, s.w - 0.8, 1.1, bois, '#fff4dc'); enseigne(id, texte, 3.72, 6.4, 0.75, bois, encre); }
  { const s = local('hangar'), w = s.w, d = s.d, b = '#a5523e'; murs.boite(0, 0, 0, w, 7, d, b); for (let i = 0; i < 4; i++) { const x = -w / 2 + i * w / 4, l = w / 4; murs.quad([x, 7, d / 2], [x + l, 7, d / 2], [x + l, 10, d / 2], [x, 7, d / 2], b); murs.quad([x + l, 7, -d / 2], [x, 7, -d / 2], [x + l, 10, -d / 2], [x + l, 10, -d / 2], b); murs.quad([x, 7, d / 2], [x + l, 10, d / 2], [x + l, 10, -d / 2], [x, 7, -d / 2], '#6b5a58'); allumees.quad([x + l, 7, d / 2], [x + l, 7, -d / 2], [x + l, 10, -d / 2], [x + l, 10, d / 2], '#7d8fa0'); } murs.ajoute(cyl(0.9, 1.4, 24, 10), '#96493a', -w / 2 + 3, 12, -d / 2 + 3); murs.ajoute(cyl(1.1, 1.1, 0.8, 10), '#e0d3bd', -w / 2 + 3, 23.6, -d / 2 + 3); for (let i = 0; i < 6; i++) { const x = -w / 2 + 2 + i * (w - 4) / 5; if (i === 2 || i === 3) continue; plat.plaque(x, 3.4, d / 2 + 0.03, 2.4, 3.8, '#e0d3bd'); allumees.plaque(x, 3.4, d / 2 + 0.06, 2, 3.4, VITRE); } plat.plaque(0, 2.2, d / 2 + 0.05, 5.2, 4.4, '#2b3a44'); plat.plaque(0, 2.2, d / 2 + 0.07, 0.1, 4.4, '#a9b4bc'); enseigne('hangar', 'Hangar 1746', 5.4, 8, 1.2, '#20275c', '#ffc63a'); }
  { const s = local('atelier'), w = s.w, d = s.d; murs.boite(0, 0, 0, w, 9, d, '#b98a63'); murs.boite(0, 9, 0, w + 0.4, 0.5, d + 0.4, '#8a5f44'); murs.toit(0, 9.5, 0, w * 0.6, d * 0.7, 2.6, '#9db4bd', '#9db4bd'); for (let e = 0; e < 2; e++) for (let i = 0; i < 5; i++) { if (!e && i === 2) continue; plat.plaque(-8 + i * 4, 2.6 + e * 4.1, d / 2 + 0.03, 3.1, 2.9, '#e8d9c0'); vitres.plaque(-8 + i * 4, 2.6 + e * 4.1, d / 2 + 0.06, 2.8, 2.6, '#7d8896'); } plat.plaque(0, 1.8, d / 2 + 0.05, 3, 3.5, '#3d5c52'); s.enseigne = enseigne('atelier', 'Atelier à louer', 4.45, 7, 0.75, '#3d5c52', '#f6f1e6'); }
  { const s = local('theatre'), w = s.w, d = s.d; murs.boite(0, 0, 0, w, 13, d, '#eadfc8'); murs.boite(0, 12.6, 0, w + 0.6, 0.8, d + 0.6, '#d9caa9'); murs.toit(0, 13.4, 0, w, d, 4.5, '#5f7a7a', '#eadfc8'); grille(w, 9.8, 1, 3, d / 2, 1.4, 2.4, null, () => false, 3.2); colonnade(13, d, 6, 7.4); for (let i = 0; i < 3; i++) plat.plaque(-3.6 + i * 3.6, 2.6, d / 2 + 0.05, 2, 4, '#7a2f33'); enseigne('theatre', 'Grand Théâtre', 8.45, 7.5, 0.7, '#d9caa9', '#7a2f33', 1.98, false); obstacles.push({ x: s.x + s.fx * (d / 2 + 1.1), z: s.z + s.fz * (d / 2 + 1.1), hw: 6.5, hd: 1.2, rot: s.rot }); s.porte.x += s.fx * 1.8; s.porte.z += s.fz * 1.8; }
  { const s = local('tisserands'), w = s.w; murs.boite(0, 0, 0, w, 8.5, s.d, '#8fb0b8'); murs.boite(0, 8.5, 0, w + 0.5, 0.5, s.d + 0.5, '#e8e4d8'); for (let i = 0; i < 9; i++) plat.plaque(-w / 2 + 1.2 + i * (w - 2.4) / 8, 6.1, s.d / 2 + 0.03, 1.2, 3.4, ['#c4264b', '#20275c', '#ffc63a', '#f6f1e6'][i % 4]); plat.plaque(0, 1.8, s.d / 2 + 0.03, 9, 3.4, '#e8e4d8'); for (let i = 0; i < 4; i++) allumees.plaque(-3.2 + i * 2.13, 1.7, s.d / 2 + 0.06, 1.8, 2.9, VITRE); enseigne('tisserands', 'Salle des Tisserands', 4, 9, 0.8, '#20275c', '#ffffff'); }
  { const s = local('lycee'), w = s.w; murs.boite(0, 0, 0, w, 11, s.d, '#d8c9a8'); murs.boite(0, 11, 0, w + 0.4, 0.5, s.d + 0.4, '#a5523e'); grille(w, 5, 2, 3.4, s.d / 2, 1.6, 2, null, () => false, 3); grille(w, 1.9, 1, 3, s.d / 2, 1.6, 1.8, null, (x) => Math.abs(x) < 3, 3); plat.plaque(0, 1.8, s.d / 2 + 0.05, 4.4, 3.5, '#a5523e'); vitres.plaque(0, 1.6, s.d / 2 + 0.08, 3.4, 3, VITRE); enseigne('lycee', 'Lycée du Bollwerk', 3.8, 8, 0.75, '#a5523e', '#ffffff', 0.2, false); }
  { // Tour de l’Europe : triangulaire, visible de partout
    murs.repere(96, 0, -92, 0.6);
    murs.ajoute(cyl(11, 11, 74, 3), '#d9d6cf', 0, 37, 0); murs.ajoute(cyl(13, 13, 4.4, 3), '#7d8793', 0, 74, 0); murs.ajoute(cyl(12, 12, 1, 3), '#d9d6cf', 0, 77, 0); murs.ajoute(cyl(0.15, 0.3, 11, 5), '#c4264b', 0, 82, 0);
    for (let f = 0; f < 3; f++) for (let e = 0; e < 23; e++) for (let i = 0; i < 6; i++) { const t = f * 2.0944 + Math.PI / 3; murs.repere(96, 0, -92, 0.6 + t); rnd(); const g = rnd() < 0.4 ? allumees : vitres; g.plaque(-7 + i * 2.8, 4 + e * 3, 5.56, 1.9, 1.7, VITRE); }
  }
  yield 0.4;
  // ---------- Flancs et arrières : plus de mur aveugle le long des rues ----------
  const bati = (x, z, m = 0.1) => grillePris.touche(x, z, m) !== null;
  // Huit quartiers, un par grande direction ; chacun a ses murs, ses cours et ses objets.
  const quartierDe = (x, z) => ['est', 'fonderie', 'sud', 'so', 'ouest', 'square', 'nord', 'sauvage'][(Math.round(Math.atan2(z, x) / (Math.PI / 4)) + 8) % 8];
  const poutre = (u1, v1, u2, v2, z, e, c) => { const L = Math.hypot(u2 - u1, v2 - v1), a = -(v2 - v1) / L * e / 2, b = (u2 - u1) / L * e / 2; plat.quad([u1 - a, v1 - b, z], [u2 - a, v2 - b, z], [u2 + a, v2 + b, z], [u1 + a, v1 + b, z], c); };
  const faces = [];
  for (const m of maisons) for (const cote of [-1, 1, 0]) {
    const rot = m.o.rot + (cote ? cote * Math.PI / 2 : Math.PI), z = cote ? m.w / 2 : m.d / 2, l = cote ? m.d : m.w, nx = Math.sin(rot), nz = Math.cos(rot), tx = nz, tz = -nx;
    if (!cote && m.o.dos) continue; // l’arrière a déjà ses fenêtres
    let a = 0, b = 0, debut = null; // plus long morceau de mur devant lequel aucune maison n’est collée
    for (let u = -l / 2 + 0.3; u <= l / 2; u += 0.4) { const vide = u + 0.4 <= l / 2 && !bati(m.o.x + nx * (z + 0.8) + tx * u, m.o.z + nz * (z + 0.8) + tz * u); if (vide) debut ??= u; else if (debut !== null) { if (u - debut > b - a) { a = debut; b = u; } debut = null; } }
    if (b - a < 1.8) continue;
    const c = (a + b) / 2, at = (p) => [m.o.x + nx * (z + p) + tx * c, m.o.z + nz * (z + p) + tz * c]; let libre = 1; while (libre < 14 && !bati(...at(libre))) libre += 1;
    faces.push({ m, rot, z, l, a, b, c, libre, pignon: cote ? !m.pignon : m.pignon, rue: Math.min(distRue(...at(2)), distRue(...at(5))), q: quartierDe(m.o.x, m.o.z), at });
  }
  // Les plus beaux pignons portent une réclame à l’ancienne ; ce sont eux que les fresques du rire recouvriront.
  const pignonsPeints = [];
  for (const f of [...faces].filter((f) => f.b - f.a > 5 && f.libre > 6 && f.rue < 2.5 && f.m.H > 6).sort((p, q) => q.m.H * (q.b - q.a) - p.m.H * (p.b - p.a))) { const [x, z] = f.at(0); if (pignonsPeints.length < 20 && pignonsPeints.every((g) => Math.hypot(g.x - x, g.z - z) > 15)) { f.style = 'r'; const cote = Math.min(f.b - f.a - 0.5, f.m.H - 1.1, 7.4); pignonsPeints.push({ x, z, f, cote, y: 0.8 + cote / 2 }); } }
  const STYLES_MURS = { est: 'bfab', fonderie: 'bbfa', sud: 'lcff', so: 'cclf', ouest: 'bcfb', square: 'llcf', nord: 'cflf', sauvage: 'acaf' };
  const rangFenetres = (f, z, e0, volet) => { const n = Math.max(1, Math.floor((f.b - f.a) / 2.5)), pas = (f.b - f.a) / n; for (let e = e0; e < f.m.etages; e++) for (let i = 0; i < n; i++) fenetre(f.a + pas * (i + 0.5), e ? 3.5 + (e - 1) * 2.9 + 1.45 : 1.9, z, 0.92, e ? 1.45 : 1.35, pas > 2.2 ? volet : null, false, 0.4, rf); };
  const lierre = (f, z, haut) => { const u0 = f.a + (f.b - f.a) * (0.2 + rf() * 0.6), L = Math.min(2.6, (f.b - f.a) * 0.45); for (let i = 0; i < 30; i++) { const v = rf() ** 1.3 * haut, e = L * (1 - v / haut) ** 0.5 + 0.35, u = Math.max(f.a + 0.2, Math.min(f.b - 0.2, u0 + (rf() * 2 - 1) * e)); verdure.ajoute(new THREE.IcosahedronGeometry(0.34 + rf() * 0.36, 0), ['#4f7f3f', '#5f9148', '#3f6f3a', '#7aa04f'][Math.floor(rf() * 4)], u, v + 0.2, z + 0.06, { sz: 0.38, rz: rf() * 3 }); } };
  const collees = (f, z, n) => { for (let i = 0; i < n; i++) images.pose(petites[Math.floor(rf() * petites.length)], f.c + (i - (n - 1) / 2) * 0.86, 1.62 + (rf() - 0.5) * 0.16, z + 0.05, 0.72); };
  let tour = 0;
  for (const f of faces) {
    const { m, z, a, b, l } = f, L = l / 2, proche = f.rue < 7, volet = m.volet; murs.repere(m.o.x, 0, m.o.z, f.rot);
    const style = f.style ?? (proche && f.libre > 2 ? STYLES_MURS[f.q][Math.floor(rf() * 4)] : 'f'), entier = b - a > l - 1.2;
    if (style === 'c' && entier) { // pan de bois avec croix de Saint-André
      const bois = ['#5a3a2a', '#4a2f22', '#6b3a2a'][Math.floor(rf() * 3)], creme = ['#f0e4c8', '#efd6a8', '#f3ead6', '#e8c9a8'][Math.floor(rf() * 4)], n = Math.round(l / 1.45), pas = l / n, sommet = m.H + m.ht;
      plat.plaque(0, (3.5 + m.H) / 2, z + 0.02, l, m.H - 3.5, creme); poutre(-L, m.H - 0.32, L, m.H - 0.32, z + 0.036, 0.22, bois);
      for (let e = 0; e < m.etages - 1; e++) { const y = 3.5 + e * 2.9; poutre(-L, y + 0.11, L, y + 0.11, z + 0.036, 0.22, bois); for (let i = 0; i <= n; i++) { const u = Math.max(0.1 - L, Math.min(L - 0.1, -L + pas * i)); poutre(u, y, u, y + 2.7, z + 0.034, 0.18, bois); } for (let i = 0; i < n; i++) { const u = -L + pas * i; if ((i + e) % 3 === 1) fenetre(u + pas / 2, y + 1.5, z + 0.03, 0.86, 1.35, null, false, 0.4, rf); else if (i === 0 || i === n - 1 || (i + e) % 3 === 0) { poutre(u + 0.1, y + 0.2, u + pas - 0.1, y + 2.6, z + 0.03, 0.14, bois); poutre(u + 0.1, y + 2.6, u + pas - 0.1, y + 0.2, z + 0.031, 0.14, bois); } } }
      if (f.pignon) { plat.tri([-L, m.H, z + 0.02], [L, m.H, z + 0.02], [0, sommet, z + 0.02], creme); const y2 = m.H + m.ht * 0.46, u2 = L * 0.54; poutre(-u2, y2, u2, y2, z + 0.036, 0.2, bois); poutre(0, y2, 0, sommet - 0.4, z + 0.034, 0.18, bois); for (const k of [-1, 1]) { poutre(k * (L - 0.25), m.H, 0, sommet - 0.25, z + 0.037, 0.2, bois); poutre(k * L * 0.42, m.H, k * L * 0.42, y2, z + 0.034, 0.16, bois); poutre(k * L * 0.42, m.H + 0.05, k * 0.75, y2, z + 0.031, 0.14, bois); } fenetre(0, m.H + m.ht * 0.2, z + 0.03, 0.8, 1.05, null, false, 0.4, rf); }
      if (proche) rangFenetres({ a, b, m: { etages: 1 } }, z, 0, volet);
      continue;
    }
    if (style === 'r') { // réclame peinte, chaînage d’angle
      const p = pignonsPeints.find((g) => g.f === f), im = reclames[tour++ % reclames.length], large = Math.min(b - a - 0.5, 6.6); if (entier) for (const k of [-1, 1]) for (let i = 0; i < m.H / 0.62 - 2; i++) plat.plaque(k * (L - (i % 2 ? 0.24 : 0.34)), 0.95 + i * 0.62, z + 0.02, i % 2 ? 0.46 : 0.66, 0.5, '#e6dac4');
      images.pose(im, f.c, p ? Math.max(p.y, large * 0.375 + 1) : Math.max(large * 0.375 + 1, m.H * 0.55), z + 0.04, large); if (m.etages > 3 || (p && f.m.H - large * 0.75 > 4)) rangFenetres(f, z, m.etages - 1, null);
    } else if (style === 'b') { // brique d’atelier, arcs clairs et ancres de fer
      plat.plaque(f.c, m.H / 2, z + 0.015, b - a, m.H - 0.5, ['#a5614a', '#96563f', '#b06e50'][Math.floor(rf() * 3)]); const n = Math.max(1, Math.floor((b - a) / 3)), pas = (b - a) / n;
      for (let e = 0; e < m.etages; e++) for (let i = 0; i < n; i++) { const u = a + pas * (i + 0.5), y = e ? 4.95 + (e - 1) * 2.9 : 1.95; fenetre(u, y, z + 0.02, 1.7, 1.5, null, false, 0.35, rf); plat.plaque(u - 0.45, y, z + 0.1, 0.05, 1.5, '#f3ece0'); plat.plaque(u + 0.45, y, z + 0.1, 0.05, 1.5, '#f3ece0'); plat.plaque(u, y + 0.98, z + 0.045, 2.1, 0.2, '#e0c9a8'); if (e) for (const k of [-0.3, 0.3]) poutre(u + pas / 2 - 0.15, y - 1.1 - k * 0.7, u + pas / 2 + 0.15, y - 1.1 + k * 0.7, z + 0.03 + k * 0.01, 0.06, '#2a2228'); }
    } else { rangFenetres(f, z, proche && style !== 'a' ? 0 : 1, rf() < 0.7 ? volet : null); for (let e = 1; e < m.etages; e++) plat.plaque(f.c, 3.42 + (e - 1) * 2.9, z + 0.02, b - a, 0.14, '#efe6d6'); if (style === 'a') collees(f, z, Math.min(5, Math.floor((b - a) / 1.1))); }
    if (style === 'l') lierre(f, z, m.H * (0.7 + rf() * 0.35));
    if (f.pignon && style !== 'c') { fenetre(0, m.H + m.ht * 0.28, z, 0.8, 1.05, null, false, 0.4, rf); if (rf() < 0.5) plat.ajoute(new THREE.CircleGeometry(0.26, 8), '#f3ece0', 0, m.H + m.ht * 0.68, z + 0.02); }
    if (entier && f.libre > 2 && rf() < 0.6) murs.boite(b - 0.12, 0.3, z + 0.07, 0.1, m.H - 0.4, 0.1, '#7d8a90'); // descente d’eau
  }

  yield 0.5;
  // Flancs des grands bâtiments. k : 1 à droite, -1 à gauche, 2 derrière.
  const cote = (id, k) => { const s = lieux[id]; murs.repere(s.x, 0, s.z, s.rot + k * Math.PI / 2); return [(k === 2 ? s.d : s.w) / 2, k === 2 ? s.w : s.d]; }, non = () => false;
  for (const k of [-1, 1, 2]) {
    { const [z, l] = cote('mairie', k); for (const y of [3.7, 7.3]) plat.plaque(0, y, z + 0.03, l, 0.34, '#f0cf7e'); const n = Math.round(l / 3); for (let i = 0; i <= n; i++) plat.plaque(-l / 2 + 0.35 + i * (l - 0.7) / n, 5.4, z + 0.035, 0.4, 10.4, '#f0cf7e'); for (let e = 0; e < 3; e++) for (let i = 0; i < n; i++) fenetre(-l / 2 + 0.35 + (i + 0.5) * (l - 0.7) / n, 2 + e * 3.55, z, 1.2, 1.9, null, false, 0.4, rf); }
    { const [z, l] = cote('tribunal', k); grille(l, 2.6, 2, 4.2, z, 1.2, 2.4); plat.plaque(0, 4.9, z + 0.03, l, 0.3, '#efe6d2'); }
    { const [z, l] = cote('banque', k); grille(l, 2.2, 3, 3.3, z, 1.3, 2); for (const y of [4, 7.3]) plat.plaque(0, y, z + 0.03, l, 0.22, '#9aa3ab'); }
    { const [z, l] = cote('lycee', k); grille(l, 1.9, 3, 3.3, z, 1.6, 1.9, null, non, 3); plat.plaque(0, 3.6, z + 0.03, l, 0.24, '#a5523e'); }
    { const [z, l] = cote('cinema', k), n = 5; for (let i = 0; i <= n; i++) murs.boite(-l / 2 + 0.4 + i * (l - 0.8) / n, 0, z + 0.05, 0.5, 9.6, 0.16, '#d3c3a0'); for (let i = 0; i < n; i++) { const u = -l / 2 + 0.4 + (i + 0.5) * (l - 0.8) / n; plat.plaque(u, 2, z + 0.03, 1.7, 2.4, '#c4264b'); images.pose(petites[(i + k + 2) % 8], u, 2, z + 0.05, 1.45); fenetre(u, 6.4, z, 0.7, 3, null, false, 0.4, rf); } plat.plaque(0, 9.2, z + 0.03, l, 0.5, '#c4264b'); }
    { const [z, l] = cote('hangar', k), n = Math.round(l / 3.4); for (let i = 0; i <= n; i++) murs.boite(-l / 2 + 0.3 + i * (l - 0.6) / n, 0, z + 0.08, 0.55, 6.8, 0.22, '#8f4636'); for (let i = 0; i < n; i++) { const u = -l / 2 + 0.3 + (i + 0.5) * (l - 0.6) / n; plat.plaque(u, 4, z + 0.03, 2, 3.2, '#e0d3bd'); (rf() < 0.6 ? allumees : vitres).plaque(u, 4, z + 0.06, 1.7, 2.9, VITRE); for (const e of [-0.42, 0.42]) plat.plaque(u + e, 4, z + 0.075, 0.07, 2.9, '#e0d3bd'); plat.plaque(u, 4.3, z + 0.076, 1.7, 0.07, '#e0d3bd'); } plat.plaque(0, 6.7, z + 0.03, l, 0.26, '#e0d3bd'); }
    { const [z, l] = cote('atelier', k), n = Math.round(l / 3.6); for (let e = 0; e < 2; e++) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * l / n; plat.plaque(u, 2.6 + e * 4.1, z + 0.03, 2.8, 2.9, '#e8d9c0'); (rf() < 0.3 ? allumees : vitres).plaque(u, 2.6 + e * 4.1, z + 0.06, 2.5, 2.6, '#7d8896'); for (const c of [-0.42, 0.42]) plat.plaque(u + c, 2.6 + e * 4.1, z + 0.075, 0.07, 2.6, '#e8d9c0'); plat.plaque(u, 2.6 + e * 4.1, z + 0.076, 2.5, 0.07, '#e8d9c0'); } }
    { const [z, l] = cote('theatre', k), n = Math.round(l / 3.6); for (let i = 0; i <= n; i++) murs.boite(-l / 2 + 0.35 + i * (l - 0.7) / n, 0, z + 0.06, 0.6, 12.4, 0.2, '#e0d2b2'); for (let i = 0; i < n; i++) { const u = -l / 2 + 0.35 + (i + 0.5) * (l - 0.7) / n; plat.plaque(u, 7, z + 0.03, 1.9, 4.6, '#d9caa9'); plat.ajoute(new THREE.CircleGeometry(0.95, 10, 0, Math.PI), '#d9caa9', u, 9.3, z + 0.03); allumees.plaque(u, 7, z + 0.06, 1.5, 4.3, VITRE); allumees.ajoute(new THREE.CircleGeometry(0.75, 10, 0, Math.PI), VITRE, u, 9.15, z + 0.06); plat.plaque(u, 7.4, z + 0.075, 0.08, 5, '#d9caa9'); plat.plaque(u, 2.2, z + 0.03, 1.5, 2.1, '#7a2f33'); images.pose(petites[(i * 3 + 7) % 8], u, 2.2, z + 0.05, 1.2); } plat.plaque(0, 4, z + 0.03, l, 0.3, '#d9caa9'); }
    { const [z, l] = cote('tisserands', k), n = Math.round(l / 2.3); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * l / n; for (const e of [0, 1]) images.pose(tissus[(i * 3 + k + 1) % 8], u, 3.85 + e * 2.55, z + 0.05, 1.7); murs.boite(u, 7.8, z + 0.06, 1.9, 0.12, 0.14, '#e8e4d8'); fenetre(u, 1.4, z, 1.3, 1.2, null, false, 0.5, rf); } }
  }

  // ---------- Devantures : nom de la boutique et enseigne en potence ----------
  boutiques.forEach(({ o, w, d }, i) => {
    const n = (i * 5 + Math.floor(i / 12)) % 24, [, couleur] = BOUTIQUES[n % 12], k = i % 2 ? 1 : -1; murs.repere(o.x, 0, o.z, o.rot);
    plat.plaque(0, 3.28, d / 2 + 0.045, w - 0.7, 0.54, couleur); images.pose(devantures[n], 0, 3.28, d / 2 + 0.065, Math.min(w - 1, 4.3));
    const x = k * (w / 2 - 0.35), y = 4.35; murs.barre([x, y + 0.52, d / 2], [x, y + 0.52, d / 2 + 1.15], 0.03, '#23202b', 4); murs.barre([x, y + 1, d / 2], [x, y + 0.54, d / 2 + 0.9], 0.02, '#23202b', 3);
    const m = murs.m.clone(); murs.repere(o.x + (x * Math.cos(o.rot) + (d / 2 + 0.72) * Math.sin(o.rot)), y, o.z + (-x * Math.sin(o.rot) + (d / 2 + 0.72) * Math.cos(o.rot)), o.rot + Math.PI / 2); images.pose(pictos[n % 12], 0, 0, 0.02, 0.92); images.pose(pictos[n % 12], 0, 0, -0.02, 0.92, 0.92, true); murs.m.copy(m);
  });

  // ---------- Au-dessus des rues : chaque quartier a son emblème suspendu ----------
  const rue = (id) => RUES.find((r) => r.id === id);
  const surRue = (id, avance, lateral = 0) => { const r = rue(id), [[ax, az], [bx, bz]] = r.pts, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; return { x: ax + ux * avance - uz * lateral, z: az + uz * avance + ux * lateral, rot: Math.atan2(ux, uz), L, demi: r.l / 2 + r.t }; };
  const cable = (l, y, creux, c = '#3a3a44') => { const f = (x) => y - creux * (1 - (x / l) ** 2); for (let i = 0; i < 6; i++) { const a = -l + i * l / 3, b = a + l / 3; plat.barre([a, f(a), 0], [b, f(b), 0], 0.018, c, 3); } return f; };
  const double = (g, f) => { const debut = g.pos.length; f(); g.envers(debut); };
  const PARAPLUIES = ['#c4264b', '#ffc63a', '#2f8f83', '#5670c4', '#e0603f', '#7a3f97', '#f3ead6'];
  const bretzel = (x, y, z, s) => { for (const [a, b, r] of [[-0.27, 0.1, 0.27], [0.27, 0.1, 0.27], [0, -0.22, 0.25]]) murs.ajoute(new THREE.TorusGeometry(r * s, 0.085 * s, 4, 9), '#b8692f', x + a * s, y + b * s, z); };
  const couronneOr = (x, y, z, s) => { double(murs, () => murs.ajoute(new THREE.CylinderGeometry(0.42 * s, 0.36 * s, 0.3 * s, 8, 1, true), '#e3a92c', x, y, z)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; murs.ajoute(new THREE.ConeGeometry(0.11 * s, 0.34 * s, 4), '#ffc63a', x + Math.cos(a) * 0.4 * s, y + 0.3 * s, z + Math.sin(a) * 0.4 * s); murs.ajoute(new THREE.IcosahedronGeometry(0.06 * s, 0), i % 2 ? '#c4264b' : '#20275c', x + Math.cos(a) * 0.4 * s, y + 0.5 * s, z + Math.sin(a) * 0.4 * s); } };
  const EMBLEMES = {
    sauvage: (l, i) => { const f = cable(l, 7.6, 0.5); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 2.1, t = tissus[(k * 3 + i * 5) % 8]; images.pose(t, x, f(x) - 1.08, 0.02, 1.4, 2.1); images.pose(t, x, f(x) - 1.08, -0.02, 1.4, 2.1, true); } },
    sud: (l, i) => { const f = cable(l, 6.3, 0.4); for (let k = 0; k < 5; k++) { const x = (k - 2) * 1.55, y = f(x) - 0.35, c = PARAPLUIES[(k * 2 + i * 3) % 7]; double(murs, () => murs.ajoute(new THREE.ConeGeometry(0.78, 0.36, 8, 1, true), c, x, y, 0)); murs.barre([x, y + 0.3, 0], [x, y - 0.62, 0], 0.016, '#2a2228', 3); } },
    so: (l) => { const f = cable(l, 6.2, 0.5); for (const x of [-2.2, 0, 2.2]) { murs.barre([x, f(x), 0], [x, f(x) - 0.35, 0], 0.014, '#3a3a44', 3); bretzel(x, f(x) - 0.85, 0, x ? 1 : 1.35); } },
    nord: (l) => { const f = cable(l, 6.3, 0.5); for (const x of [-1.9, 0, 1.9]) { murs.barre([x, f(x), 0], [x, f(x) - 0.45, 0], 0.014, '#3a3a44', 3); couronneOr(x, f(x) - 0.95 + (x ? 0.1 : 0), 0, x ? 1 : 1.3); } },
    ouest: (l) => { for (const k of [-1, 1]) { murs.ajoute(cyl(0.3, 0.3, 1.3, 8), '#ece4d2', k * (l - 0.1), 6, 0, { rx: Math.PI / 2 }); for (const e of [-0.7, 0.7]) murs.ajoute(cyl(0.45, 0.45, 0.1, 9), '#7a4a2a', k * (l - 0.1), 6, e, { rx: Math.PI / 2 }); } PARAPLUIES.forEach((c, i) => { for (const e of [0, 1]) plat.barre([-l, 5.85 + (i % 3) * 0.14, -0.55 + i * 0.17 + e * 0.05], [l, 5.85 + ((i + e + 1) % 3) * 0.14, 0.55 - i * 0.17], 0.022, c, 3); }); },
    est: (l, i) => { const f = cable(l, 6.2, 0.35); for (const x of [-1.7, 1.7]) { const y = f(x) - 0.75, c = i % 2 ? '#8f6a3a' : '#5a6b78'; murs.ajoute(new THREE.TorusGeometry(0.44, 0.09, 4, 12), c, x, y, 0); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; murs.ajoute(new THREE.BoxGeometry(0.16, 0.17, 0.14), c, x + Math.cos(a) * 0.56, y + Math.sin(a) * 0.56, 0, { rz: a }); } murs.boite(x, y - 0.42, 0, 0.09, 0.84, 0.07, c); murs.boite(x, y - 0.045, 0, 0.84, 0.09, 0.07, c); } double(murs, () => murs.ajoute(cyl(0.08, 0.4, 0.3, 8, true), '#2f5a50', 0, f(0) - 0.35, 0)); allumees.ajoute(new THREE.IcosahedronGeometry(0.13, 0), '#f3ead2', 0, f(0) - 0.46, 0); },
  };
  for (const id in EMBLEMES) { const { L } = surRue(id, 0); let i = 0; for (let t = id === 'sauvage' ? 12 : 9; t < L - 6; t += id === 'sauvage' ? 10.3 : 11.5) { let p = null; for (const e of [0, 2, -2, 4]) { const q = surRue(id, t + e), m = q.demi + 0.7, c = Math.cos(q.rot) * m, s = -Math.sin(q.rot) * m; if (bati(q.x + c, q.z + s) && bati(q.x - c, q.z - s)) { p = q; break; } } if (p) { murs.repere(p.x, 0, p.z, p.rot); EMBLEMES[id](p.demi, i++); } } }
  // Plaques de rue émaillées, à chaque bout de la rue.
  ['nord', 'est', 'sud', 'ouest', 'sauvage', 'so'].forEach((id, i) => { const { L } = surRue(id, 0); for (const bout of [0, 1]) for (const c of [-1, 1]) for (let t = 1; t < 16; t += 1) { const q = surRue(id, bout ? L - 8 - t : t, 0), m = q.demi + 0.9, dx = Math.cos(q.rot) * c, dz = -Math.sin(q.rot) * c; const o = pris.find((o) => dedans(o, q.x + dx * m, q.z + dz * m, 0)); if (o && !o.plaque && -Math.sin(o.rot) * dx - Math.cos(o.rot) * dz > 0.9) { o.plaque = true; murs.repere(o.x, 0, o.z, o.rot); images.pose(plaquesRue[i], -o.hw + 0.95, 3.86, o.hd + 0.1, 1.5); break; } } });

  yield 0.55;
  // ---------- Sol des cours : on repère ce que ni les rues ni les murs n’occupent ----------
  const NC = 236, bord = NC / 2, carte = new Uint8Array(NC * NC), ou = (x, z) => Math.floor(z + bord) * NC + Math.floor(x + bord);
  const marque = (o, m = 0) => { const R = (o.r ?? Math.hypot(o.hw, o.hd)) + m + 1; for (let z = Math.floor(o.z - R); z <= o.z + R; z++) for (let x = Math.floor(o.x - R); x <= o.x + R; x++) if (Math.abs(x) < bord - 1 && Math.abs(z) < bord - 1 && dedans(o, x + 0.5, z + 0.5, m)) carte[ou(x, z)] = 1; };
  for (let z = -bord; z < bord; z++) for (let x = -bord; x < bord; x++) if (Math.max(Math.abs(x) * 0.924 + Math.abs(z) * 0.383, Math.abs(x) * 0.383 + Math.abs(z) * 0.924) > 104.2 || z > 106 && Math.abs(x) < 82 || distRue(x + 0.5, z + 0.5) < 0.1) carte[ou(x, z)] = 1;
  pris.forEach((o) => marque(o)); marque({ x: -57, z: -57, r: 17.4 });
  // Distance de chaque case à l’obstacle le plus proche (deux balayages).
  const vide = new Float32Array(NC * NC).fill(0); for (let i = 0; i < vide.length; i++) vide[i] = carte[i] ? 0 : 99;
  for (let z = 1; z < NC - 1; z++) for (let x = 1; x < NC - 1; x++) { const i = z * NC + x; vide[i] = Math.min(vide[i], vide[i - 1] + 1, vide[i - NC] + 1, vide[i - NC - 1] + 1.4, vide[i - NC + 1] + 1.4); }
  for (let z = NC - 2; z > 0; z--) for (let x = NC - 2; x > 0; x--) { const i = z * NC + x; vide[i] = Math.min(vide[i], vide[i + 1] + 1, vide[i + NC] + 1, vide[i + NC + 1] + 1.4, vide[i + NC - 1] + 1.4); }
  // Cours d’un seul tenant : les grandes deviennent des jardins, les petites restent pavées.
  const cour = new Int16Array(NC * NC).fill(-1), cours = [];
  for (let i = 0; i < carte.length; i++) { if (carte[i] || cour[i] >= 0) continue; const file = [i], n = cours.length; cour[i] = n; for (let k = 0; k < file.length; k++) for (const v of [1, -1, NC, -NC]) { const j = file[k] + v; if (j >= 0 && j < carte.length && !carte[j] && cour[j] < 0) { cour[j] = n; file.push(j); } } const m = file.reduce((a, b) => (vide[b] > vide[a] ? b : a)); cours.push({ cases: file, q: quartierDe(m % NC - bord, Math.floor(m / NC) - bord), jardin: file.length > 55 && vide[m] > 2.5 }); }
  const TERRE = { nord: '#7f9d58', sud: '#84a35c', so: '#8f9f5c', square: '#7f9d58', ouest: '#94995f', est: '#9a9468', fonderie: '#9c9270', sauvage: '#8aa062' };
  for (const c of cours) if (c.jardin) { const lignes = new Map(); for (const i of c.cases) for (const dz of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { const z = Math.floor(i / NC) + dz, x = i % NC + dx; if (!lignes.has(z)) lignes.set(z, new Set()); lignes.get(z).add(x); } // l’herbe passe sous les murs et les trottoirs : aucun bord en escalier
    for (const [z, xs] of lignes) { const l = [...xs].sort((a, b) => a - b); for (let i = 0, d = 0; i < l.length; i++) if (l[i + 1] !== l[i] + 1) { gazon.quad([l[d] - bord, -0.016, z + 1 - bord], [l[i] + 1 - bord, -0.016, z + 1 - bord], [l[i] + 1 - bord, -0.016, z - bord], [l[d] - bord, -0.016, z - bord], TERRE[c.q]); d = i + 1; } } }

  // ---------- Petits objets : chacun se dessine à l’origine et renvoie son encombrement ----------
  const bois = '#8a5a35', bac = (l = 1.3, p = 0.5, c = '#7a4a2a') => { murs.boite(0, 0, 0, l, 0.45, p, c); plat.quad([-l / 2 + 0.05, 0.46, p / 2 - 0.05], [l / 2 - 0.05, 0.46, p / 2 - 0.05], [l / 2 - 0.05, 0.46, 0.05 - p / 2], [-l / 2 + 0.05, 0.46, 0.05 - p / 2], '#4a3626'); for (let i = 0; i < l / 0.2; i++) { const x = -l / 2 + 0.15 + rf() * (l - 0.3), z = (rf() - 0.5) * (p - 0.2); herbes.touffe(x, 0.42, z, 0.15, 0.3, i % 2 ? '#5f9148' : '#4f7f3f'); fleurs.touffe(x, 0.62, z, 0.09, 0.16, PETALES[Math.floor(rf() * PETALES.length)]); } return { hw: l / 2, hd: p / 2 }; };
  const velo = (c, dx = 0) => { for (const z of [-0.5, 0.5]) murs.ajoute(new THREE.TorusGeometry(0.31, 0.028, 3, 10), '#23202b', dx, 0.34, z, { ry: Math.PI / 2 }); const b = (p, q) => murs.barre([dx, ...p], [dx, ...q], 0.024, c, 3); b([0.34, -0.5], [0.8, -0.24]); b([0.8, -0.24], [0.78, 0.34]); b([0.34, -0.06], [0.8, -0.24]); b([0.34, -0.06], [0.78, 0.34]); b([0.34, 0.5], [0.95, 0.32]); murs.boite(dx, 0.84, -0.27, 0.1, 0.06, 0.24, '#3a2418'); murs.boite(dx, 0.95, 0.3, 0.46, 0.04, 0.04, '#23202b'); };
  const OBJETS = {
    bac: () => bac(), tonneaux: () => { for (const [x, z, h] of [[-0.4, 0, 0.9], [0.42, 0.1, 0.9], [0, -0.5, 0.75]]) { murs.ajoute(cyl(0.33, 0.33, h, 9), '#8a5a32', x, h / 2, z); for (const y of [0.18, h - 0.18]) murs.ajoute(cyl(0.345, 0.345, 0.06, 9, true), '#3a3a40', x, y, z); } return { r: 0.95 }; },
    caisses: () => { for (const [x, y, z, r] of [[-0.45, 0, 0, 0.1], [0.42, 0, 0.12, -0.2], [-0.1, 0.5, 0.05, 0.3]]) { murs.ajoute(new THREE.BoxGeometry(0.75, 0.48, 0.6), '#a5824f', x, y + 0.24, z, { ry: r }); murs.ajoute(new THREE.BoxGeometry(0.79, 0.07, 0.64), '#8a6a3c', x, y + 0.36, z, { ry: r }); } return { r: 0.9 }; },
    velos: () => { velo('#c4264b', -0.45); velo('#2f8f83', 0.1); velo('#ffc63a', 0.65); murs.barre([-0.8, 0.5, 0.05], [1, 0.5, 0.05], 0.03, '#7d8a90', 4); return { hw: 1, hd: 0.8 }; },
    massif: () => { murs.ajoute(cyl(1.15, 1.2, 0.26, 10), '#c9bda8', 0, 0.13, 0); plat.ajoute(new THREE.CircleGeometry(1.02, 10).rotateX(-Math.PI / 2), '#4a3626', 0, 0.28, 0); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.95 * Math.sqrt(i / 22), c = PETALES[(Math.floor(i / 5) + 1) % PETALES.length]; herbes.touffe(Math.cos(a) * r, 0.26, Math.sin(a) * r, 0.17, 0.24, '#5f9148'); fleurs.touffe(Math.cos(a) * r, 0.42, Math.sin(a) * r, 0.12, 0.2, c); } return { r: 1.2 }; },
    potager: () => { for (const x of [-1, 0, 1]) { murs.boite(x, 0, 0, 0.75, 0.16, 2.6, '#5a4230'); for (let i = 0; i < 6; i++) { const z = -1.1 + i * 0.44; if (x === 0) { murs.boite(x, 0.1, z, 0.03, 1.1, 0.03, bois); verdure.touffe(x, 0.2, z, 0.2, 0.75, '#4f7f3f'); fleurs.touffe(x + 0.1, 0.55, z + 0.08, 0.07, 0.12, '#c4264b'); fleurs.touffe(x - 0.1, 0.4, z - 0.05, 0.07, 0.12, '#e0603f'); } else verdure.ajoute(new THREE.IcosahedronGeometry(0.19, 0), x < 0 ? '#8fb565' : '#6b8f6b', x, 0.26, z, { sy: 0.8 }); } } return { hw: 1.45, hd: 1.35 }; },
    linge: () => { for (const x of [-1.7, 1.7]) { murs.boite(x, 0, 0, 0.09, 2.1, 0.09, bois); murs.boite(x, 2, 0, 0.09, 0.08, 0.8, bois); } for (const z of [-0.3, 0.3]) murs.barre([-1.7, 2.04, z], [1.7, 2.04, z], 0.012, '#e8e4d8', 3); double(murs, () => { for (let i = 0; i < 6; i++) { const l = 0.42 + rf() * 0.22, h = 0.5 + rf() * 0.5, x = -1.3 + (i % 3) * 1 + (i > 2 ? 0.2 : 0); murs.plaque(x, 2.02 - h / 2, i < 3 ? 0.3 : -0.3, l, h, PARAPLUIES[Math.floor(rf() * 7)]); } }); return { hw: 1.8, hd: 0.45 }; },
    cabane: () => { murs.boite(0, 0, 0, 2.1, 1.9, 1.6, '#8f6f4a'); for (let i = 0; i < 6; i++) plat.plaque(-0.88 + i * 0.35, 0.95, 0.815, 0.04, 1.9, '#6b5034'); plat.plaque(0.35, 0.85, 0.83, 0.75, 1.6, '#3f6b57'); murs.toit(0, 1.9, 0, 2.1, 1.6, 0.6, '#8d3f2e', '#8f6f4a', 'x', 0.18); return { hw: 1.2, hd: 0.95 }; },
    poules: () => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.55, z = Math.sin(i * 4) * 0.5, c = i % 2 ? '#f3ead6' : '#a5603a'; murs.ajoute(new THREE.IcosahedronGeometry(0.19, 0), c, x, 0.27, z, { sx: 1.3 }); murs.ajoute(new THREE.IcosahedronGeometry(0.09, 0), c, x + 0.22, 0.46, z); murs.touffe(x + 0.22, 0.52, z, 0.04, 0.09, '#c4264b'); murs.boite(x, 0, z, 0.03, 0.12, 0.08, '#d98f2f'); } return { r: 0 }; },
    tableJardin: () => { murs.ajoute(cyl(0.55, 0.55, 0.06, 10), '#f6f1e6', 0, 0.76, 0); murs.ajoute(cyl(0.04, 0.04, 2.3, 5), '#7a4a2a', 0, 1.15, 0); double(murs, () => murs.ajoute(new THREE.ConeGeometry(1.25, 0.45, 8, 1, true), PARAPLUIES[Math.floor(rf() * 5)], 0, 2.4, 0)); for (let i = 0; i < 3; i++) { const a = i * 2.1; murs.boite(Math.cos(a) * 0.95, 0.4, Math.sin(a) * 0.95, 0.42, 0.06, 0.42, '#2f6b57'); murs.boite(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, 0.3, 0.4, 0.3, '#275a49'); } return { r: 1.2 }; },
    bobines: () => { [['#c4264b', -0.55, 0.62], ['#ffc63a', 0.5, 0.5], ['#5670c4', 0.05, 0.45]].forEach(([c, x, r], i) => { const z = i === 2 ? 0.75 : 0; for (const y of [0.05, r * 1.5]) murs.ajoute(cyl(r, r, 0.09, 10), '#a5824f', x, y, z); murs.ajoute(cyl(r * 0.7, r * 0.7, r * 1.45, 9), c, x, r * 0.75, z); }); return { r: 1.2 }; },
    palettes: () => { for (let i = 0; i < 5; i++) murs.ajoute(new THREE.BoxGeometry(1.25, 0.13, 1), i % 2 ? '#a5824f' : '#94723f', 0, 0.08 + i * 0.16, 0, { ry: (i % 3 - 1) * 0.06 }); murs.boite(0.1, 0.82, 0, 0.7, 0.55, 0.6, '#5a6b78'); return { hw: 0.75, hd: 0.65 }; },
    puits: () => { murs.ajoute(cyl(0.72, 0.78, 0.8, 9), '#b8a890', 0, 0.4, 0); plat.ajoute(new THREE.CircleGeometry(0.58, 9).rotateX(-Math.PI / 2), '#26323a', 0, 0.81, 0); for (const x of [-0.66, 0.66]) murs.boite(x, 0.7, 0, 0.11, 1.4, 0.11, bois); murs.toit(0, 2.05, 0, 1.6, 1, 0.5, '#8d3f2e', bois, 'x', 0.12); murs.barre([-0.6, 1.6, 0], [0.6, 1.6, 0], 0.06, bois); return { r: 0.95 }; },
    etal: () => { murs.boite(0, 0, 0, 2, 0.85, 0.8, '#8a5a35'); [['#c4264b', -0.72], ['#ffc63a', -0.24], ['#6b9a4a', 0.24], ['#e0603f', 0.72]].forEach(([c, x]) => { murs.boite(x, 0.85, 0, 0.44, 0.12, 0.7, '#6b4428'); for (let i = 0; i < 6; i++) murs.ajoute(new THREE.IcosahedronGeometry(0.1, 0), c, x - 0.1 + (i % 2) * 0.2, 1.02, -0.22 + Math.floor(i / 2) * 0.22); }); for (const x of [-0.95, 0.95]) murs.boite(x, 0, -0.4, 0.07, 2.2, 0.07, '#6b4428'); double(murs, () => { for (let i = 0; i < 6; i++) { const x = -1.05 + i * 0.35; murs.quad([x, 1.95, 0.75], [x + 0.35, 1.95, 0.75], [x + 0.35, 2.3, -0.45], [x, 2.3, -0.45], i % 2 ? '#f6f1e6' : '#2f6b57'); } }); return { hw: 1.05, hd: 0.55 }; },
    livres: () => { murs.boite(0, 0.5, 0, 1.8, 0.35, 0.7, '#2f5a50'); for (const x of [-0.7, 0.7]) murs.boite(x, 0, 0, 0.08, 0.5, 0.5, '#23202b'); for (let i = 0; i < 15; i++) murs.boite(-0.78 + i * 0.11, 0.85, (i % 2) * 0.05, 0.08, 0.2 + (i % 3) * 0.05, 0.4, PARAPLUIES[(i * 3) % 7]); murs.boite(0, 1.2, -0.42, 1.8, 0.7, 0.06, '#2f5a50'); return { hw: 0.95, hd: 0.5 }; },
    portant: () => { for (const x of [-0.8, 0.8]) { murs.boite(x, 0, 0, 0.05, 1.55, 0.05, '#7d8a90'); murs.boite(x, 0, 0, 0.06, 0.05, 0.6, '#7d8a90'); } murs.barre([-0.8, 1.53, 0], [0.8, 1.53, 0], 0.025, '#7d8a90', 4); for (let i = 0; i < 7; i++) murs.boite(-0.65 + i * 0.215, 0.65, 0, 0.09, 0.82, 0.42, PARAPLUIES[(i * 2 + 1) % 7]); return { hw: 0.9, hd: 0.35 }; },
    chevalet: () => { for (const k of [-1, 1]) murs.quad([-0.34, 0, k * 0.26], [0.34, 0, k * 0.26], [0.34, 1.02, 0], [-0.34, 1.02, 0], '#6b4428'); double(murs, () => murs.quad([-0.34, 0, 0.27], [0.34, 0, 0.27], [0.34, 1.04, 0.01], [-0.34, 1.04, 0.01], '#6b4428')); plat.quad([-0.28, 0.16, 0.245], [0.28, 0.16, 0.245], [0.28, 0.94, 0.045], [-0.28, 0.94, 0.045], '#26302c'); for (let i = 0; i < 3; i++) plat.quad([-0.2, 0.36 + i * 0.18, 0.2 - i * 0.046], [0.1 + (i % 2) * 0.1, 0.36 + i * 0.18, 0.2 - i * 0.046], [0.1 + (i % 2) * 0.1, 0.4 + i * 0.18, 0.19 - i * 0.046], [-0.2, 0.4 + i * 0.18, 0.19 - i * 0.046], ['#ffc63a', '#f6f1e6', '#f6f1e6'][i]); return { r: 0.38 }; },
    voiture: () => { const c = ['#c4264b', '#5670c4', '#f3ead6', '#2f8f83', '#ffc63a', '#5a6b78', '#e0603f'][Math.floor(rf() * 7)]; murs.boite(0, 0.32, 0, 1.6, 0.5, 3.5, c); const y = 0.82, h = 0.55, a = 0.72, b0 = -1.35, b1 = 0.75, t0 = -0.95, t1 = 0.3; murs.quad([-a, y, b1], [a, y, b1], [a * 0.85, y + h, t1], [-a * 0.85, y + h, t1], '#39465c'); murs.quad([a, y, b0], [-a, y, b0], [-a * 0.85, y + h, t0], [a * 0.85, y + h, t0], '#39465c'); murs.quad([a, y, b1], [a, y, b0], [a * 0.85, y + h, t0], [a * 0.85, y + h, t1], '#39465c'); murs.quad([-a, y, b0], [-a, y, b1], [-a * 0.85, y + h, t1], [-a * 0.85, y + h, t0], '#39465c'); murs.quad([-a * 0.85, y + h, t1], [a * 0.85, y + h, t1], [a * 0.85, y + h, t0], [-a * 0.85, y + h, t0], c); for (const X of [-0.76, 0.76]) for (const Z of [-1.1, 1.1]) murs.ajoute(cyl(0.31, 0.31, 0.2, 8), '#23202b', X, 0.31, Z, { rz: Math.PI / 2 }); for (const X of [-0.55, 0.55]) { plat.plaque(X, 0.6, 1.76, 0.28, 0.16, '#fff2c9'); plat.plaque(X, 0.6, -1.76, 0.26, 0.14, '#c4264b', true); } return { ronds: [-0.95, 0.95] }; }, // deux ronds plutôt qu’un pavé : la caméra ne prend pas une voiture pour un mur
  };
  // Un objet ne se pose que si portes, rendez-vous, colonnes et arrêts gardent leur place.
  const acces = (x, z, r) => !heurte(x, z, r) && !Object.values(lieux).some((l) => Math.hypot(l.porte.x - x, l.porte.z - z) < 3.45 + r) && !COINS.some((k) => Math.hypot(k[0] - x, k[1] - z) < 1.5 + r) && !ARRETS.some((k) => Math.hypot(k.x - x, k.z - z) < 3 + r) && !COLONNES.some((k) => Math.hypot(k[0] - x, k[1] - z) < 2.6 + r) && !BANCS.some((k) => Math.hypot(k[0] - x, k[1] - z) < 1.6 + r);
  // rond : rayon d’un contour rond, le long duquel les passants glissent au lieu de buter.
  const pose = (nom, x, z, rot, y = 0, rond = 0) => { murs.repere(x, y, z, rot); const e = OBJETS[nom](); if (rond) e.r = rond; if (e.ronds) for (const d of e.ronds) obstacles.push({ x: x + Math.sin(rot) * d, z: z + Math.cos(rot) * d, r: 0.92 }); else if (e.r) obstacles.push({ x, z, r: e.r }); else if (e.hw) obstacles.push({ x, z, ...e, rot }); };
  const RAYON = { bac: 0.75, tonneaux: 1, caisses: 1, velos: 1.3, massif: 1.3, potager: 2, linge: 1.9, cabane: 1.6, poules: 1, tableJardin: 1.5, bobines: 1.3, palettes: 1, puits: 1.1, etal: 1.25, livres: 1.1, portant: 1, chevalet: 0.45, voiture: 2, arbre: 1 };

  yield 0.6;
  // ---------- Square du Bollwerk : kiosque à musique, jeux, boules, allée et haies ----------
  gazon.repere(); gazon.ajoute(new THREE.CircleGeometry(17, 28).rotateX(-Math.PI / 2), '#7f9d62', -57, -0.012, -57);
  murs.repere(-66, 0, -61, 0.4); murs.boite(0, 0, 0, 6.4, 13, 6.4, '#c9a184'); murs.boite(0, 12.6, 0, 7, 0.6, 7, '#a87f63'); murs.ajoute(new THREE.ConeGeometry(5.2, 6, 4), '#8d3f2e', 0, 16.2, 0, { ry: Math.PI / 4 }); plat.plaque(0, 1.8, 3.24, 2, 3.4, '#4a3a35');
  for (let k = 0; k < 4; k++) { murs.repere(-66, 0, -61, 0.4 + k * Math.PI / 2); vitres.plaque(0, 9, 3.24, 0.8, 1.8, VITRE); if (k) vitres.plaque(0, 4.4, 3.24, 0.5, 1.3, VITRE); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) plat.plaque(e * (3.2 - (i % 2 ? 0.4 : 0.28)), 1 + i * 1.3, 3.22, i % 2 ? 0.8 : 0.56, 0.62, '#b88d70'); for (let i = 0; i < 5; i++) murs.boite(-2.8 + i * 1.4, 13.2, 3.3, 0.75, 0.6, 0.35, '#a87f63'); if (k === 1 || k === 2) { const f = { a: -2.9, b: 2.9 }; lierre(f, 3.2, 8); } }
  { const o = { x: -66, z: -61, hw: 3.4, hd: 3.4, rot: 0.4 }; obstacles.push(o); empreintes.push(o); }
  sol.repere(); sol.ajoute(new THREE.CircleGeometry(4.4, 20).rotateX(-Math.PI / 2), '#d8c9a8', -49, 0.03, -61); eau.ajoute(new THREE.CircleGeometry(3.9, 20).rotateX(-Math.PI / 2), '#5f9bb0', -49, 0.05, -61); obstacles.push({ x: -49, z: -61, r: 4 });
  murs.repere(-49, 0, -61); murs.ajoute(cyl(0.5, 0.7, 0.5, 8), '#c9bda8', 0, 0.25, 0); murs.ajoute(cyl(0.12, 0.2, 0.9, 6), '#c9bda8', 0, 0.8, 0); plat.ajoute(new THREE.ConeGeometry(0.42, 0.75, 7, 1, true), '#bfe0ea', 0, 1.5, 0, { rx: Math.PI });
  for (const [x, z, c] of [[-1.9, 1.2, '#3f6b4a'], [-2.4, 0.5, '#8a5a35'], [1.6, -2, '#f3ead6']]) { murs.repere(-49 + x, 0.05, -61 + z, x); murs.ajoute(new THREE.IcosahedronGeometry(0.2, 0), '#d8cbb0', 0, 0.1, 0, { sx: 0.8, sz: 1.35, sy: 0.7 }); murs.ajoute(new THREE.IcosahedronGeometry(0.1, 0), c, 0, 0.34, 0.2); murs.boite(0, 0.3, 0.32, 0.07, 0.04, 0.12, '#e0a03a'); } // canards
  const KIOSQUE = { x: -62, z: -46.5, rot: 2.6 };
  { murs.repere(KIOSQUE.x, 0, KIOSQUE.z, KIOSQUE.rot); murs.ajoute(cyl(2.7, 2.8, 0.55, 8), '#c9bda8', 0, 0.27, 0); murs.ajoute(cyl(2.72, 2.72, 0.06, 8), '#a5703f', 0, 0.56, 0); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4, b = a + Math.PI / 4, p = (t, y, r = 2.4) => [Math.sin(t) * r, y, Math.cos(t) * r]; murs.barre(p(a, 0.55), p(a, 3.3), 0.06, '#2f6b57', 6); murs.barre(p(a, 3.15), p(b, 3.15), 0.05, '#ffc63a', 4); if (i !== 7) { murs.barre(p(a, 1.35), p(b, 1.35), 0.035, '#2f6b57', 4); murs.barre(p(a, 0.65), p(b, 1.3), 0.02, '#2f6b57', 3); murs.barre(p(a, 1.3), p(b, 0.65), 0.02, '#2f6b57', 3); } } double(murs, () => murs.ajoute(new THREE.ConeGeometry(3.1, 1.3, 8, 1, true), '#c4264b', 0, 3.95, 0, { ry: Math.PI / 8 })); murs.ajoute(cyl(0.35, 0.55, 0.5, 8), '#ffc63a', 0, 4.65, 0); murs.ajoute(new THREE.ConeGeometry(0.42, 0.7, 8), '#c4264b', 0, 5.25, 0); obstacles.push({ x: KIOSQUE.x, z: KIOSQUE.z, r: 2.9 }); }
  { // toboggan et balançoires
    murs.repere(-46.2, 0, -52.6, -0.5); for (const x of [-0.45, 0.45]) { murs.barre([x, 0, -1.5], [x, 2.3, -0.9], 0.05, '#ffc63a', 5); murs.boite(x, 0.8, 0.7, 0.06, 0.05, 0.05, '#ffc63a'); } for (let i = 0; i < 5; i++) murs.boite(0, 0.3 + i * 0.4, -1.42 + i * 0.105, 0.9, 0.05, 0.08, '#ffc63a'); double(murs, () => murs.quad([-0.42, 0.25, 1.9], [0.42, 0.25, 1.9], [0.42, 1.7, -0.7], [-0.42, 1.7, -0.7], '#c4264b')); murs.boite(0, 1.68, -0.95, 0.95, 0.06, 0.55, '#8a5a35'); for (const d of [-1, 0.9]) obstacles.push({ x: -46.2 + Math.sin(-0.5) * d, z: -52.6 + Math.cos(-0.5) * d, r: 0.85 });
    murs.repere(-43.4, 0, -57.2, 1.1); for (const x of [-1.8, 1.8]) for (const z of [-0.8, 0.8]) murs.barre([x, 0, z], [x * 0.94, 2.4, 0], 0.055, '#5670c4', 5); murs.barre([-1.75, 2.4, 0], [1.75, 2.4, 0], 0.055, '#5670c4', 5); for (const x of [-0.8, 0.8]) { for (const e of [-0.22, 0.22]) murs.barre([x + e, 2.4, 0], [x + e, 0.55, x * 0.35], 0.015, '#3a3a44', 3); murs.boite(x, 0.5, x * 0.35, 0.55, 0.06, 0.26, '#c4264b'); } obstacles.push({ x: -43.4, z: -57.2, hw: 2, hd: 0.9, rot: 1.1 });
    sol.repere(-69.6, 0, -50.8, 0.75); sol.quad([-1.6, 0.015, 4], [1.6, 0.015, 4], [1.6, 0.015, -4], [-1.6, 0.015, -4], '#d8c79f'); murs.repere(-69.6, 0, -50.8, 0.75); for (const k of [-1, 1]) murs.boite(k * 1.65, 0, 0, 0.12, 0.16, 8.1, '#8a5a35'); for (const [x, z] of [[0.3, 1.2], [-0.4, 1.9], [0.1, 2.3], [0.7, 0.4]]) murs.ajoute(new THREE.IcosahedronGeometry(0.1, 1), '#8f99a6', x, 0.1, z); murs.ajoute(new THREE.IcosahedronGeometry(0.05, 0), '#c4264b', 0.05, 0.06, 1.7); sol.repere(); }
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, x = -57 + Math.cos(a) * 16.4, z = -57 + Math.sin(a) * 16.4; if (Math.abs(x - z) < 6 || distRue(x, z) < 0.6 || !acces(x, z, 0.7)) continue; murs.repere(x, 0, z, -a + Math.PI / 2); verdure.boite(0, 0, 0, 2.2, 0.75, 0.55, '#4f7f3f'); for (const u of [-0.75, -0.25, 0.25, 0.75]) verdure.ajoute(new THREE.IcosahedronGeometry(0.29, 0), u > 0 ? '#5f9148' : '#578743', u, 0.74, 0, { sy: 0.55, ry: i + u }); obstacles.push({ x, z, hw: 1.1, hd: 0.28, rot: -a + Math.PI / 2 }); }
  for (const [x, z] of [[-54.6, -50.4], [-50.4, -54.6], [-63.6, -59.4 + 5.4], [-56, -64.4]]) if (acces(x, z, 1.3)) pose('massif', x, z, 0);
  for (const [x, z, g] of [[-53, -69, 1], [-67.5, -68.6, 0], [-71, -58, 1]]) if (acces(x, z, 1.3)) pose(g ? 'tableJardin' : 'massif', x, z, g);

  // ---------- Fontaine ----------
  murs.repere(20, 0.05, 5); murs.ajoute(cyl(3, 3.1, 0.8, 8), '#c9bda8', 0, 0.4, 0); eau.repere(20, 0.05, 5).ajoute(cyl(2.6, 2.6, 0.05, 8), '#6fb1c4', 0, 0.82, 0); murs.ajoute(cyl(0.4, 0.6, 3, 8), '#c9bda8', 0, 1.9, 0); murs.ajoute(cyl(1.2, 0.5, 0.4, 8), '#c9bda8', 0, 3.1, 0); murs.ajoute(cyl(0.3, 0.42, 1, 8), '#c0563f', 0, 3.9, 0); murs.ajoute(new THREE.SphereGeometry(0.28, 8, 6), '#e9c39b', 0, 4.6, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; plat.barre([Math.cos(a) * 1.1, 3.2, Math.sin(a) * 1.1], [Math.cos(a) * 1.55, 2.6, Math.sin(a) * 1.55], 0.04, '#bfe0ea', 4); plat.barre([Math.cos(a) * 1.55, 2.6, Math.sin(a) * 1.55], [Math.cos(a) * 1.75, 0.85, Math.sin(a) * 1.75], 0.05, '#d5ecf2', 4); }
  obstacles.push({ x: 20, z: 5, r: 3.1 });

  // Marché du matin et bacs fleuris sur la place.
  for (const [x, z, r] of [[-20.5, 21.6, Math.PI], [-16.5, 21.6, Math.PI], [-7.5, 21.6, Math.PI], [-3.5, 21.6, Math.PI]]) if (acces(x, z, 1.1)) pose('etal', x, z, r, 0.08, 1.05);
  for (const [x, z, r] of [[11, -3.5, 0.8], [11, 13, -0.8], [30.5, -4, 1.57], [-31.5, -4, 1.57], [-31.5, 1, 1.57], [4, 21.5, 0], [-28, -20, 0.8]]) if (acces(x, z, 0.7)) pose('bac', x, z, r, 0.08, 0.68);

  // ---------- Canal : quai pavé, péniches, saules et filatures sur l’autre rive ----------
  eau.repere(); eau.quad([-85, 0.02, 128], [85, 0.02, 128], [85, 0.02, 114], [-85, 0.02, 114], '#4f8597');
  dalles.quad([-84, -0.012, 113], [84, -0.012, 113], [84, -0.012, 90], [-84, -0.012, 90], '#cbbfa8');
  murs.repere(); for (let i = 0; i < 40; i++) { murs.boite(-78 + i * 4, 0, 112.4, 0.25, 1, 0.25, '#3a4a5c'); } murs.boite(0, 0.95, 112.4, 160, 0.1, 0.14, '#3a4a5c'); murs.boite(0, 0, 113.4, 170, 0.3, 1.2, '#c9bda8');
  obstacles.push({ x: 0, z: 114, hw: 80, hd: 1.7, rot: 0 });
  const peniche = (x, z, t, cabine, n) => { murs.repere(x, 0, z); murs.boite(0, 0, 0, 15, 1.25, 3.8, t); for (const k of [-1, 1]) { murs.quad([k * 7.5, 0, 1.9], [k * 9.2, 0.1, 0], [k * 9.2, 1.5, 0], [k * 7.5, 1.25, 1.9], t); murs.quad([k * 9.2, 0.1, 0], [k * 7.5, 0, 1.9], [k * 7.5, 1.25, 1.9], [k * 9.2, 1.5, 0], t); murs.quad([k * 7.5, 0, -1.9], [k * 9.2, 0.1, 0], [k * 9.2, 1.5, 0], [k * 7.5, 1.25, -1.9], t); murs.quad([k * 9.2, 0.1, 0], [k * 7.5, 0, -1.9], [k * 7.5, 1.25, -1.9], [k * 9.2, 1.5, 0], t); murs.tri([k * 7.5, 1.25, 1.9], [k * 9.2, 1.5, 0], [k * 7.5, 1.25, -1.9], '#a5703f'); murs.tri([k * 7.5, 1.25, -1.9], [k * 9.2, 1.5, 0], [k * 7.5, 1.25, 1.9], '#a5703f'); } plat.plaque(0, 1.02, -1.91, 15, 0.14, '#f3ece0', true); murs.boite(-1, 1.25, 0, 10, 1.4, 2.9, cabine); murs.boite(-1, 2.65, 0, 10.3, 0.12, 3.2, t); for (let i = 0; i < 5; i++) (i % 2 ? allumees : vitres).plaque(-5 + i * 2, 2.05, -1.47, 1.1, 0.7, VITRE, true); for (let i = 0; i < n; i++) { murs.repere(x - 4 + i * 2.6, 2.77, z); bac(1.1, 0.4); } };
  peniche(-31, 119.5, '#c4264b', '#f3ece0', 2); peniche(33, 120.5, '#2f6b57', '#efe0c4', 2);
  // La péniche-guinguette, amarrée au bout de la rue Henriette.
  const GUINGUETTE = { x: 13, z: 116.9 }; peniche(GUINGUETTE.x, GUINGUETTE.z, '#20275c', '#ffc63a', 0); murs.repere(GUINGUETTE.x, 0, GUINGUETTE.z); for (const x of [-4.4, -1, 2.4]) { murs.ajoute(cyl(0.4, 0.4, 0.05, 8), '#f6f1e6', x, 3.5, 0); murs.boite(x, 2.77, 0, 0.06, 0.7, 0.06, '#555'); double(murs, () => murs.ajoute(new THREE.ConeGeometry(1.1, 0.4, 8, 1, true), x === -1 ? '#ffc63a' : '#c4264b', x, 4.75, 0)); murs.barre([x, 2.77, 0], [x, 4.9, 0], 0.03, '#eeeeee', 4); } murs.quad([-7.6, 1.3, -1.4], [-6.4, 1.3, -1.4], [-6.4, 0.3, -3.6], [-7.6, 0.3, -3.6], '#a5703f'); images.pose(guinguette, 3, 0.62, -1.93, 4.6, 0.62, true);
  for (const x of [-22, -10.5, 24, 45, -44]) { murs.repere(x, 0.3, 113.3); murs.ajoute(cyl(0.16, 0.2, 0.5, 7), '#2b3a44', 0, 0.25, 0); murs.ajoute(cyl(0.24, 0.24, 0.1, 7), '#2b3a44', 0, 0.52, 0); }
  for (const x of [-60, -47, -34, -21, 21, 34, 47, 60]) { murs.repere(x, 0, 111.6); bac(2, 0.5, '#c9bda8'); }
  for (const [x, z] of [[-3, 116.5], [-4.3, 117.3], [-2, 118], [22, 125], [-18, 124]]) { murs.repere(x, 0.05, z, x); murs.ajoute(new THREE.IcosahedronGeometry(0.24, 0), '#f3ead6', 0, 0.12, 0, { sx: 0.8, sz: 1.35, sy: 0.7 }); murs.barre([0, 0.2, 0.22], [0, 0.6, 0.32], 0.05, '#f3ead6', 4); murs.boite(0, 0.55, 0.42, 0.07, 0.05, 0.16, '#e0603f'); } // cygnes
  murs.repere(); for (let i = 0; i < 22; i++) { murs.boite(-83 + i * 7.9, 0, 128.7, 7.7, 0.5, 1.2, i % 2 ? '#b8a890' : '#c4b59c'); }
  { // filatures : toits en dents de scie et cheminées
    for (const [x, t, n] of [[-52, '#a5614a', 5], [8, '#96563f', 6], [58, '#b06e50', 4]]) { lointain.repere(x, 0, 140); const l = n * 5; lointain.boite(0, 0, 0, l, 7, 10, t); for (let i = 0; i < n; i++) { const a = -l / 2 + i * 5; lointain.quad([a, 7, -5], [a + 5, 10, -5], [a + 5, 10, 5], [a, 7, 5], '#6b5a58'); lointain.quad([a, 7, 5], [a + 5, 10, 5], [a + 5, 10, -5], [a, 7, -5], '#6b5a58'); lointain.tri([a + 5, 7, -5], [a, 7, -5], [a + 5, 10, -5], t); lointain.quad([a + 5, 7, 5], [a + 5, 7, -5], [a + 5, 10, -5], [a + 5, 10, 5], '#8fa3b5'); lointain.plaque(a + 2.5, 3.9, -5.04, 3.4, 3.6, '#e0c9a8', true); lointain.plaque(a + 2.5, 3.9, -5.08, 3, 3.2, '#4a5a70', true); lointain.plaque(a + 2.5, 3.9, -5.1, 0.12, 3.2, '#e0c9a8', true); lointain.plaque(a + 2.5, 4.2, -5.1, 3, 0.12, '#e0c9a8', true); } lointain.ajoute(cyl(0.9, 1.5, 22, 9), t, -l / 2 + 2, 11, 6); lointain.ajoute(cyl(1.15, 1.15, 0.8, 9), '#e0d3bd', -l / 2 + 2, 21.6, 6); }
  }
  for (let i = 0; i < 9; i++) saules.push([-72 + i * 18 + rf() * 5, 131.5, 0.9 + rf() * 0.35]);

  yield 0.65;
  // ---------- Mobilier ----------
  const arbres = [], lampes = [];
  // Un arbre ou un lampadaire ne se plante ni dans un mur, ni devant une porte, ni sur un rendez-vous.
  const libre = (x, z, m) => !heurte(x, z, m) && !Object.values(lieux).some((l) => Math.hypot(l.porte.x - x, l.porte.z - z) < 3.4) && !COINS.some((k) => Math.hypot(k[0] - x, k[1] - z) < 1.6);
  for (let i = 0; i < 8; i++) { const an = RUES[0].pts, [ax, az] = an[i], [bx, bz] = an[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let t = 7, k = 0; t < L - 5; t += 8.5, k++) for (const c of [-1, 1]) { const x = ax + ux * t - uz * c * 7.1, z = az + uz * t + ux * c * 7.1; if (!libre(x, z, 0.6) || ARRETS.some((a) => Math.hypot(a.x - x, a.z - z) < 6)) continue; (k % 3 === 1 ? lampes : arbres).push([x, z, 0.85 + rnd() * 0.4]); } }
  for (const r of RUES) if (!['anneau', 'parc'].includes(r.id)) for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; for (let t = 6, c = 1; t < L - 3; t += 13, c = -c) { const x = ax + ux * t - uz * c * (r.l / 2 + 0.5), z = az + uz * t + ux * c * (r.l / 2 + 0.5); if (libre(x, z, 0.3)) lampes.push([x, z]); } }
  for (const p of [[-30, -22], [-30, 22], [30, -20], [30, 22], [10, 18], [-12, 18], [8, -2]]) lampes.push(p);
  for (const [x, z] of [[-46.4, -49], [-57.6, -54.9], [-61.4, -64.4], [-58.6, -45.2], [-4, 110.6], [12, 109.6]]) if (libre(x, z, 0.4)) lampes.push([x, z]); // square et quai
  for (let i = 0; i < 26; i++) { const t = rnd() * 6.283, r = 5 + rnd() * 11, x = -57 + Math.cos(t) * r, z = -57 + Math.sin(t) * r; if (libre(x, z, 0.8) && Math.abs(x - z) > 5) arbres.push([x, z, 0.9 + rnd() * 0.5]); }
  for (const x of [-22, -14, -6]) arbres.push([x, 13, 0.8]);
  for (const [x, z] of arbres) obstacles.push({ x, z, r: 0.35 });
  for (const [x, z] of lampes) obstacles.push({ x, z, r: 0.16 });

  // Rue du Sauvage : étals et portants devant les vitrines. Ailleurs, quelques objets propres à la rue.
  const ETALAGE = { sauvage: [['portant', 'bac', 'etal', 'chevalet', 'bac', 'portant'], 5.6, 2.9], so: [['etal', 'tonneaux', 'chevalet'], 13, 1.95], sud: [['bac', 'velos', 'bac'], 12, 1.95], nord: [['livres', 'bac', 'livres'], 13, 1.95], ouest: [['bobines', 'portant', 'caisses'], 13, 1.8], est: [['caisses', 'velos', 'palettes'], 12, 1.9] };
  const carrefour = (x, z, id) => RUES.some((r) => r.id !== id && r.pts.some((p, i) => i && distSegment(x, z, r.pts[i - 1], p) < r.l / 2 + r.t + 0.8));
  for (const id in ETALAGE) { const [liste, pas, lateral] = ETALAGE[id], { L } = surRue(id, 0); let i = 0; for (let t = 7; t < L - 8; t += pas) { const c = i % 2 ? 1 : -1, nom = liste[i % liste.length], p = surRue(id, t, c * lateral); i++; if (!carrefour(p.x, p.z, id) && acces(p.x, p.z, RAYON[nom] * 0.8)) pose(nom, p.x, p.z, p.rot + c * Math.PI / 2, 0.05); } }
  // Voitures garées le long du boulevard, côté faubourg.
  for (let i = 0; i < 8; i++) { const [ax, az] = RUES[0].pts[i], [bx, bz] = RUES[0].pts[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; for (let t = 13; t < L - 12; t += 4.8) { const x = ax + ux * t + uz * 4.7, z = az + uz * t - ux * 4.7; if (rf() < 0.42 && acces(x, z, 1.7) && ARRETS.every((a) => Math.hypot(a.x - x, a.z - z) > 13)) pose('voiture', x, z, Math.atan2(ux, uz) + (rf() < 0.5 ? Math.PI : 0), 0.05); } }

  // ---------- Clôtures : là où aucune façade ne tient la rue, un muret, une haie ou une grille la tient ----------
  const CLOTURES = { nord: 'lattes', sud: 'haie', so: 'muret', ouest: 'grille', est: 'briques', fonderie: 'briques', sauvage: 'bacs', square: 'haie' };
  const cloture = (genre, l) => { // l mètres le long de x, posés à l’origine
    if (genre === 'lattes') { const n = Math.round(l / 0.24); for (let i = 0; i < n; i++) { const x = -l / 2 + (i + 0.5) * l / n; murs.boite(x, 0.08, 0, 0.13, 0.8 + (i % 2) * 0.1, 0.04, '#f3ece0'); } for (const y of [0.25, 0.62]) murs.boite(0, y, -0.04, l, 0.07, 0.04, '#e0d6c4'); }
    if (genre === 'haie') { murs.boite(0, 0, 0, l, 0.22, 0.44, '#b8a890'); verdure.boite(0, 0.22, 0, l - 0.04, 0.72, 0.5, '#4f7f3f'); for (let i = 0; i < l / 0.5; i++) verdure.ajoute(new THREE.IcosahedronGeometry(0.27, 0), i % 2 ? '#5f9148' : '#578743', -l / 2 + 0.28 + i * 0.5, 0.9, 0, { sy: 0.6, ry: i }); }
    if (genre === 'muret' || genre === 'briques') { const c = genre === 'muret' ? ['#b8a890', '#a89880', '#cfc4b0'] : ['#a5523e', '#96493a', '#d9c6a6']; murs.boite(0, 0, 0, l, 0.85, 0.3, c[0]); murs.boite(0, 0.85, 0, l + 0.04, 0.1, 0.42, c[2]); for (let i = 0; i < l * 2.2; i++) plat.plaque(-l / 2 + 0.25 + rf() * (l - 0.5), 0.15 + rf() * 0.55, 0.16, 0.3, 0.13, c[1]); if (genre === 'muret') for (let i = 0; i < l; i++) fleurs.touffe(-l / 2 + 0.3 + rf() * (l - 0.6), 0.94, 0, 0.12, 0.17, PETALES[Math.floor(rf() * PETALES.length)]); }
    if (genre === 'grille') { murs.boite(0, 0, 0, l, 0.4, 0.3, '#b8a890'); const n = Math.round(l / 0.3); for (let i = 0; i < n; i++) murs.boite(-l / 2 + (i + 0.5) * l / n, 0.4, 0, 0.045, 0.95, 0.045, '#2b3a44'); for (const y of [0.55, 1.18]) murs.boite(0, y, 0, l, 0.05, 0.05, '#2b3a44'); }
    if (genre === 'bacs') bac(l - 0.15, 0.5, '#c9bda8');
  };
  for (const r of RUES) if (r.id !== 'parc') for (let i = 1; i < r.pts.length; i++) for (const c of [-1, 1]) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, d = (r.l / 2 + r.t + 0.42) * c, at = (t) => [ax + ux * t - uz * d, az + uz * t + ux * d];
    let debut = null; for (let t = 0.5; t <= L; t += 0.5) {
      const [x, z] = at(t), bon = t < L - 0.5 && distRue(x, z) > 0.15 && acces(x, z, 0.35) && !(r.id === 'anneau' && z > 100); if (bon) { debut ??= t; continue; } if (debut === null) continue;
      const a = debut, b = t - 0.5; debut = null; if (b - a < 1.2) continue;
      const [mx, mz] = at((a + b) / 2), genre = CLOTURES[quartierDe(mx, mz)], bouts = b - a > 6 ? [[a, (a + b) / 2 - 1.1], [(a + b) / 2 + 1.1, b]] : [[a, b]]; // une ouverture dès qu’il y a la place
      for (const [p, q] of bouts) { const n = Math.ceil((q - p) / 2.9), l = (q - p) / n; for (let k = 0; k < n; k++) { const [X, Z] = at(p + (k + 0.5) * l), rot = Math.atan2(uz * c, -ux * c); murs.repere(X, 0, Z, rot); cloture(genre, l); obstacles.push({ x: X, z: Z, hw: l / 2, hd: 0.26, rot }); } if (bouts.length > 1) { const [X, Z] = at(p === a ? q : p); murs.repere(X, 0, Z, Math.atan2(ux, uz)); murs.boite(0, 0, 0, 0.42, 1.25, 0.42, '#c9bda8'); murs.boite(0, 1.25, 0, 0.54, 0.1, 0.54, '#efe6d6'); obstacles.push({ x: X, z: Z, r: 0.28 }); } }
    }
  }

  yield 0.7;
  // ---------- Ce qui remplit les cours et les carrefours, quartier par quartier ----------
  const CONTENU = { nord: ['potager', 'linge', 'cabane', 'arbre', 'poules', 'massif', 'bac'], sud: ['tableJardin', 'massif', 'arbre', 'linge', 'bac', 'velos'], so: ['tableJardin', 'tonneaux', 'arbre', 'puits', 'caisses', 'massif'], square: ['massif', 'arbre', 'tableJardin', 'bac'], ouest: ['linge', 'bobines', 'arbre', 'caisses', 'potager', 'bac'], est: ['palettes', 'bobines', 'arbre', 'velos', 'caisses', 'bac'], fonderie: ['palettes', 'tonneaux', 'arbre', 'caisses', 'bobines', 'velos'], sauvage: ['velos', 'arbre', 'bac', 'caisses', 'massif'] };
  for (const c of cours) {
    const ordre = c.cases.filter((i) => vide[i] >= 1.4).map((i) => [rf() - vide[i] * 0.16, i]).sort((a, b) => a[0] - b[0]), liste = CONTENU[c.q], places = [], compte = {}; let reste = Math.min(26, Math.ceil(c.cases.length / 9)), n = Math.floor(rf() * 7);
    for (const [, i] of ordre) {
      if (!reste) break; const x = i % NC - bord + 0.5, z = Math.floor(i / NC) - bord + 0.5; let nom = null; for (let k = 0; k < liste.length && !nom; k++) { const e = liste[(n + k) % liste.length]; if (RAYON[e] <= vide[i] - 0.3 && (compte[e] ?? 0) < (e === 'arbre' ? 6 : 2) && places.every(([a, b, r]) => Math.hypot(a - x, b - z) > r + RAYON[e] + 0.4) && acces(x, z, RAYON[e])) { nom = e; n += k + 1; compte[e] = (compte[e] ?? 0) + 1; } }
      if (!nom) continue; reste--; places.push([x, z, RAYON[nom]]);
      if (nom === 'arbre') { arbres.push([x, z, 0.75 + rf() * 0.4]); obstacles.push({ x, z, r: 0.35 }); } else { const o = pris.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); pose(nom, x, z, o.rot + Math.floor(rf() * 2) * Math.PI / 2); }
    }
    if (c.jardin) for (let k = 0; k < c.cases.length / 7; k++) { const i = c.cases[Math.floor(rf() * c.cases.length)], x = i % NC - bord + rf(), z = Math.floor(i / NC) - bord + rf(); murs.repere(x, -0.02, z); if (rf() < 0.3) fleurs.touffe(0, 0.05, 0, 0.09, 0.2, PETALES[Math.floor(rf() * PETALES.length)]); herbes.touffe(0, 0, 0, 0.13, 0.12 + rf() * 0.16, '#7aa04f'); }
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const instancie = (geo, mat, liste, f, ombre = true) => { const m = new THREE.InstancedMesh(geo, mat, liste.length); liste.forEach((p, i) => { f(p, i); m.setMatrixAt(i, M.compose(V, Q, S)); }); m.castShadow = ombre; m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = matOmbre; racine.add(m); return m; };
  const matVille = matiere(), matBord = matiere({ voile: true });
  // Arbres, saules et lampadaires sont groupés par carreaux : on ne dessine que ceux qu’on peut voir.
  const parCarreaux = (liste, cote, geo, f, ombre = true, apres = null) => {
    const cases = new Map(); for (const p of liste) { const k = `${Math.round(p[0] / cote)},${Math.round(p[1] / cote)}`; if (!cases.has(k)) cases.set(k, []); cases.get(k).push(p); }
    for (const l of cases.values()) { const m = instancie(geo, matBord, l, f, ombre); m.frustumCulled = true; m.renderOrder = 1; apres?.(m, l); }
  };
  const tronc = new Geo(), gf = new Geo(); tronc.ajoute(new THREE.CylinderGeometry(0.13, 0.2, 2.4, 5, 1, true), '#6b4a35', 0, 1.2, 0);
  gf.ajoute(new THREE.IcosahedronGeometry(1.35, 1), '#fff', 0, 3.3, 0); gf.ajoute(new THREE.IcosahedronGeometry(1, 0), '#eee', 0.8, 2.8, 0.3); gf.ajoute(new THREE.IcosahedronGeometry(0.98, 0), '#ddd', -0.7, 2.9, -0.4); gf.ajoute(new THREE.IcosahedronGeometry(0.95, 0), '#fff', 0.1, 4.2, -0.2);
  const teinteArbre = new THREE.Color();
  parCarreaux(arbres, 60, compacter([{ g: tronc, classe: C.mur }, { g: gf.facettes(), classe: C.feuille }]), ([x, z, s], i) => { V.set(x, 0, z); S.set(s, s * (0.9 + (i % 5) * 0.07), s); Q.setFromAxisAngle(Y, i * 1.7); }, true,
    (m, l) => l.forEach((_, i) => m.setColorAt(i, teinteArbre.setRGB(0.86 + ((i * 7) % 10) * 0.03, 0.88 + ((i * 3) % 10) * 0.02, 0.8 + ((i * 5) % 10) * 0.02))));
  // Les saules de la rive : un dôme et des rameaux qui tombent vers l’eau.
  const pied = new Geo(), gs = new Geo(); pied.ajoute(new THREE.CylinderGeometry(0.2, 0.32, 3, 6, 1, true), '#7a5a40', 0, 1.5, 0); gs.ajoute(new THREE.IcosahedronGeometry(2, 1), '#fff', 0, 4.4, 0, { sy: 0.72 }); for (let i = 0; i < 11; i++) { const a = i * 0.571, r = 1.75 + (i % 2) * 0.3; gs.ajoute(new THREE.ConeGeometry(0.55, 3.2, 5, 1, true), i % 2 ? '#eee' : '#ddd', Math.cos(a) * r, 3 - (i % 3) * 0.25, Math.sin(a) * r, { rx: Math.PI }); }
  parCarreaux(saules, 200, compacter([{ g: pied, classe: C.mur }, { g: gs.facettes(), classe: C.feuille }]), ([x, z, s], i) => { V.set(x, 0, z); S.setScalar(s * 1.35); Q.setFromAxisAngle(Y, i); }, false);
  const gl = new Geo(), bulbe = new Geo(); gl.ajoute(new THREE.CylinderGeometry(0.06, 0.1, 3.8, 6, 1, true), '#2b3a44', 0, 1.9, 0); gl.ajoute(cyl(0.3, 0.12, 0.12, 6), '#2b3a44', 0, 3.8, 0); gl.ajoute(new THREE.ConeGeometry(0.34, 0.3, 6), '#2b3a44', 0, 4.45, 0); bulbe.ajoute(new THREE.CylinderGeometry(0.26, 0.17, 0.46, 6, 1, true), '#f3ead2', 0, 4.08, 0);
  parCarreaux(lampes, 90, compacter([{ g: gl, classe: C.mur }, { g: bulbe, classe: C.bulbe }]), ([x, z]) => { V.set(x, 0, z); S.setScalar(1); Q.identity(); });
  const halo = toile(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,205,120,.9)'); g.addColorStop(0.45, 'rgba(255,190,100,.28)'); g.addColorStop(1, 'rgba(255,180,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const matHalo = new THREE.MeshBasicMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const halos = instancie(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), matHalo, lampes, ([x, z]) => { V.set(x, 0.14, z); S.setScalar(1); Q.identity(); }, false); halos.receiveShadow = halos.visible = false;

  // Bancs
  for (const [x, z, r] of BANCS) { murs.repere(x, 0.05, z, r); murs.boite(0, 0.42, 0, 1.9, 0.09, 0.5, '#8a5a35'); murs.boite(0, 0.62, -0.24, 1.9, 0.4, 0.07, '#8a5a35'); for (const k of [-1, 1]) murs.boite(k * 0.75, 0, 0, 0.09, 0.45, 0.45, '#2b3a44'); obstacles.push({ x, z, hw: 1, hd: 0.35, rot: r }); }
  // Arrêts de tram
  for (const a of ARRETS) { const r = Math.atan2(a.x, a.z); a.rot = r; murs.repere(a.x, 0, a.z, r); murs.boite(0, 2.5, -0.6, 4.4, 0.14, 1.5, '#ffc63a'); for (const k of [-1, 1]) murs.boite(k * 2, 0, -1.1, 0.12, 2.5, 0.12, '#2b3a44'); vitres.plaque(0, 1.4, -1.1, 3.8, 1.8, '#8fa9b8'); murs.boite(0, 0.45, -0.85, 2.6, 0.08, 0.4, '#2b3a44'); obstacles.push({ x: a.x - Math.sin(r) * 1.0, z: a.z - Math.cos(r) * 1.0, hw: 2.2, hd: 0.35, rot: r }); }

  // Colonnes d’affichage
  const nue = toile(256, 256, (x) => { x.fillStyle = '#5d7a72'; x.fillRect(0, 0, 256, 256); const r = hasard(3); for (let i = 0; i < 9; i++) { x.fillStyle = ['#d9d2c0', '#b9c4c9', '#d8b98f', '#c9a3a3'][i % 4]; x.fillRect((i % 3) * 86 + 6 + r() * 8, Math.floor(i / 3) * 84 + 8 + r() * 6, 68, 72); } });
  const colonnes = COLONNES.map(([x, z], i) => { murs.repere(x, 0.03, z); murs.ajoute(cyl(0.85, 0.9, 0.4, 14), '#2f5a50', 0, 0.2, 0); murs.ajoute(cyl(1, 0.85, 0.3, 14), '#2f5a50', 0, 3.35, 0); murs.ajoute(new THREE.ConeGeometry(0.95, 0.9, 14), '#2f5a50', 0, 3.95, 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 2.9, 18, 1, true), new THREE.MeshLambertMaterial({ map: nue })); m.position.set(x, 1.8, z); racine.add(m); obstacles.push({ x, z, r: 0.95 }); return { x, z, i, m }; });

  yield 0.76;
  // ---------- La ville change avec la culture stand-up : neuf paliers, de la première guirlande à la capitale du rire ----------
  const rire = new Planche(2048, 2048), titreRire = (texte, fond, encre, cadre) => (x, l, h) => { x.fillStyle = fond; x.fillRect(0, 0, l, h); if (cadre) { x.strokeStyle = cadre; x.lineWidth = h * 0.05; x.strokeRect(h * 0.05, h * 0.05, l - h * 0.1, h - h * 0.1); } x.fillStyle = encre; texteAjuste(x, texte, l / 2, h * 0.53, l * 0.88, h * 0.72); };
  const fresques = FRESQUES.map((f) => rire.image(512, 512, f)), I = {
    tour: rire.image(1024, 340, (x, l, h) => { x.fillStyle = '#20275c'; x.fillRect(0, 0, l, h); for (const [k, c] of [[0, '#ffc63a'], [1, '#ffffff'], [2, '#ff5f7a']]) { x.fillStyle = c; texteAjuste(x, 'HA', 180 + k * 332, 184, 300, 300); } }),
    arche: rire.image(1024, 210, titreRire('Mulhouse, capitale du rire', '#c4264b', '#fff2c9', '#ffc63a')), rame: rire.image(1024, 128, (x, l, h) => { x.fillStyle = '#c4264b'; x.fillRect(0, 0, l, h); for (const X of [90, 934]) bouche(x, X, 64, 56, '#ffc63a'); x.fillStyle = '#fff2c9'; texteAjuste(x, 'Le tram qui rit', l / 2, 68, 640, 104); }),
    scene: rire.image(768, 420, (x, l, h) => { rayons(x, l, h, l / 2, h * 0.62, '#c4264b', '#d8375e', 28); bouche(x, l / 2, 262, 128, '#ffc63a'); x.fillStyle = '#fff2c9'; texteAjuste(x, 'Festival du rire', l / 2, 74, 700, 104); }),
    ouverte: rire.image(512, 128, titreRire('Scène ouverte', '#20275c', '#ffc63a', '#c4264b')), peniche: rire.image(512, 76, titreRire('La Péniche du rire', '#c4264b', '#fff2c9')),
    affiche: rire.image(192, 288, (x, l, h) => { x.fillStyle = '#ffc63a'; x.fillRect(0, 0, l, h); x.fillStyle = '#20275c'; texteAjuste(x, 'Ce soir', l / 2, 40, 160, 46); texteAjuste(x, 'stand-up', l / 2, 256, 170, 48); bouche(x, l / 2, 148, 74); }),
    ballon: rire.image(288, 288, (x, l) => { for (const k of [-1, 1]) { x.strokeStyle = '#20275c'; x.lineWidth = 17; x.beginPath(); x.arc(l / 2 + k * 62, 92, 32, 3.4, 6); x.stroke(); } rond(x, l / 2, 124, 24, '#c4264b'); bouche(x, l / 2, 208, 84, '#7a1430'); }),
    neons: [['Stand-up', '#ff5f8a'], ['Impro', '#6fd0ff'], ['Café-théâtre', '#ffc63a'], ['École du rire', '#8ff0c0'], ['Ha ! Ha !', '#ff8f4a']].map(([t, c]) => rire.image(340, 114, (x, l, h) => { x.fillStyle = '#1a1830'; x.fillRect(0, 0, l, h); x.strokeStyle = c; x.lineWidth = 7; x.strokeRect(9, 9, l - 18, h - 18); x.shadowColor = c; x.shadowBlur = 14; x.fillStyle = c; texteAjuste(x, t, l / 2, h * 0.53, l * 0.82, h * 0.62); x.shadowBlur = 0; })),
  };
  yield 0.82;
  const matRire = matiere({ map: rire.texture(), decoupe: true });
  const paliers = [9, 18, 32, 25, 40, 50, 60, 70, 80].map((seuil) => ({ seuil, groupe: new THREE.Group(), g: new Geo(), l: new Geo(), im: new GeoImage(), solides: [], actif: false, ombre: false, classe: C.mur })); // g : volumes, l : ampoules, im : images
  for (const p of paliers) { p.l.m = p.im.m = p.g.m; p.groupe.visible = false; racine.add(p.groupe); }
  const [P9, P18, P32, P25, P40, P50, P60, P70, P80] = paliers, FETE = ['#ffc63a', '#ff6b7f', '#8fd0ff', '#fff2c9'];
  const ampoules = (p, a, b, n, creux, r = 0.11) => { for (let i = 0; i <= n; i++) { const t = i / n; p.l.ajoute(new THREE.IcosahedronGeometry(r, 0), FETE[i % 4], a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * creux, a[2] + (b[2] - a[2]) * t); } };
  const murale = (p, i) => { const { f, cote: c, y } = pignonsPeints[i], z = f.z; p.g.repere(f.m.o.x, 0, f.m.o.z, f.rot); p.g.boite(f.c, y - c / 2 - 0.08, z + 0.1, c + 0.16, c + 0.16, 0.08, '#f3ece0'); p.im.pose(fresques[i % 6], f.c, y, z + 0.16, c); };
  { // 9 : guirlandes et premières ardoises devant les salles
    P9.g.repere(); for (let k = 0; k < 6; k++) { const { x, z } = surRue('sauvage', (0.1 + k * 0.155) * 66.5); ampoules(P9, [x - 3.6, 6.4, z - 3.6], [x + 3.6, 6.4, z + 3.6], 12, 1.1, 0.13); } for (let k = 0; k < 4; k++) ampoules(P9, [-30, 8 + k * 0.4, 22 - k * 0.5], [30, 8 + k * 0.4, 10 + k * 4], 26, 1.1, 0.13);
    for (const id of ['bretzel', 'potiers', 'triangle', 'hangar', 'tisserands']) { const s = lieux[id]; for (const e of [4.1, -4.1, 5, -5, 6, -6]) { const x = s.porte.x + s.fz * e - s.fx * 0.6, z = s.porte.z - s.fx * e - s.fz * 0.6; if (!acces(x, z, 0.4)) continue; P9.g.repere(x, 0.05, z, s.rot); P9.g.boite(0, 0, 0, 0.8, 1.25, 0.12, '#6b4428'); P9.im.pose(I.affiche, 0, 0.66, 0.08, 0.68); P9.im.pose(I.affiche, 0, 0.66, -0.08, 0.68, 0.68 / I.affiche.ratio, true); P9.solides.push({ x, z, r: 0.42 }); break; } }
  }
  { // 18 : fresques sur les salles, bannières aux lampadaires
    for (const [id, l, y, i] of [['tisserands', 7, 4.4, 0], ['hangar', 6.2, 3.7, 4], ['cinema', 8, 5, 3]]) for (const k of [-1, 1]) { const s = lieux[id]; P18.g.repere(s.x, 0, s.z, s.rot + k * Math.PI / 2); P18.g.boite(0, y - l / 2 - 0.1, s.w / 2 + 0.16, l + 0.2, l + 0.2, 0.14, '#f3ece0'); P18.im.pose(fresques[(i + (k > 0 ? 1 : 0)) % 6], 0, y, s.w / 2 + 0.25, l); }
    const ban = toile(128, 320, (x) => { x.fillStyle = '#c4264b'; x.fillRect(0, 0, 128, 320); x.fillStyle = '#fff'; x.save(); x.translate(64, 160); x.rotate(-Math.PI / 2); texteAjuste(x, 'Ville du rire', 0, 0, 280, 60); x.restore(); });
    const bs = lampes.filter((_, i) => i % 3 === 0), mb = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 1.75).translate(0.45, 2.6, 0), new THREE.MeshLambertMaterial({ map: ban, side: THREE.DoubleSide }), bs.length); bs.forEach(([x, z], i) => mb.setMatrixAt(i, M.compose(V.set(x, 0, z), Q.setFromAxisAngle(Y, Math.atan2(x, z)), S.setScalar(1)))); mb.frustumCulled = false; P18.groupe.add(mb);
  }
  { // 25 : sept réclames deviennent des fresques, des néons s’allument, les affiches couvrent les murs
    pignonsPeints.forEach((_, i) => { if (i % 2 === 0) murale(P25, i); });
    boutiques.filter((_, i) => i % 3 === 1).slice(0, 16).forEach(({ o, w, d }, i) => { const x = (i % 2 ? 1 : -1) * (w / 2 - 0.4), rot = o.rot + Math.PI / 2, px = o.x + x * Math.cos(o.rot) + (d / 2 + 1) * Math.sin(o.rot), pz = o.z - x * Math.sin(o.rot) + (d / 2 + 1) * Math.cos(o.rot); P25.g.repere(px, 0, pz, rot); P25.g.boite(0, 4.9, 0, 2, 0.72, 0.1, '#1a1830', false); P25.im.pose(I.neons[i % 5], 0, 5.26, 0.06, 1.95); P25.im.pose(I.neons[i % 5], 0, 5.26, -0.06, 1.95, 0.65, true); });
    faces.filter((f) => f.rue < 2 && f.libre > 3 && !f.style).slice(0, 40).forEach((f, i) => { P25.g.repere(f.m.o.x, 0, f.m.o.z, f.rot); for (const e of [-1, 0, 1]) if ((i + e) % 2) P25.im.pose(I.affiche, Math.max(f.a + 0.5, Math.min(f.b - 0.5, f.c + e * 1.05)), 1.7, f.z + 0.11, 0.9); });
  }
  { // 32 : le grand micro doré
    const { g, solides } = P32; g.repere(-2, 0.08, 15); g.ajoute(cyl(1.8, 2.1, 0.7, 8), '#c9bda8', 0, 0.35, 0); g.ajoute(cyl(0.34, 0.24, 3.4, 10), '#e3a92c', 0, 2.4, 0, { rz: 0.16 }); g.ajoute(new THREE.IcosahedronGeometry(0.95, 1), '#ffc63a', -0.36, 4.7, 0); g.ajoute(new THREE.TorusGeometry(0.93, 0.1, 6, 16), '#a87416', -0.36, 4.7, 0, { rx: Math.PI / 2, ry: 0.16 }); solides.push({ x: -2, z: 15, r: 2.1 });
    g.facettes(); P32.classe = C.or;
  }
  { // 40 : le kiosque du square devient une scène ouverte, la guinguette une péniche du rire
    const { x, z, rot } = KIOSQUE, { g, im, solides } = P40; g.repere(x, 0, z, rot); g.boite(0, 0.6, -1.75, 3.7, 2.35, 0.08, '#20275c'); im.pose(I.scene, 0, 1.8, -1.68, 3.5, 2.1); g.boite(0, 3.1, 2.75, 3.3, 0.86, 0.1, '#20275c'); im.pose(I.ouverte, 0, 3.53, 2.82, 3.2); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ampoules(P40, [Math.sin(a) * 3, 3.35, Math.cos(a) * 3], [Math.sin(a + 0.785) * 3, 3.35, Math.cos(a + 0.785) * 3], 5, 0.2, 0.09); }
    g.barre([0.5, 0.6, 1.2], [0.5, 1.95, 1.2], 0.025, '#8f96a3'); g.ajoute(new THREE.IcosahedronGeometry(0.08, 0), '#23202b', 0.5, 2, 1.25);
    for (let r = 0; r < 3; r++) for (let c = -2; c <= 2; c++) { const lx = c * 0.85, lz = 4.4 + r * 1.15, X = x + lx * Math.cos(rot) + lz * Math.sin(rot), Z = z - lx * Math.sin(rot) + lz * Math.cos(rot); if (!acces(X, Z, 0.28)) continue; const k = ['#c4264b', '#ffc63a', '#20275c'][r]; g.boite(lx, 0.4, lz, 0.5, 0.06, 0.45, k); g.boite(lx, 0.46, lz + 0.22, 0.5, 0.45, 0.05, k); for (const a of [-0.2, 0.2]) for (const b of [-0.17, 0.17]) g.boite(lx + a, 0, lz + b, 0.05, 0.4, 0.05, '#2b3a44'); solides.push({ x: X, z: Z, r: 0.3 }); }
    g.repere(GUINGUETTE.x, 0, GUINGUETTE.z); im.pose(I.peniche, -1, 2.12, -1.52, 8.6, 1.1, true); for (let i = 0; i < 4; i++) ampoules(P40, [-6 + i * 3, 4.9, -1.5], [-3 + i * 3, 4.9, -1.5], 6, 0.35, 0.1); for (let i = 0; i < 5; i++) g.barre([-6 + i * 3, 2.7, -1.5], [-6 + i * 3, 4.95, -1.5], 0.035, '#f3ece0', 4);
  }
  { // 50 : toutes les réclames sont recouvertes, le tram change de livrée (les panneaux des rames sont posés avec le tram)
    pignonsPeints.forEach((_, i) => { if (i % 2) murale(P50, i); });
    for (const a of ARRETS) { P50.g.repere(a.x, 0, a.z, a.rot); P50.g.boite(0, 2.64, 0.05, 3.9, 0.78, 0.1, '#20275c'); P50.im.pose(I.rame, 0, 3.03, 0.12, 3.7, 0.62); P50.im.pose(I.rame, 0, 3.03, -0.02, 3.7, 0.62, true); }
  }
  { // 60 : la tour de l’Europe éclate de rire, on le voit de partout
    for (let f = 0; f < 3; f++) { P60.g.repere(96, 0, -92, 0.6 + f * 2.0944 + Math.PI / 3); P60.g.boite(0, 77.6, 6.3, 23, 8, 0.5, '#20275c', false); P60.im.pose(I.tour, 0, 81.6, 6.6, 22.4, 7.5); P60.g.boite(0, 40.6, 5.7, 10.4, 10.4, 0.2, '#f3ece0', false); P60.im.pose(fresques[0], 0, 45.8, 5.9, 10); for (let i = 0; i < 18; i++) for (const y of [77.3, 85.9]) P60.l.ajoute(new THREE.IcosahedronGeometry(0.34, 0), FETE[i % 4], -11.4 + i * 1.34, y, 6.7); }
  }
  { // 70 : allée des étoiles et statues rue du Sauvage, nez rouges en ville
    const { g, solides } = P70, { L } = surRue('sauvage', 0), or = '#e3a92c', bronze = '#9a6a3a';
    for (let t = 5; t < L - 6; t += 2.7) { const p = surRue('sauvage', t); g.repere(p.x, 0.09, p.z, p.rot); g.ajoute(new THREE.CircleGeometry(0.95, 10).rotateX(-Math.PI / 2), '#7a2f3a'); const s = (i) => { const a = i * Math.PI / 5, r = i % 2 ? 0.3 : 0.78; return [Math.sin(a) * r, 0.012, Math.cos(a) * r]; }; for (let i = 0; i < 10; i++) g.tri([0, 0.012, 0], s(i), s(i + 1), or); }
    [[18, -1], [33, 1], [49, -1]].forEach(([t0, c], i) => { for (const e of [0, 1.5, -1.5, 3, -3, 4.5]) { const p = surRue('sauvage', t0 + e, c * 1.7); if (!acces(p.x, p.z, 0.85)) continue; g.repere(p.x, 0.06, p.z, p.rot + c * Math.PI / 2); g.ajoute(cyl(0.72, 0.8, 0.9, 8), '#c9bda8', 0, 0.45, 0); g.plaque(0, 0.5, 0.78, 0.7, 0.24, or); const penche = [0, -0.5, 0.35][i], cx = Math.sin(penche), corps = (y, z) => [0, 0.9 + y * Math.cos(penche) + z * cx, z * Math.cos(penche) - y * cx]; // trois rieurs anonymes : debout au micro, renversé en arrière, plié en deux
      for (const k of [-0.13, 0.13]) g.barre([k, 0.9, 0], [k, 1.75, 0], 0.11, bronze, 6); const b = (y, z = 0) => { const q = corps(y, z); return [0, q[1], q[2]]; }; const [, y1, z1] = b(1.25), [, y2, z2] = b(1.95); g.ajoute(new THREE.CapsuleGeometry(0.26, 0.45, 3, 8), bronze, 0, y1, z1, { rx: -penche }); g.ajoute(new THREE.SphereGeometry(0.25, 9, 7), bronze, 0, y2, z2); g.ajoute(new THREE.SphereGeometry(0.075, 6, 5), '#c4264b', 0, y2 + (i === 1 ? 0.16 : 0), z2 + (i === 1 ? 0.2 : 0.26)); const m = i ? [0.32, y1 - 0.25, z1 + 0.34] : [0.22, y2 - 0.18, z2 + 0.36]; g.barre([0.3, y1 + 0.28, z1], m, 0.075, bronze, 6); g.barre([-0.3, y1 + 0.28, z1], i ? [-0.2, y1 - 0.2, z1 + 0.36] : [-0.75, y1 + 0.55, z1 + 0.1], 0.075, bronze, 6); if (!i) g.ajoute(new THREE.IcosahedronGeometry(0.1, 1), or, 0.22, y2 - 0.08, z2 + 0.4); solides.push({ x: p.x, z: p.z, r: 0.85 }); break; } });
    g.repere(20, 0.05, 5); g.ajoute(new THREE.SphereGeometry(0.13, 7, 6), '#e0203f', 0, 4.6, 0.3); g.repere(-9, 0, -7); g.ajoute(new THREE.SphereGeometry(1.25, 10, 8), '#e0203f', -14, 22, 4.7); // l’horloge du temple porte un nez rouge
    g.repere(); for (const id of ['mairie', 'tribunal', 'theatre']) { const s = lieux[id]; g.repere(s.x, 0, s.z, s.rot); for (const k of [-1, 1]) { g.barre([k * (s.w / 2 - 0.7), 9, s.d / 2 + 0.1], [k * (s.w / 2 - 0.7), 10.4, s.d / 2 + 1.7], 0.05, '#e8e4d8', 5); double(g, () => g.quad([k * (s.w / 2 - 0.7), 9.3, s.d / 2 + 0.45], [k * (s.w / 2 - 0.7), 7.6, s.d / 2 + 0.55], [k * (s.w / 2 - 0.7), 8.5, s.d / 2 + 1.65], [k * (s.w / 2 - 0.7), 10.3, s.d / 2 + 1.65], k > 0 ? '#c4264b' : '#ffc63a')); } }
  }
  const ballons = new THREE.Group(), faisceaux = [];
  { // 80 : capitale du rire. Arche, scène du festival, montgolfières et projecteurs
    const { g, l, im, solides } = P80, p = surRue('sauvage', 4.6), c = Math.cos(p.rot), s = Math.sin(p.rot); g.repere(p.x, 0, p.z, p.rot + Math.PI); for (const k of [-1, 1]) { g.boite(k * 5.15, 0, 0, 0.7, 6.4, 0.7, '#20275c'); g.boite(k * 5.15, 0, 0, 0.95, 0.6, 0.95, '#c9bda8'); for (let i = 0; i < 6; i++) g.boite(k * 5.15, 1 + i * 0.9, 0, 0.76, 0.28, 0.76, i % 2 ? '#c4264b' : '#ffc63a'); solides.push({ x: p.x + k * 5.15 * c, z: p.z - k * 5.15 * s, r: 0.5 }); }
    g.boite(0, 6.2, 0, 11.4, 2.25, 0.4, '#20275c', false); im.pose(I.arche, 0, 7.32, 0.23, 10.3, 2.1); im.pose(I.arche, 0, 7.32, -0.23, 10.3, 2.1, true); g.ajoute(cyl(1.9, 1.9, 0.4, 16), '#ffc63a', 0, 9.6, 0, { rx: Math.PI / 2 }); for (const [z, d] of [[0.23, false], [-0.23, true]]) im.pose(I.ballon, 0, 9.55, z, 2.6, 2.6, d); for (let i = 0; i < 20; i++) for (const y of [6.12, 8.52]) for (const z of [-0.24, 0.24]) l.ajoute(new THREE.IcosahedronGeometry(0.09, 0), FETE[i % 4], -5.5 + i * 0.58, y, z);
    const X = 16, Z = -13.4; g.repere(X, 0.08, Z); g.boite(0, 0, 0, 9, 1, 4.6, '#2a2233'); g.boite(0, 1, 0, 9.2, 0.08, 4.8, '#8a5a3a'); g.boite(0, 1.08, -2.1, 8.2, 4.4, 0.1, '#20275c'); im.pose(I.scene, 0, 3.3, -2.02, 7.7, 4.2); im.pose(I.scene, 0, 3.3, -2.18, 7.7, 4.2, true); for (const k of [-1, 1]) { for (const z of [-2, 2]) g.boite(k * 4.4, 1, z, 0.22, 5, 0.22, '#8f99a6'); for (let i = 0; i < 4; i++) g.boite(k * 5.3, i * 0.85, 1, 1, 0.8, 0.8, i % 2 ? '#23202b' : '#2f2b3a'); for (let i = 0; i < 3; i++) g.boite(k * (4.05 - i * 0.05), 1.08, -1.5 + i * 0.5, 0.5, 4.6, 0.35, '#c4264b'); }
    g.boite(0, 5.95, 2, 9.2, 0.3, 0.25, '#8f99a6', false); g.boite(0, 5.95, -2, 9.2, 0.3, 0.25, '#8f99a6', false); double(g, () => { for (let i = 0; i < 8; i++) { const a = -4.6 + i * 1.15; g.quad([a, 6.25, 2.5], [a + 1.15, 6.25, 2.5], [a + 1.15, 7.1, -2.3], [a, 7.1, -2.3], i % 2 ? '#c4264b' : '#fff2c9'); } }); for (let i = 0; i < 6; i++) { g.ajoute(cyl(0.13, 0.19, 0.36, 7), '#15171c', -3.7 + i * 1.48, 5.75, 2.05, { rx: 0.6 }); l.ajoute(new THREE.CircleGeometry(0.16, 8), FETE[i % 4], -3.7 + i * 1.48, 5.6, 2.2, { rx: 1.1 }); }
    g.barre([0.4, 1.08, 1], [0.4, 2.45, 1], 0.025, '#8f96a3'); g.ajoute(new THREE.IcosahedronGeometry(0.09, 1), '#ffc63a', 0.4, 2.52, 1); solides.push({ x: X, z: Z, hw: 4.7, hd: 2.4, rot: 0 }, { x: X - 5.3, z: Z + 1, r: 0.65 }, { x: X + 5.3, z: Z + 1, r: 0.65 });
    for (let r = 0; r < 2; r++) for (const k of [-1, 1]) { const x = X + k * 2.2, z = Z + 5 + r * 1.6; g.repere(x, 0.08, z); g.boite(0, 0.42, 0, 3, 0.08, 0.42, '#a5703f'); for (const a of [-1.2, 1.2]) g.boite(a, 0, 0, 0.1, 0.42, 0.34, '#2b3a44'); solides.push({ x, z, hw: 1.5, hd: 0.25, rot: 0 }); }
    g.repere(); double(g, () => { for (let k = 0; k < 3; k++) for (let i = 0; i < 34; i++) { const t = i / 33, x = -32 + 64 * t, y = 9.4 - Math.sin(t * Math.PI) * 1.8, z = 20 - k * 3 + (k - 1) * t * 3; g.tri([x - 0.42, y, z], [x, y - 0.95, z], [x + 0.42, y, z], ['#c4264b', '#ffc63a', '#20275c', '#ffffff', '#2f8f83'][(i + k) % 5]); } });
    const bg = new Geo(), bi = new GeoImage(); bi.m = bg.m; [[-22, 43, 30, 0], [30, 52, -36, 1], [-60, 58, -24, 2]].forEach(([x, y, z, n]) => { const rot = Math.atan2(-x, -z), cs = [['#c4264b', '#fff2c9'], ['#ffc63a', '#20275c'], ['#2f8f83', '#ffd9a0']][n]; bg.repere(x, y, z, rot); for (let i = 0; i < 12; i++) bg.ajoute(new THREE.SphereGeometry(5.4, 1, 9, i * Math.PI / 6, Math.PI / 6, 0, 2.5), cs[i % 2], 0, 0, 0, { sy: 1.1, ry: Math.PI / 12 }); bg.boite(0, -9.6, 0, 1.7, 1.2, 1.7, '#8a5a35', false); bg.boite(0, -8.45, 0, 1.9, 0.18, 1.9, '#6b4428', false); for (const a of [-1, 1]) for (const b of [-1, 1]) bg.barre([a * 0.8, -8.4, b * 0.8], [a * 2.2, -5.1, b * 2.2], 0.05, '#3a2418', 3); const debut = bi.pos.length; bi.pose(I.ballon, 0, 0.3, 0, 7.4); for (let i = debut; i < bi.pos.length; i += 3) { /* l’image reste plane, juste devant la toile */ bi.pos[i] += Math.sin(rot) * 5.7; bi.pos[i + 2] += Math.cos(rot) * 5.7; } });
    const toileBallon = new THREE.Mesh(compacter([{ g: bg }]), matVille), rireBallon = new THREE.Mesh(compacter([{ g: bi, classe: C.fresque }]), matRire); toileBallon.castShadow = true; ballons.add(toileBallon, rireBallon); P80.groupe.add(ballons);
    const matFaisceau = new THREE.MeshBasicMaterial({ color: '#fff2c9', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), gFaisceau = new THREE.CylinderGeometry(5, 0.35, 90, 14, 1, true).translate(0, 45, 0);
    for (const [x, z] of [[X + 4.6, Z - 2.4], [66, -69]]) { const f = new THREE.Mesh(gFaisceau, matFaisceau); f.position.set(x, 0.5, z); f.frustumCulled = false; faisceaux.push(f); P80.groupe.add(f); }
  }
  for (const p of [P32, P40, P70, P80]) p.ombre = true;
  // Tous les paliers atteints sont fondus en quelques secteurs : une ville en fête ne coûte guère plus qu’une ville sage.
  let fete = [];
  function decorer() {
    for (const f of fete) { racine.remove(f); for (const m of f.children) m.geometry.dispose(); }
    const l = paliers.filter((p) => p.actif), pleins = (t) => t.filter((e) => e.g.pos.length);
    fete = l.length ? [secteurs(pleins(l.flatMap((p) => [{ g: p.g, classe: p.classe, ombre: p.ombre }, { g: p.l, classe: C.ampoule }])), matVille, { cote: 80, fin: 0.004 }), secteurs(pleins(l.map((p) => ({ g: p.im, classe: C.fresque }))), matRire, { cote: 80, uv: true })] : [];
    for (const f of fete) { for (const m of f.children) m.renderOrder = 2; racine.add(f); }
  }
  // Marché de Noël
  const noel = new THREE.Group(); noel.visible = false; racine.add(noel); const obstaclesNoel = [];
  { const g = new Geo(), l = new Geo(); for (const [x, z, r] of [[-26, 5, 0], [-20, 5, 0], [-14, 5, 0], [10, 16, 3.14], [15, 17.5, 3.14], [29, -10, -1.57], [29, -16, -1.57]]) { g.repere(x, 0.08, z, r); g.boite(0, 0, 0, 3.6, 1, 2.2, '#8a5a35'); for (const a of [-1, 1]) for (const b of [-1, 1]) g.boite(a * 1.7, 1, b * 1, 0.14, 1.4, 0.14, '#6b4428'); g.boite(0, 1, -1, 3.6, 1.4, 0.1, '#6b4428'); g.toit(0, 2.4, 0, 3.6, 2.2, 1, '#f4f6fb', '#8a5a35', 'x', 0.4); l.repere(x, 0.08, z, r); for (let i = 0; i < 7; i++) l.ajoute(new THREE.SphereGeometry(0.08, 5, 4), i % 2 ? '#ffcf5a' : '#ff5a6b', -1.6 + i * 0.53, 2.25, 1.45); for (let i = 0; i < 5; i++) g.boite(-1.4 + i * 0.7, 1, 0.5, 0.4, 0.25, 0.4, ['#c4264b', '#2f6b57', '#ffc63a'][i % 3]); obstaclesNoel.push({ x, z, hw: 1.9, hd: 1.2, rot: r }); }
    g.repere(27, 0.08, 19); for (let i = 0; i < 4; i++) g.ajoute(new THREE.ConeGeometry(2.6 - i * 0.55, 3, 9), '#2f6b4a', 0, 2 + i * 1.8, 0); l.repere(27, 0.08, 19); for (let i = 0; i < 40; i++) { const h = 0.8 + i * 0.19, r = 2.55 * (1 - i / 46), a = i * 2.4; l.ajoute(new THREE.SphereGeometry(0.11, 5, 4), ['#ffcf5a', '#ff5a6b', '#9fd8ff'][i % 3], Math.cos(a) * r, h, Math.sin(a) * r); } obstaclesNoel.push({ x: 27, z: 19, r: 1.9 });
    noel.add(secteurs([{ g, classe: C.mur, ombre: true }, { g: l, classe: C.ampoule }], matVille, { cote: 60, fin: 0.002 })); }

  yield 0.88;
  // ---------- Assemblage ----------
  const texAncienne = ancienne.texture(), matImages = matiere({ map: texAncienne, decoupe: true }), matSol = matiere({ map: pavage, sol: true });
  const temps = { value: 0 }, matEau = new THREE.MeshLambertMaterial({ vertexColors: true }); matEau.onBeforeCompile = (s) => { s.uniforms.temps = temps; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vEau;\nvoid main() {\nvEau = position.xz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vEau;\nuniform float temps;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\nfloat onde = sin(vEau.x * 1.1 + temps * 0.7) + sin(vEau.y * 2.3 - temps * 0.9) + sin((vEau.x + vEau.y) * 0.8 + temps * 0.5); diffuseColor.rgb += smoothstep(1.7, 2.3, onde) * 0.14;'); };
  const nomme = (nom, rang, m) => { m.name = nom; for (const x of m.children) { x.renderOrder = rang; x.name = nom; } racine.add(m); return m; };
  // On dessine d’abord ce qui cache (murs), puis ce qui est caché (sol, ciel) : la carte graphique ne peint presque rien deux fois.
  const batis = nomme('ville', 0, secteurs([{ g: murs, classe: C.mur, ombre: true }, { g: verdure.facettes(), classe: C.verdure, ombre: true }, { g: plat, classe: C.mur }, { g: allumees, classe: C.fenetre }, { g: vitraux, classe: C.vitrail }, { g: herbes, classe: C.verdure }, { g: fleurs, classe: C.fleurs }], matVille)); yield 0.95;
  nomme('images', 2, secteurs([{ g: images, classe: C.image }, { g: noms, classe: C.nom }], matImages, { cote: 80, uv: true }));
  nomme('sol', 5, secteurs([{ g: paves, classe: C.pave }, { g: sol, classe: C.route }, { g: trottoirs, classe: C.pave }, { g: gazon, classe: C.gazon }, { g: dalles, classe: C.dalle }, { g: plaine, classe: C.plaine }], matSol, { cle: () => 0, fin: 0 })); // du dessus vers le dessous
  const mEau = eau.maillage(matEau, false); mEau.renderOrder = 6; racine.add(mEau);

  // Collines : Vosges à l’ouest, Forêt-Noire à l’est
  const col = lointain; for (let i = 0; i < 26; i++) { const est = i % 2, t = (est ? 0 : Math.PI) + (rnd() - 0.5) * 1.7, r = 340 + rnd() * 60; col.repere(Math.cos(t) * r, -4, Math.sin(t) * r); col.ajoute(new THREE.SphereGeometry(1, 10, 6), est ? '#5f7f7a' : '#6b8a96', 0, 0, 0, { sx: 70, sy: 26 + rnd() * 34, sz: 70 }); }
  nomme('lointain', 3, secteurs([{ g: col, classe: C.mur }], matVille, { cle: (x, z) => Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 5)), fin: 0 })); yield 0.98;

  // ---------- Tram ----------
  const chemin = new THREE.CurvePath(), pr = RUES[0].pts, coin = 14;
  for (let i = 0; i < 8; i++) { const A = new THREE.Vector3(pr[i][0], 0, pr[i][1]), B = new THREE.Vector3(pr[i + 1][0], 0, pr[i + 1][1]), C = new THREE.Vector3(pr[(i + 2) % 8][0], 0, pr[(i + 2) % 8][1]); const u = B.clone().sub(A).normalize(), w = C.clone().sub(B).normalize(); const p1 = A.clone().addScaledVector(u, coin), p2 = B.clone().addScaledVector(u, -coin), p3 = B.clone().addScaledVector(w, coin); chemin.add(new THREE.LineCurve3(p1, p2)); chemin.add(new THREE.QuadraticBezierCurve3(p2, B, p3)); }
  const Ltram = chemin.getLength(), tram = { rames: [], s: 40, v: 0, L: Ltram, pause: 0 };
  { const g = new Geo(), vt = new Geo(); g.boite(0, 0.35, 0, 2.5, 2.7, 8.4, '#ffc63a'); g.boite(0, 3.05, 0, 2.3, 0.3, 8, '#e8e4d8'); g.boite(0, 0.15, 0, 2.2, 0.25, 7.6, '#2b3a44'); for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) vt.boite(k * 1.24, 1.5, -3 + i * 2, 0.06, 1.15, 1.6, '#39465c'); g.boite(k * 1.255, 0.6, 0, 0.03, 0.4, 8.2, '#1d1d24'); } vt.boite(0, 1.4, 4.2, 2.1, 1.3, 0.06, '#39465c'); vt.boite(0, 1.4, -4.2, 2.1, 1.3, 0.06, '#39465c');
    const rame = compacter([{ g, classe: C.mur }, { g: vt, classe: C.fenetre }]); for (let i = 0; i < 3; i++) { const r = new THREE.Group(), a = new THREE.Mesh(rame, matVille); a.castShadow = a.receiveShadow = true; r.add(a); racine.add(r); tram.rames.push(r); } }
  const livree = new GeoImage(), livrees = []; for (const k of [-1, 1]) livree.repere(0, 0, 0, k * Math.PI / 2).pose(I.rame, 0, 0.92, 1.29, 7.9, 0.94); for (const k of [0, 1]) livree.repere(0, 0, 0, k * Math.PI).pose(I.ballon, 0, 0.86, 4.24, 1.05); const gLivree = compacter([{ g: livree, classe: C.fresque }]); for (const m of tram.rames) { const l = new THREE.Mesh(gLivree, matRire); l.visible = false; m.add(l); livrees.push(l); }
  // Le trajet est relevé une fois tous les vingt centimètres : ensuite, une position se lit au lieu de se calculer.
  const NT = Math.round(Ltram / 0.2), trace = new Float32Array(NT * 2 + 2); for (let i = 0; i <= NT; i++) { const p = chemin.getPointAt(Math.min(1, i / NT)); trace[i * 2] = p.x; trace[i * 2 + 1] = p.z; }
  const surRails = (s, v) => { const t = ((s % Ltram + Ltram) % Ltram) / Ltram * NT, i = Math.min(NT - 1, Math.floor(t)), k = t - i; return v.set(trace[i * 2] + (trace[i * 2 + 2] - trace[i * 2]) * k, 0, trace[i * 2 + 1] + (trace[i * 2 + 3] - trace[i * 2 + 1]) * k); };
  const arretS = ARRETS.map((a) => { let m = 1e9, s = 0; for (let i = 0; i < NT; i++) { const d = Math.hypot(trace[i * 2] - a.x, trace[i * 2 + 1] - a.z); if (d < m) { m = d; s = i / NT * Ltram; } } return s; });
  const P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
  function bougeTram(dt, joueur) {
    const tete = tram.rames[0].position, avant = surRails(tram.s + 9, P1);
    const gene = Math.hypot(avant.x - joueur.x, avant.z - joueur.z) < 5.5; tram.gene = gene;
    let prochain = Infinity; for (const s of arretS) prochain = Math.min(prochain, (s + 9 - tram.s + Ltram) % Ltram);
    if (tram.pause > 0) { tram.pause -= dt; tram.v = 0; if (tram.pause <= 0) tram.s += 0.6; } else {
      const cible = gene ? 0 : prochain < 14 ? 1.2 + prochain * 0.6 : 10; tram.v += (cible - tram.v) * Math.min(1, dt * (gene ? 6 : 1.4));
      if (prochain < 0.4) tram.pause = 5; }
    tram.s = (tram.s + tram.v * dt) % Ltram;
    tram.rames.forEach((r, i) => { const s = tram.s - i * 8.8; surRails(s + 3, P1); surRails(s - 3, P2); r.position.addVectors(P1, P2).multiplyScalar(0.5); r.rotation.y = Math.atan2(P1.x - P2.x, P1.z - P2.z); });
    return tete;
  }
  function pousseTram(p, rayon) { for (const r of tram.rames) { const dx = p.x - r.position.x, dz = p.z - r.position.z, co = Math.cos(r.rotation.y), si = Math.sin(r.rotation.y); let lx = dx * co - dz * si; const lz = dx * si + dz * co; if (Math.abs(lx) < 1.25 + rayon && Math.abs(lz) < 4.3 + rayon) { lx = Math.sign(lx || 1) * (1.25 + rayon); p.x = r.position.x + lx * co + lz * si; p.z = r.position.z - lx * si + lz * co; } } }

  // ---------- Neige et pluie : la carte graphique fait tomber les gouttes, le processeur n’y touche pas ----------
  // Chaque flocon tourne en boucle dans un volume de 44 m centré sur le joueur, sans jamais le suivre : on marche dedans.
  const ciel = { temps, centre: { value: new THREE.Vector3() }, force: { value: 0 } }, CHUTE = 'uniform float temps; uniform vec3 centre; vec3 chute(vec3 p, float v, float haut) { p.y = mod(p.y - temps * v, haut); p.xz = mod(p.xz - centre.xz, 44.) - 22. + centre.xz; return p; }';
  const semis = (n, haut) => { const g = new THREE.BufferGeometry(), t = new Float32Array(n * 3); for (let i = 0; i < n; i++) { t[i * 3] = rf() * 44; t[i * 3 + 1] = rf() * haut; t[i * 3 + 2] = rf() * 44; } g.setAttribute('position', new THREE.BufferAttribute(t, 3)); return g; };
  const neige = new THREE.Points(semis(1400, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...ciel, taille: { value: 1 } }, vertexShader: `${CHUTE} uniform float taille; void main() { vec3 p = chute(position, 1.5 + fract(position.x * 7.) * .9, 24.); p.x += sin(temps * .9 + position.z * 3.) * .5; vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = taille * .13 / -q.z; }`, fragmentShader: 'void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.96, .98, 1.), .9 * (1. - smoothstep(.35, 1., d)));\n#include <colorspace_fragment>\n}' }));
  neige.onBeforeRender = (r, _, cam) => { neige.material.uniforms.taille.value = r.domElement.height * cam.projectionMatrix.elements[5] * 0.5; };
  const gouttes = semis(1500, 18), P0 = gouttes.attributes.position.array, bouts = new Float32Array(P0.length * 2); for (let i = 0; i < P0.length / 3; i++) for (let k = 0; k < 6; k++) bouts[i * 6 + k] = P0[i * 3 + k % 3]; gouttes.setAttribute('position', new THREE.BufferAttribute(bouts, 3));
  const pluie = new THREE.LineSegments(gouttes, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: ciel, vertexShader: `${CHUTE} uniform float force; varying float voile; void main() { vec3 p = chute(position, 15. + fract(position.x * 7.) * 4., 18.); float bout = float(gl_VertexID % 2); p += bout * vec3(.05, .62, .02); vec4 q = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; voile = (1. - bout * .9) * step(fract(position.z * 3.7), force) * smoothstep(1.2, 3., -q.z) * (1. - smoothstep(16., 24., -q.z)); }`, fragmentShader: 'varying float voile; void main() { gl_FragColor = vec4(vec3(.78, .85, .93), voile * .42);\n#include <colorspace_fragment>\n}' }));
  for (const m of [neige, pluie]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 20; scene.add(m); }
  // Vie de l’air et de l’eau : cigognes qui tournent au-dessus du temple, reflets, montgolfières.
  const go = new Geo(); go.ajoute(new THREE.IcosahedronGeometry(0.3, 0), '#ffffff', 0, 0, 0, { sz: 2 }); go.barre([0, 0, 0.5], [0, 0.12, 1.15], 0.06, '#ffffff', 4); go.barre([0, 0.12, 1.15], [0, 0.06, 1.6], 0.04, '#e0603f', 4); go.barre([0, 0, -0.5], [0, -0.04, -1.2], 0.03, '#e0603f', 3); { const d = go.pos.length; for (const k of [-1, 1]) { go.quad([k * 0.1, 0.05, 0.3], [k * 1.1, 0.4, 0.25], [k * 1.1, 0.4, -0.3], [k * 0.1, 0.05, -0.35], '#ffffff'); go.quad([k * 1.1, 0.4, 0.25], [k * 2.1, 0.3, 0], [k * 2, 0.3, -0.3], [k * 1.1, 0.4, -0.3], '#2a2228'); } go.envers(d); }
  const vol = new THREE.InstancedMesh(compacter([{ g: go }]), matVille, 5); vol.frustumCulled = false; racine.add(vol);
  function vie(t) {
    temps.value = t % 3600; vol.visible = !neige.visible; // elles passent l’hiver au sud
    if (vol.visible) { for (let i = 0; i < 5; i++) { const a = t * 0.13 + i * 0.5 + (i > 2 ? 2.4 : 0), r = 24 + i * 5; V.set(-14 + Math.cos(a) * r, 40 + i * 2.2 + Math.sin(t * 0.4 + i) * 1.5, -7 + Math.sin(a) * r); Q.setFromAxisAngle(Y, -a); vol.setMatrixAt(i, M.compose(V, Q, S.set(1, i % 2 ? 1 : 0.4 + Math.abs(Math.sin(t * 4 + i)) * 1.8, 1))); } vol.instanceMatrix.needsUpdate = true; }
    if (P80.actif) { ballons.position.y = Math.sin(t * 0.35) * 1.4; ballons.position.x = Math.sin(t * 0.11) * 3; faisceaux.forEach((f, i) => { f.rotation.set(Math.sin(t * 0.23 + i * 2) * 0.42, 0, Math.cos(t * 0.19 + i * 1.6) * 0.42); }); }
  }
  function bougeNeige(dt, c, t) { vie(t); ciel.centre.value.set(c.x, 0, c.z); }
  /** k : force de l’averse, de 0 à 1. Le pavé mouillé fonce. */
  let averse = 0;
  function pleuvoir(k) { if (k === averse) return; averse = k; ciel.force.value = k; pluie.visible = k > 0.01; mouiller(); }

  // ---------- État visuel ----------
  let noelActif = false;
  let hiverCourant = false;
  const mouiller = () => { const k = 1 - averse * 0.3; teinter(C.pave, hiverCourant ? '#e8eef6' : '#ffffff', k); teinter(C.dalle, hiverCourant ? '#e8eef6' : '#ffffff', k); teinter(C.route, hiverCourant ? '#e4ebf3' : '#ffffff', k); };
  function saison(mois) { // 0 = janvier
    const hiver = mois === 11 || mois <= 1, automne = mois >= 8 && mois <= 10; hiverCourant = hiver; mouiller();
    teinter(C.feuille, hiver ? '#e6ecf2' : automne ? ['#c9a03a', '#d07a2f', '#a8552c'][mois - 8] : mois <= 3 ? '#a9c77a' : '#6fa052');
    teinter(C.verdure, hiver ? '#cfd8dc' : automne ? ['#e8d89a', '#ffc27a', '#e8a070'][mois - 8] : '#ffffff'); luire(C.verdure, hiver ? '#56626c' : '#000000'); teinter(C.gazon, !hiver && automne ? '#ffe3a8' : '#ffffff'); luire(C.gazon, hiver ? '#7a868f' : '#000000');
    if (hiver) teintes.value[C.fleurs].set(-1, 0, 0); else teintes.value[C.fleurs].copy(teintes.value[C.verdure]); matEau.color.set(hiver ? '#d9e6ee' : '#ffffff'); teinter(C.plaine, hiver ? '#e3e9ef' : automne ? '#a3a062' : '#86a06b');
    neige.visible = hiver; noel.visible = mois === 11;
    if (noel.visible && !noelActif) { obstacles.push(...obstaclesNoel); noelActif = true; }
    if (!noel.visible && noelActif) { retirer(obstaclesNoel); noelActif = false; }
  }
  let nuitCourante = -1;
  function nuit(k) {
    if (Math.abs(k - nuitCourante) < 0.002) return; nuitCourante = k;
    luire(C.fenetre, '#ffb84d', k * 0.95); luire(C.vitrail, '#2a1c10', k * 0.5, k * 0.85); luire(C.bulbe, '#ffcf7a', k * 1.6); luire(C.fresque, '#ffffff', k * 0.8); luire(C.nom, '#ffffff', k * 0.75);
    matHalo.opacity = k * 0.5; halos.visible = k > 0.02; faisceaux.forEach((f) => { f.visible = k > 0.05; f.material.opacity = k * 0.1; }); for (const m of neons) m.emissiveIntensity = k * 0.75;
  }
  // c : culture stand-up de la ville, de 0 à 100. Chaque palier franchi montre son décor et pose ses obstacles.
  function culture(c) {
    let change = false; for (const p of paliers) { const oui = c >= p.seuil; p.groupe.visible = oui; if (oui === p.actif) continue; change = true; p.actif = oui; if (oui) obstacles.push(...p.solides); else retirer(p.solides); }
    if (change) decorer();
    livrees.forEach((l) => { l.visible = c >= P50.seuil; });
  }
  let affiche = null;
  function afficher(g, dateTexte) { // g : { colonnes, couleur, asso }
    affiche?.dispose(); const motif = g.couleur;
    affiche = g.colonnes.length ? toile(768, 512, (x) => { for (let i = 0; i < 3; i++) { const X = i * 256; x.fillStyle = i % 2 ? '#ffc63a' : motif; x.fillRect(X, 0, 256, 512); const e = i % 2 ? '#20275c' : '#fff'; x.fillStyle = e; texteAjuste(x, 'Soirée', X + 128, 70, 210, 64); texteAjuste(x, 'stand-up', X + 128, 130, 210, 60); x.beginPath(); x.ellipse(X + 128, 262, 74, 58, 0, 0, 7); x.fill(); x.fillStyle = i % 2 ? '#c4264b' : '#5a0f22'; x.beginPath(); x.ellipse(X + 128, 274, 52, 36, 0, 0, 7); x.fill(); x.fillStyle = e; texteAjuste(x, g.asso, X + 128, 385, 220, 34); texteAjuste(x, dateTexte, X + 128, 440, 220, 34, 600); } }) : null;
    colonnes.forEach((c) => { c.m.material.map = g.colonnes.includes(c.i) ? affiche : nue; c.m.material.needsUpdate = true; });
  }
  // Les vitrines suivent le monde : noms = { local: nom du club qui l’occupe }.
  const vitrines = {};
  function enseignes(noms) {
    for (const id of ['mercerie', 'atelier', 'cinema']) {
      const m = lieux[id].enseigne, mat = m.material, nom = noms[id] ?? null; if (vitrines[id] === nom) continue; vitrines[id] = nom; m.userData.origine ??= mat.map;
      if (nom) { const { width: l, height: h } = m.geometry.parameters; mat.map = mat.emissiveMap = toile(768, Math.round(768 * h / l), (x, W, H) => { x.fillStyle = '#c4264b'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff2c9'; texteAjuste(x, nom, W / 2, H * 0.53, W * 0.92, H * 0.75); }); } else mat.map = mat.emissiveMap = m.userData.origine;
      mat.needsUpdate = true;
    }
  }
  for (const c of colonnes) if (empreintes.some((o) => dedans(o, c.x, c.z, 0.6))) console.warn('Colonne dans un mur :', c.i);
  for (const a of ARRETS) if (empreintes.some((o) => dedans(o, a.x, a.z, 0.6))) console.warn('Arrêt dans un mur :', a.id);
  // ---------- Chemins : la ville vue par quelqu’un qui marche ----------
  // Une carte au mètre près dit où l’on passe et ce que chaque case coûte : le trottoir est facile, la voie du tram et les cours se méritent.
  // Pour chaque destination, un seul calcul donne la direction à suivre depuis n’importe où ; il sert ensuite à tous les passants.
  const NP = 240, DP = NP / 2, caseDe = (x, z) => Math.max(0, Math.min(NP - 1, Math.floor(z + DP))) * NP + Math.max(0, Math.min(NP - 1, Math.floor(x + DP)));
  let passage = null, releves = -1; const champs = new Map(), VOISINS = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [-1, 1, 7], [1, -1, 7], [-1, -1, 7]];
  function relever() {
    if (passage && releves === obstacles.length) return; releves = obstacles.length; champs.clear(); const cout = new Uint8Array(NP * NP), anneau = TRONCONS.filter((t) => t.id === 'anneau');
    for (let j = 1; j < NP - 1; j++) for (let i = 1; i < NP - 1; i++) {
      const x = i - DP + 0.5, z = j - DP + 0.5; let dehors = false; for (const [c, k] of BORD) if (x * c + z * k > LIMITE - 0.3) { dehors = true; break; } if (dehors || heurte(x, z, 0.38)) continue;
      let rail = Infinity; if (x * x + z * z > 7000) for (const t of anneau) rail = Math.min(rail, distTroncon(t, x, z)); cout[j * NP + i] = (rail < 6 ? 7 : distRue(x, z) > 0.4 ? 6 : 2) + (heurte(x, z, 0.95) ? 2 : 0);
    }
    // Seul compte ce qu’on peut rejoindre à pied depuis chez soi.
    passage = new Uint8Array(NP * NP); const p = lieux.maison.porte, file = [caseDe(p.x, p.z)]; passage[file[0]] = cout[file[0]] || 2;
    for (let k = 0; k < file.length; k++) for (let v = 0; v < 4; v++) { const j = file[k] + VOISINS[v][0] + VOISINS[v][1] * NP; if (cout[j] && !passage[j]) { passage[j] = cout[j]; file.push(j); } }
  }
  /** La case praticable la plus proche, ou null au-delà de « portee » mètres. */
  function praticable(x, z, portee = 12) {
    relever(); const i0 = Math.floor(x + DP), j0 = Math.floor(z + DP); let mieux = null, d0 = Infinity;
    for (let r = 0; r <= portee && r <= d0 + 1; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= NP || j >= NP || !passage[j * NP + i]) continue; const X = i - DP + 0.5, Z = j - DP + 0.5, d = Math.hypot(X - x, Z - z); if (d < d0) { d0 = d; mieux = { x: X, z: Z }; } }
    return mieux;
  }
  function champ(x, z) {
    relever(); const but = praticable(x, z, 6); if (!but) return null; const cle = caseDe(but.x, but.z); if (champs.has(cle)) return champs.get(cle);
    const d = new Uint16Array(NP * NP).fill(65535), tas = Array.from({ length: 64 }, () => []); d[cle] = 0; tas[0].push(cle); let reste = 1;
    for (let t = 0; reste; t++) { const l = tas[t & 63]; for (let k = 0; k < l.length; k++) { const c = l[k]; reste--; if (d[c] !== t) continue; for (const [a, b, pas] of VOISINS) { const n = c + a + b * NP, cout = passage[n]; if (!cout || (a && b && (!passage[c + a] || !passage[c + b * NP]))) continue; const e = Math.min(65000, t + ((pas * cout) >> 1)); if (e < d[n]) { d[n] = e; tas[e & 63].push(n); reste++; } } } l.length = 0; }
    if (champs.size > 60) champs.delete(champs.keys().next().value); champs.set(cle, d); return d;
  }
  /** Où poser les yeux pour avancer vers une destination : trois mètres plus loin sur le bon chemin. Renvoie false si l’on est hors des chemins. */
  function suivre(d, x, z, v) {
    let c = caseDe(x, z); if (d[c] === 65535) { const p = praticable(x, z, 4); if (!p) return false; v.x = p.x; v.z = p.z; return true; }
    for (let k = 0; k < 3; k++) { let m = c; for (const [a, b] of VOISINS) { const n = c + a + b * NP; if (d[n] < d[m] && (!(a && b) || (passage[c + a] && passage[c + b * NP]))) m = n; } if (m === c) break; c = m; }
    v.x = c % NP - DP + 0.5; v.z = Math.floor(c / NP) - DP + 0.5; return true;
  }
  // Où l’on va, à pied, à Mulhouse : boutiques, bancs, vitrines, arrêts, coins de rue.
  const portesBoutiques = boutiques.map(({ o, d }) => ({ x: o.x + Math.sin(o.rot) * (d / 2 + 0.75), z: o.z + Math.cos(o.rot) * (d / 2 + 0.75), rot: o.rot + Math.PI, genre: 'boutique' }));
  const destinations = [...portesBoutiques, ...['bretzel', 'potiers', 'triangle', 'banque', 'mairie', 'radio', 'tribunal', 'maison'].map((id) => ({ x: lieux[id].porte.x, z: lieux[id].porte.z, rot: lieux[id].rot + Math.PI, genre: 'boutique', id })), ...ARRETS.map((a) => ({ x: a.x, z: a.z, rot: Math.atan2(a.x, a.z), genre: 'arret' })),
    ...[[20, 9.6], [15.4, 5], [20, 0.4], [-6, 5], [-24, -14], [28, -14], [-20, 10], [4, 14]].map(([x, z]) => ({ x, z, genre: 'place' })), ...[[-50, -52], [-60, -52], [-4, 109], [8, 109], [40, -43], [57, 0], [0, 57], [-57, 0], [0, -57]].map(([x, z]) => ({ x, z, genre: 'flane' }))];
  yield 0.99; relever();

  // Ce qui ne bouge pas n’a pas à recalculer sa place à chaque image.
  racine.traverse((o) => { if (o !== vol && o !== ballons && o.parent !== ballons && !faisceaux.includes(o) && !tram.rames.includes(o)) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  /** Ce que la caméra voit de près ou de loin. details : au-delà, on se passe des petites pièces. loin : au-delà, la brume a tout pris. */
  function regarder(c, details = 70, loin = 420) {
    for (const m of batis.children) { const d = m.geometry.boundingBox.distanceToPoint(c), { ombre, ombreFine, gros, tout } = m.userData.rangs; m.visible = d < loin; m.geometry.setDrawRange(0, d > details ? gros : tout); m.userData.ombre = d > 14 ? ombre : ombreFine; }
  }
  return { racine, lampes, colonnes, tram, bougeTram, pousseTram, bougeNeige, pleuvoir, saison, nuit, culture, afficher, enseignes, regarder, relever, praticable, champ, suivre, destinations, decor: paliers };
}
