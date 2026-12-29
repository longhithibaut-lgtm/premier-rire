// Tout le son du jeu, sans un seul fichier audio : voix, mains, trio de jazz, petits bruits de bois.
// Les sons coûteux sont calculés une fois, par petites tranches, puis rejoués comme des enregistrements.
// Ordre du fichier : outils, voix, foule, objets, instruments, trio, sortie, fonctions du jeu. La ville est dans ambiance.js.

// ---------- Outils ----------
export const CADENCE = 32000; // échantillons par seconde des sons préparés
let alea = Math.random;
export const semer = (f) => { alea = f ?? Math.random; }; // essais reproductibles
export const entre = (a, b) => a + (b - a) * alea();
export const tirer = (l) => l[Math.floor(alea() * l.length)];
const cloche3 = () => (alea() + alea() + alea()) * 2 / 3 - 1; // à peu près une courbe en cloche, de -1 à 1
const borne = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lisser = (x) => { const t = borne(x); return t * t * (3 - 2 * t); };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export const vide = (duree) => new Float32Array(Math.ceil(duree * CADENCE));
export function bruit(duree) { const d = vide(duree); let s = (alea() * 4e9) | 0; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; d[i] = s * 4.656612873e-10; } return d; }
/** Filtre sur place. type : bas, haut, bande ou relief (gain en dB autour de f). */
export function filtrer(d, type, f, q = 0.7, gain = 0) {
  const w = 2 * Math.PI * Math.min(f, CADENCE * 0.48) / CADENCE, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40);
  let [b0, b1, b2, a0, a1, a2] = { bas: [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al], haut: [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al], bande: [al, 0, -al, 1 + al, -2 * c, 1 - al], relief: [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A] }[type];
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; }
  return d;
}
/** Ajoute un mode propre : une sinusoïde qui s’éteint en « t60 » secondes (bois, métal, peau). fin : hauteur d’arrivée. */
export function mode(d, debut, f, t60, force, fin = f) {
  const i0 = Math.floor(debut * CADENCE), n = Math.min(d.length - i0, Math.ceil(t60 * 1.1 * CADENCE)), r = Math.exp(-6.9 / (t60 * CADENCE)), monte = Math.ceil(0.0008 * CADENCE), w = 2 * Math.PI * f / CADENCE;
  if (fin === f) { const c = 2 * r * Math.cos(w), rr = r * r; let y1 = -Math.sin(w) / r * force, y2 = -Math.sin(2 * w) / rr * force; for (let i = 0; i < n; i++) { const y = c * y1 - rr * y2; y2 = y1; y1 = y; d[i0 + i] += i < monte ? y * i / monte : y; } return d; } // un résonateur suffit : dix fois moins cher qu’un sinus
  let a = force, ph = 0, u = w; const k = (fin / f) ** (1 / Math.max(1, n));
  for (let i = 0; i < n; i++) { d[i0 + i] += Math.sin(ph) * a * (i < monte ? i / monte : 1); ph += u; u *= k; a *= r; }
  return d;
}
/** Ajoute un souffle de bruit filtré, qui monte en « monte » secondes puis s’éteint. */
export function souffler(d, debut, duree, f, q, force, { monte = 0.002, type = 'bande' } = {}) {
  const b = filtrer(bruit(duree), type, f, q), i0 = Math.floor(debut * CADENCE), m = Math.max(1, monte * CADENCE), n = b.length;
  for (let i = 0; i < n && i0 + i < d.length; i++) d[i0 + i] += b[i] * force * (i < m ? i / m : Math.exp(-5.5 * (i - m) / (n - m)) * (1 - i / n));
  return d;
}
/** Ajoute « s » dans « d » à partir de « debut », à une autre vitesse et plus ou moins étouffé (proche de 1 : lointain). */
export function meler(d, s, debut, gain, vitesse = 1, loin = 0) {
  const i0 = Math.floor(debut * CADENCE), n = Math.min(d.length - i0, Math.floor((s.length - 1) / vitesse)); let p = 0, y = 0; const k = 1 - loin;
  for (let i = 0; i < n; i++) { const j = p | 0, x = s[j] + (s[j + 1] - s[j]) * (p - j); y += (x - y) * k; if (i0 + i >= 0) d[i0 + i] += y * gain; p += vitesse; }
}
/** Bords adoucis : aucun claquement au départ ni à l’arrêt. */
export function adoucir(d, a = 0.003, b = 0.02) { const m = a * CADENCE, n = Math.min(d.length, b * CADENCE); for (let i = 0; i < m && i < d.length; i++) d[i] *= i / m; for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return d; }
/** Règle le niveau sur le passage le plus fort (fenêtre de 60 ms), sans dépasser « crete ». */
export function regler(d, niveau = 0.2, crete = 0.95) {
  const f = Math.floor(0.06 * CADENCE); let s = 0, max = 0, haut = 0;
  for (let i = 0; i < d.length; i++) { s += d[i] * d[i]; if (i >= f) s -= d[i - f] * d[i - f]; if (s > max) max = s; const a = Math.abs(d[i]); if (a > haut) haut = a; }
  const g = Math.min(niveau / Math.sqrt(max / f + 1e-12), crete / (haut + 1e-9)); for (let i = 0; i < d.length; i++) d[i] *= g; return d;
}
/** Boucle sans couture : la fin se fond dans le début. */
export function boucler(d, fondu = 0.6) { const n = Math.floor(fondu * CADENCE), l = d.length - n, y = d.slice(0, l); for (let i = 0; i < n; i++) { const x = i / n * Math.PI / 2; y[i] = d[i] * Math.sin(x) + d[l + i] * Math.cos(x); } return y; }
export function tampon(...pistes) { const b = new AudioBuffer({ length: pistes[0].length, numberOfChannels: pistes.length, sampleRate: CADENCE }); pistes.forEach((p, i) => b.copyToChannel(p, i)); return b; }

// La cuisine : chaque recette est un générateur, on n’en exécute que quelques millisecondes à la fois.
const recettes = []; let auFeu = false, dernierTour = 0;
export function cuisiner(recette) { recettes.push(recette()); if (!auFeu && typeof setTimeout !== 'undefined') { auFeu = true; setTimeout(cuire, 0); } }
function cuire() { const t = performance.now(), part = Math.max(4, Math.min(12, (t - dernierTour - 14) * 0.3)); dernierTour = t; while (recettes.length && performance.now() - t < part) if (recettes[0].next().done) recettes.shift(); auFeu = recettes.length > 0; if (auFeu) setTimeout(cuire, 14); } // images déjà longues : tranches un peu plus grosses, pour finir en quelques secondes
export function finirCuisine() { while (recettes.length) if (recettes[0].next().done) recettes.shift(); } // d’un coup : essais seulement

// ---------- Voix ----------
// Une voix : une source (les cordes vocales), du souffle, et un conduit fait de six résonances, les formants.
// f0 : hauteur parlée. taille : 1 pour un homme, plus pour un conduit plus court. debit : syllabes de rire par seconde. sourd : part de « ha » sans voix.
const VOIX = [
  { nom: 'homme grave', f0: 98, taille: 0.96, souffle: 0.32, gigue: 0.012, rauque: 0.14, debit: 4.4, sourd: 0.1, v: 'a' },
  { nom: 'homme jovial', f0: 116, taille: 1, souffle: 0.26, gigue: 0.012, rauque: 0.22, debit: 4.7, sourd: 0.05, v: 'o' },
  { nom: 'homme', f0: 130, taille: 1.02, souffle: 0.36, gigue: 0.012, rauque: 0.06, debit: 5.1, sourd: 0.2, v: 'a' },
  { nom: 'jeune homme', f0: 148, taille: 1.05, souffle: 0.42, gigue: 0.014, rauque: 0.05, debit: 5.5, sourd: 0.3, v: 'eu' },
  { nom: 'vieil homme', f0: 138, taille: 0.98, souffle: 0.6, gigue: 0.028, rauque: 0.34, debit: 4.2, sourd: 0.35, v: 'e' },
  { nom: 'homme haut perché', f0: 170, taille: 1.04, souffle: 0.34, gigue: 0.014, rauque: 0.04, debit: 5.4, sourd: 0.1, v: 'e' },
  { nom: 'femme', f0: 204, taille: 1.16, souffle: 0.38, gigue: 0.011, rauque: 0.03, debit: 5, sourd: 0.12, v: 'a' },
  { nom: 'femme claire', f0: 228, taille: 1.18, souffle: 0.3, gigue: 0.01, rauque: 0.02, debit: 5.4, sourd: 0.05, v: 'ai' },
  { nom: 'femme grave', f0: 176, taille: 1.13, souffle: 0.42, gigue: 0.012, rauque: 0.12, debit: 4.7, sourd: 0.15, v: 'a' },
  { nom: 'jeune femme', f0: 240, taille: 1.2, souffle: 0.4, gigue: 0.012, rauque: 0.02, debit: 5.8, sourd: 0.2, v: 'e' },
  { nom: 'vieille dame', f0: 206, taille: 1.14, souffle: 0.58, gigue: 0.026, rauque: 0.26, debit: 4.3, sourd: 0.25, v: 'ai' },
  { nom: 'ado', f0: 252, taille: 1.24, souffle: 0.42, gigue: 0.016, rauque: 0.05, debit: 5.9, sourd: 0.2, v: 'eu' },
];
const VOYELLES = { a: [740, 1330, 2550], eu: [560, 1420, 2450], ai: [590, 1720, 2500], e: [440, 1880, 2600], i: [300, 2200, 2950], o: [470, 930, 2450], ou: [330, 800, 2300], hm: [290, 1080, 2250] };
const TRAME = 64; // les gestes de la voix sont décrits tous les 64 échantillons, soit 2 millisecondes
const conduit = (v, voyelle) => VOYELLES[voyelle].map((f) => f * v.taille);

/** Une partition vide pour la voix v. av : voix, ah : souffle, as : friction (fs, sa hauteur), nez : bouche fermée. */
function partition(v, duree, voyelle = v.v) {
  const n = Math.ceil(duree * CADENCE / TRAME), plein = (x) => new Float32Array(n).fill(x), F = conduit(v, voyelle);
  return { v, n, f0: plein(v.f0), av: plein(0), ah: plein(0), as: plein(0), fs: plein(3000), f1: plein(F[0]), f2: plein(F[1]), f3: plein(F[2]), nez: plein(0) };
}
/** Appelle f(k, x) de t0 à t1 ; x va de 0 à 1. */
function geste(P, t0, t1, f) { const a = Math.max(0, Math.round(t0 * CADENCE / TRAME)), b = Math.min(P.n, Math.round(t1 * CADENCE / TRAME)), l = Math.max(1, b - a); for (let k = a; k < b; k++) f(k, (k - a) / l); }

/** Va au bout d’une recette d’un seul coup, quand le son est voulu tout de suite. */
const toutDeSuite = (g) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
/** Rend la partition en son. effort : 0 pour une voix molle, 1 pour une voix poussée, plus riche en aigus. */
function* chanter(P, effort = 0.5) {
  const y = new Float32Array(P.n * TRAME), etat = new Float64Array(28); etat[0] = 1; etat[1] = 1; etat[2] = P.f0[0]; etat[3] = (alea() * 4e9) | 0;
  for (let k = 0; k < P.n; k += 150) { chanterTrames(P, effort, y, etat, k, Math.min(P.n, k + 150)); yield; } return y; // une milliseconde de calcul par tranche
}
function chanterTrames(P, effort, y, etat, k0, k1) {
  const { v } = P, { taille, gigue, rauque } = v, T = 1 / CADENCE, DP = 2 * Math.PI * T, pente = 1 - Math.exp(-DP * (700 + 4300 * effort));
  let gig = etat[0], amp = etat[1], f = etat[2], s = etat[3] | 0, phase = etat[4], pair = etat[5], g1 = etat[6], hp = etat[7], air = etat[8], b1 = etat[9], b2 = etat[10], lp = etat[11], derive = etat[12], av = etat[13], ah = etat[14], as = etat[15], p1 = etat[16], q1 = etat[17], p2 = etat[18], q2 = etat[19], p3 = etat[20], q3 = etat[21], p4 = etat[22], q4 = etat[23], p5 = etat[24], q5 = etat[25], p6 = etat[26], q6 = etat[27]; // p, q : la mémoire des six résonances
  // Une résonance de fréquence F et de largeur L : y = A x + B y1 + C y2, avec C = -r², B = 2 r cos, A = 1 - B - C.
  const cC = (L) => -Math.exp(-2 * Math.PI * L * T), cB = (F, L) => 2 * Math.exp(-Math.PI * L * T) * Math.cos(DP * F);
  const C4 = cC(230), B4 = cB(3500 * taille, 230), A4 = 1 - B4 - C4, C5 = cC(320), B5 = cB(4500 * taille, 320), A5 = 1 - B5 - C5, C6 = cC(450), B6 = cB(5700 * taille, 450), A6 = 1 - B6 - C6;
  for (let k = k0; k < k1; k++) {
    const ouvert = P.ah[k] / (P.av[k] + P.ah[k] + 0.001), L1 = 75 + 0.05 * P.f1[k] + 170 * ouvert, L2 = 95 + 70 * ouvert, L3 = 150 + 80 * ouvert;
    const C1 = cC(L1), B1 = cB(P.f1[k], L1), A1 = 1 - B1 - C1, C2 = cC(L2), B2 = cB(P.f2[k], L2), A2 = 1 - B2 - C2, C3 = cC(L3), B3 = cB(P.f3[k], L3), A3 = 1 - B3 - C3;
    derive += (cloche3() * 0.03 - derive) * 0.03; const df = (P.f0[k] * (1 + derive) - f) / TRAME, dv = (P.av[k] - av) / TRAME, dh = (P.ah[k] - ah) / TRAME, ds = (P.as[k] - as) / TRAME;
    const oq = 0.56 + 0.2 * ouvert + 0.1 * (1 - effort), fw = 2 * Math.sin(Math.PI * Math.min(0.16, P.fs[k] * T)), nez = P.nez[k], kn = nez > 0 ? 1 - Math.exp(-DP * (5200 - 4300 * nez)) : 1;
    for (let i = 0, j = k * TRAME; i < TRAME; i++, j++) {
      f += df; av += dv; ah += dh; as += ds; const pas = f * gig * T; phase += pas;
      if (phase >= 1) { phase -= 1; pair = 1 - pair; gig = 1 + cloche3() * gigue + pair * rauque * 0.05; amp = (1 + cloche3() * 0.09) * (1 - pair * rauque); }
      s = (Math.imul(s, 1664525) + 1013904223) | 0; const nb = s * 4.656612873e-10; let g = 0;
      if (phase < oq) { const x = phase / oq; g = x * (2 - 3 * x); if (oq - phase < pas) { const u = 1 - (oq - phase) / pas; g += 0.5 * u * u; } } else if (phase - oq < pas) { const u = 1 - (phase - oq) / pas; g -= 0.5 * u * u; } // fermeture des cordes, sans repliement
      g1 += (g * amp - g1) * pente;
      let o = g1 * av * 1.6 + nb * (ah * 0.3 * (av > 0.02 ? (phase < oq ? 1 : 0.35) : 1) + 1e-9); // le milliardième évite les nombres dénormalisés, très lents
      o = A1 * o + B1 * p1 + C1 * q1; q1 = p1; p1 = o; o = A2 * o + B2 * p2 + C2 * q2; q2 = p2; p2 = o; o = A3 * o + B3 * p3 + C3 * q3; q3 = p3; p3 = o;
      o = A4 * o + B4 * p4 + C4 * q4; q4 = p4; p4 = o; o = A5 * o + B5 * p5 + C5 * q5; q5 = p5; p5 = o; o = A6 * o + B6 * p6 + C6 * q6; q6 = p6; p6 = o;
      air += (nb - air) * 0.62; o += (nb - air) * (ah * 0.07 + av * 0.012); // l’air au-dessus de cinq mille hertz
      if (as > 0.0005) { const h = nb - b1 * 0.9 - b2; b1 += fw * h; b2 += fw * b1; o += b1 * as * 0.5; }
      if (nez > 0) { lp += (o - lp) * kn; o = lp; } hp += (o - hp) * 0.012; y[j] = o - hp;
    }
  }
  etat.set([gig, amp, f, s, phase, pair, g1, hp, air, b1, b2, lp, derive, av, ah, as, p1, q1, p2, q2, p3, q3, p4, q4, p5, q5, p6, q6]);
}

// Une syllabe de rire : de l’air d’abord (« h »), puis la voix, qui s’éteint plus vite que le souffle.
function ha(P, t, T, { f, amp, sourd = false, fin = 0.8 }) {
  const { v } = P, dv = Math.min(0.16, T * entre(0.48, 0.68)), arche = entre(0, 0.14), monte = entre(0.09, 0.24), tient = entre(0.2, 0.45), F1 = P.f1[0], F2 = P.f2[0], o = 0.88 + 0.26 * amp;
  geste(P, t - T * 0.4, t + 0.02, (k, x) => { P.ah[k] = Math.max(P.ah[k], amp * (0.5 + v.souffle) * lisser(x * 1.15)); });
  geste(P, t - T * 0.2, t + T * 0.8, (k, x) => { P.f1[k] = F1 * (0.86 + (o - 0.86) * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 0.7); P.f2[k] = F2 * (1.04 - 0.05 * x); });
  geste(P, t, t + dv, (k, x) => { const e = lisser(x / monte) * (1 - lisser((x - tient) / (1 - tient))); if (!sourd) P.av[k] = Math.max(P.av[k], amp * e); P.ah[k] = Math.max(P.ah[k], amp * v.souffle * (sourd ? 3 : 1.5) * (e * 0.7 + 0.3 * (1 - x))); });
  geste(P, t + dv, t + dv + T * 0.3, (k, x) => { P.ah[k] = Math.max(P.ah[k], amp * v.souffle * 0.4 * (1 - lisser(x))); });
  geste(P, t - T * 0.4, t + T * 0.7, (k, x) => { const u = borne((x * 1.1 - 0.4) / 0.6); P.f0[k] = f * (1 - arche * 0.5 + arche * Math.sin(Math.PI * Math.min(1, u * 1.3)) - (1 - fin) * u * u); });
}
/** Reprise de souffle, parfois un peu chantée. */
function inspirer(P, t, d, force, chante = 0) { const F2 = P.f2[0]; geste(P, t, t + d, (k, x) => { const e = Math.sin(Math.PI * x ** 0.75) ** 1.4; P.ah[k] = Math.max(P.ah[k], force * e); P.f2[k] = F2 * (1.12 - 0.1 * x); if (chante) { P.av[k] = Math.max(P.av[k], chante * e * e); P.f0[k] = P.v.f0 * (1.7 + 0.5 * x); } }); }

// La mélodie d’un rire, de 0 (premier « ha ») à 1 (dernier) : en pente, en cascade, en vague ou presque plat.
const MELODIES = [(u) => 1 - 0.36 * u, (u) => 1 - 0.36 * u, (u) => 0.74 + 0.42 * Math.exp(-3.2 * u) - 0.1 * u, (u) => 0.86 + 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.25)) - 0.24 * u, (u) => 0.94 - 0.14 * u + 0.05 * Math.sin(u * 9)];
/** Le rire d’une personne. force : 0 pour un gloussement, 1 pour un fou rire avec reprises de souffle. */
function* rireDe(v, force) {
  const ferme = force < 0.35 && alea() < 0.45, n = Math.round(force < 0.35 ? entre(2, 4.4) : force < 0.75 ? entre(4, 7.4) : entre(8, 12.4)), coupure = force > 0.75 ? Math.round(n * entre(0.45, 0.7)) : -1, pouffe = !ferme && alea() < 0.12 + 0.12 * force, melodie = tirer(MELODIES);
  const P = partition(v, 0.8 + n * 0.3 + (coupure > 0 ? 0.7 : 0), ferme ? 'hm' : force < 0.35 && alea() < 0.5 ? 'eu' : v.v), haut = v.f0 * (1.2 + 0.82 * force * entre(0.75, 1.25)); let T = 1 / (v.debit * entre(0.92, 1.12)), t = 0.09, elan = 1;
  if (ferme) P.nez.fill(0.7);
  if (pouffe) { const d = entre(0.1, 0.22), fr = entre(24, 34); geste(P, t, t + d, (k, x) => { P.as[k] = (x < 0.08 ? 1.5 : 0.75 * (1 - x) ** 0.8) * (0.7 + 0.3 * Math.sin(x * d * fr * 6.283)); P.fs[k] = 1300 + 1300 * x; }); t += d + 0.05; }
  for (let i = 0; i < n; i++) {
    if (i === coupure) { const d = entre(0.28, 0.42); inspirer(P, t - T * 0.3, d, 0.62, v.f0 > 160 && alea() < 0.5 ? 0.2 : 0); t += d + 0.02; elan = entre(0.8, 0.95); }
    const u = coupure > 0 && i >= coupure ? (i - coupure) / Math.max(1, n - coupure) : coupure > 0 ? i / n : i / Math.max(1, n - 1);
    ha(P, t, T, { f: haut * elan * (i ? 1 : entre(0.8, 1)) * melodie(u) * (1 + cloche3() * 0.05), amp: borne((i ? 1 : entre(0.6, 0.95)) * elan * (1 - 0.7 * u ** 1.15) * (1 + cloche3() * 0.2), 0.1, 1), sourd: alea() < v.sourd * (0.25 + 0.75 * u), fin: entre(0.68, 0.95) });
    t += T * (1 + cloche3() * 0.13); T *= entre(1, 1.05);
  }
  geste(P, t - T * 0.4, t + 0.25, (k, x) => { P.ah[k] = Math.max(P.ah[k], 0.2 * v.souffle * (1 - x)); }); if (force > 0.5 && alea() < 0.5) { const d = entre(0.22, 0.45); inspirer(P, t + entre(0.05, 0.2), d, 0.14 + 0.14 * force, v.f0 > 160 && alea() < 0.3 ? 0.08 : 0); t += d + 0.2; }
  const y = yield* chanter(P, 0.3 + 0.55 * force); return adoucir(regler(y.slice(0, Math.min(y.length, Math.ceil((t + 0.28) * CADENCE))), 0.12 + 0.12 * force), 0.004, 0.06);
}
/** Le « haaa » qui descend quand on se remet d’un fou rire. */
function* soupirer(v) { const d = entre(0.7, 1.1), P = partition(v, d + 0.2, 'eu'), f = v.f0 * entre(1.25, 1.6); geste(P, 0.03, d, (k, x) => { const e = lisser(x / 0.15) * (1 - x) ** 1.1; P.av[k] = 0.55 * e; P.ah[k] = 0.42 * lisser(x / 0.08) * (1 - x) ** 0.8; P.f0[k] = f * (1.05 - 0.45 * x ** 0.8); P.f1[k] *= 1.12 - 0.25 * x; }); return adoucir(regler(yield* chanter(P, 0.25), 0.1)); }
/** Une toux : une explosion d’air, du souffle, une queue voisée. Une à trois quintes. */
function* tousser(v) {
  const n = 1 + Math.floor(alea() * 2.6), P = partition(v, 0.45 + n * 0.42, 'eu'); let t = 0.04;
  for (let i = 0; i < n; i++) { const a = 1 - i * 0.22, F1 = P.f1[0] * 1.15; geste(P, t, t + 0.3, (k, x) => { const s = x * 0.3; P.ah[k] = a * (s < 0.006 ? 2.6 : s < 0.045 ? 2.6 - (s - 0.006) * 40 : 1.05 * Math.exp(-(s - 0.045) * 17)); P.as[k] = a * 1.5 * Math.exp(-s * 38); P.fs[k] = 1500 + 900 * x; P.av[k] = a * 0.34 * lisser((s - 0.05) / 0.03) * (1 - lisser((s - 0.09) / 0.1)); P.f0[k] = v.f0 * (1.35 - 1.6 * s); P.f1[k] = F1; }); t += entre(0.3, 0.42); }
  return adoucir(regler(yield* chanter({ ...P, v: { ...v, rauque: 0.4, gigue: 0.05 } }, 0.5), 0.2));
}
/** Le « oooh » d’une vanne limite : il monte, tient, puis redescend, mi-choqué mi-ravi. */
function* ouhler(v) {
  const d = entre(0.9, 1.5), P = partition(v, d + 0.15, 'ou'), O = conduit(v, 'o'), haut = v.f0 * entre(1.25, 1.5), bas = v.f0 * entre(0.85, 1), sommet = entre(0.25, 0.4);
  geste(P, 0.02, d, (k, x) => { const m = lisser(x / sommet), r = lisser((x - sommet) / (1 - sommet)), e = lisser(x / 0.14) * (1 - lisser((x - 0.55) / 0.45)); P.f0[k] = (v.f0 * 1.05 + (haut - v.f0 * 1.05) * m - (haut - bas) * r) * (1 + 0.008 * Math.sin(k * 0.066)); P.av[k] = 0.9 * e; P.ah[k] = 0.16 * e; P.f1[k] += (O[0] - P.f1[k]) * m * 0.8; P.f2[k] += (O[1] - P.f2[k]) * m * 0.8; });
  return adoucir(regler(yield* chanter(P, 0.35), 0.15), 0.004, 0.05);
}
/** « Wouhou ! », pour les soirs de triomphe. */
function* crier(v) { const d = entre(0.5, 0.8), P = partition(v, d + 0.15, 'ou'), f = v.f0 * 2, A = conduit(v, 'a'); geste(P, 0.02, d, (k, x) => { const m = lisser(x / 0.45), e = lisser(x / 0.1) * (1 - lisser((x - 0.6) / 0.4)); P.f0[k] = f * (0.85 + 0.75 * m - 0.35 * lisser((x - 0.6) / 0.4)); P.av[k] = e; P.ah[k] = 0.12 * e; P.f1[k] += (A[0] * 0.8 - P.f1[k]) * m; }); return adoucir(regler(yield* chanter(P, 0.75), 0.17), 0.004, 0.05); }
/** Quelqu’un parle, sans mots : syllabes, consonnes, accents et silences. */
function* parler(v, duree) {
  const P = partition(v, duree, 'eu'); let t = entre(0, 0.8), dans = Math.round(entre(5, 14)), phrase = 1, F = conduit(v, 'eu');
  while (t < duree - 0.3) {
    if (dans-- <= 0) { t += entre(0.35, 1.3); dans = Math.round(entre(4, 15)); phrase = entre(0.8, 1.15); continue; }
    const d = entre(0.12, 0.25), G = conduit(v, tirer(['a', 'eu', 'ai', 'e', 'i', 'o', 'ou'])), a = entre(0.45, 1), f = v.f0 * phrase * entre(0.9, 1.22), siffle = alea() < 0.22, F0 = F;
    if (siffle) geste(P, t - 0.05, t + 0.03, (k, x) => { P.as[k] = 0.32 * Math.sin(Math.PI * x); P.fs[k] = 4200; });
    geste(P, t, t + d, (k, x) => { const e = Math.sin(Math.PI * x ** 0.8) ** 0.8; P.av[k] = a * e; P.ah[k] = 0.1 * e; P.f0[k] = f * (1.03 - 0.1 * x); const m = lisser(x * 2.2); P.f1[k] = F0[0] + (G[0] - F0[0]) * m; P.f2[k] = F0[1] + (G[1] - F0[1]) * m; P.f3[k] = F0[2] + (G[2] - F0[2]) * m; });
    F = G; phrase *= 0.985; t += d * entre(0.86, 1.1);
  }
  return regler(yield* chanter(P, 0.4), 0.14);
}

// ---------- La banque ----------
// Rires de chaque voix par force (doux, franc, fou), soupirs, toux, « oooh », et des foules déjà mélangées.
const FORCES = { doux: 0.2, franc: 0.6, fou: 1 };
const banque = { rires: [], soupirs: [], toux: [], ouh: [], cris: [], mains: [], foules: {}, objets: {}, murmure: null };
const rangForce = (f) => (f < 0.36 ? 'doux' : f < 0.78 ? 'franc' : 'fou');
function* rangerRire(i, rang, place = null) { const l = ((banque.rires[i] ??= { v: VOIX[i], doux: [], franc: [], fou: [] })[rang]), b = { son: tampon(yield* rireDe(VOIX[i], borne(FORCES[rang] + cloche3() * 0.13))), usage: 0 }; if (place === null) l.push(b); else l[place] = b; }
/** Un rire de la voix i ; au bout de deux emplois il est refait en coulisses, si bien qu’on n’entend jamais longtemps le même. */
function prendreRire(i, rang) {
  const l = banque.rires[i]?.[rang]; if (!l?.length) { toutDeSuite(rangerRire(i, rang)); return prendreRire(i, rang); }
  let k = 0; for (let j = 1; j < l.length; j++) if (l[j].usage < l[k].usage) k = j; const b = l[k]; if (++b.usage === 2) cuisiner(() => rangerRire(i, rang, k)); return b.son;
}
// Une foule : beaucoup de rires décalés, chacun à sa place et à sa distance. La contagion : une avant-garde, puis le gros de la salle.
function* mijoterFoule(cle, combien, rang) {
  const duree = { doux: 2.8, franc: 3.8, fou: 5 }[rang], G = vide(duree), D = vide(duree);
  for (let i = 0; i < combien; i++) {
    const v = Math.floor(alea() * VOIX.length), r = rang === 'fou' ? (alea() < 0.62 ? 'fou' : 'franc') : rang === 'franc' && alea() < 0.75 ? 'franc' : 'doux', s = prendreRireBrut(v, r), a = entre(0.35, 1), p = entre(0.12, 0.88), t = rang === 'fou' ? entre(0, 0.12) - Math.log(1 - alea() * 0.98) * 0.16 : entre(0, 0.2) - Math.log(1 - alea() * 0.98) * 0.24, vit = entre(0.92, 1.1), loin = entre(0.25, 0.62);
    meler(G, s, t, a * Math.cos(p * Math.PI / 2), vit, loin); meler(D, s, t + entre(0, 0.0006), a * Math.sin(p * Math.PI / 2), vit, loin); if (i % 2) yield;
  }
  for (const d of [G, D]) adoucir(d, 0.002, duree * 0.35); const m = Math.max(...[G, D].map((d) => { let s = 0; for (let i = CADENCE >> 2; i < CADENCE; i++) s += d[i] * d[i]; return s; })), g = 0.16 / Math.sqrt(m / (CADENCE * 0.75) + 1e-9);
  for (const d of [G, D]) for (let i = 0; i < d.length; i++) d[i] *= g; yield; (banque.foules[cle] ??= { usage: 0 }).son = tampon(G, D); banque.foules[cle].usage = 0;
}
const prendreRireBrut = (i, rang) => { const l = banque.rires[i][rang]; return tirer(l).son.getChannelData(0); };
const FOULES = { 'moyenne doux': [22, 'doux'], 'moyenne franc': [22, 'franc'], 'moyenne fou': [22, 'fou'], 'grande franc': [80, 'franc'], 'grande fou': [80, 'fou'] };
function prendreFoule(cle) { const f = banque.foules[cle]; if (!f) return null; if (++f.usage === 3) cuisiner(() => mijoterFoule(cle, ...FOULES[cle])); return f.son; }
/** Une rumeur de conversations, en boucle : salle avant le spectacle, terrasses, marché. */
function* mijoterMurmure() { const G = vide(8.6), D = vide(8.6); for (let i = 0; i < 16; i++) { const s = yield* parler(VOIX[i % VOIX.length], 8.6), p = entre(0.1, 0.9), a = entre(0.4, 1); meler(G, s, 0, a * (1 - p), 1, 0.45); yield; meler(D, s, 0, a * p, 1, 0.45); yield; } const l = []; for (const d of [G, D]) { filtrer(d, 'bas', 2600); yield; const b = boucler(d); yield; l.push(regler(b, 0.14)); yield; } banque.murmure = tampon(...l); }

/** Un claquement de mains : creuses (graves) ou plates (claires). */
function claquer() { const creux = alea() < 0.45, f = creux ? entre(620, 1050) : entre(1250, 2300), d = vide(0.07); souffler(d, 0, 0.012, 3200, 0.5, 0.7, { monte: 0.0006 }); souffler(d, 0.0006, 0.05, f, 1.8, 2.4, { monte: 0.0012 }); souffler(d, 0.001, 0.03, f * 2.3, 1.4, 0.8, { monte: 0.001 }); return adoucir(regler(d, 0.09, 0.8), 0.0004, 0.01); }

// ---------- Objets ----------
const OBJETS = {
  // L’interface parle bois : un marimba étouffé, une planchette, un tiroir. Tout est accordé en fa, comme la plupart des morceaux.
  clic: () => { const d = vide(0.06); mode(d, 0, 1180, 0.03, 0.5); mode(d, 0, 2650, 0.014, 0.25); mode(d, 0, 420, 0.03, 0.3); return souffler(d, 0, 0.006, 2600, 0.8, 0.3, { monte: 0.0005 }); },
  lame: () => lame(349.23, 0.42), lameGrave: () => lame(174.61, 0.3, 0.55),
  argent: () => { const d = vide(0.42); mode(d, 0, 300, 0.05, 0.5); mode(d, 0, 760, 0.03, 0.35); for (const [t, k] of [[0.05, 1], [0.13, 1.13]]) for (const [f, l, a] of [[2380, 0.13, 0.3], [3910, 0.09, 0.16], [5720, 0.05, 0.08]]) mode(d, t, f * k, l, a); return d; },
  colle: () => { const d = vide(0.95); for (const [t, f] of [[0, 1500], [0.2, 1150], [0.4, 1700]]) { const s = filtrer(bruit(0.19), 'bande', f, 0.9); for (let i = 0; i < s.length; i++) { const x = i / s.length; s[i] *= Math.sin(Math.PI * x) ** 1.3 * (0.72 + 0.28 * Math.sin(i * 0.011)); } meler(d, s, t, 0.9); } mode(d, 0.68, 170, 0.09, 0.45, 130); return souffler(d, 0.68, 0.07, 1300, 0.7, 0.7); },
  cloche: () => { const d = vide(1.6); for (const t of [0.005, 0.3]) for (const [f, l, a] of [[692, 0.95, 0.4], [1420, 0.6, 0.2], [2075, 0.4, 0.12], [2930, 0.22, 0.06], [346, 0.5, 0.1]]) mode(d, t, f, l, a * (t > 0.1 ? 0.85 : 1)); return d; },
  // « Ba-dum tss » : caisse claire, tom et grosse caisse, cymbale.
  batterie: () => { const d = vide(2.1), caisse = (t, a) => { mode(d, t, 196, 0.11, 0.42 * a, 178); mode(d, t, 332, 0.07, 0.2 * a); souffler(d, t, 0.17, 3100, 0.5, 0.75 * a, { monte: 0.001 }); }; caisse(0.004, 0.85); caisse(0.088, 0.25); mode(d, 0.2, 112, 0.34, 0.75, 84); souffler(d, 0.2, 0.03, 900, 0.7, 0.4); mode(d, 0.47, 66, 0.22, 0.55, 48); for (let i = 0; i < 14; i++) mode(d, 0.47, 2100 * (1 + i * 0.31 + alea() * 0.12), entre(0.5, 1.2), 0.03); const s = filtrer(bruit(1.6), 'haut', 5200); for (let i = 0; i < s.length; i++) { const t = i / CADENCE; s[i] *= Math.min(1, t * 600) * Math.exp(-t * 4.2); } meler(d, s, 0.47, 0.34); return filtrer(d, 'bas', 9000); },
  // Ce qu’on entend quand personne ne rit.
  chaise: () => { const n = entre(0.28, 0.5), d = vide(n + 0.3); let t = 0.01; while (t < n) { const x = t / n, a = Math.sin(Math.PI * x) * entre(0.4, 1); souffler(d, t, 0.02, entre(500, 800), 1.6, 0.5 * a, { monte: 0.0008 }); mode(d, t, 310, 0.04, 0.16 * a); mode(d, t, 1240, 0.02, 0.08 * a); t += 1 / (55 + 70 * Math.sin(Math.PI * x)) * entre(0.8, 1.25); } mode(d, n + 0.04, 125, 0.12, 0.5); return souffler(d, n + 0.04, 0.05, 700, 0.8, 0.5); },
  verre: () => { const d = vide(0.8); for (const [t, k, a] of [[0.004, 1, 1], [entre(0.07, 0.12), 1.045, 0.5]]) { for (const [f, l, b] of [[2240, 0.42, 0.3], [3870, 0.3, 0.2], [5630, 0.16, 0.12], [7900, 0.08, 0.06]]) mode(d, t, f * k, l, b * a); souffler(d, t, 0.006, 5200, 0.8, 0.25 * a, { monte: 0.0004 }); } return d; },
  micro: () => { const d = vide(0.5); mode(d, 0, 95, 0.16, 0.6, 70); return souffler(d, 0, 0.09, 420, 0.8, 0.9); },
};
function lame(f, duree, mat = 0.35) { const d = vide(duree); mode(d, 0, f, duree * 0.9, 0.6); mode(d, 0, f * 3.93, duree * mat * 0.5, 0.16); mode(d, 0, f * 9.4, 0.03, 0.05); mode(d, 0, f * 0.5, 0.05, 0.12); return souffler(d, 0, 0.012, 900, 0.7, 0.22, { monte: 0.0008 }); }
const NIVEAUX = { clic: 0.032, lame: 0.09, lameGrave: 0.12, argent: 0.06, colle: 0.05, cloche: 0.07, batterie: 0.18, chaise: 0.1, verre: 0.06, micro: 0.1 };
const objet = (nom) => (banque.objets[nom] ??= tampon(adoucir(regler(OBJETS[nom](), NIVEAUX[nom] ?? 0.12), 0.0006, 0.02)));

// ---------- Instruments ----------
// Une corde pincée : la forme de la corde au départ, une boucle à retard, une perte d’aigus à chaque aller-retour.
function corde(f, duree, { t60, doigt, point, perte }) {
  const y = vide(duree), L = CADENCE / f - perte, N = Math.floor(L - 0.2), fr = L - N, c = (1 - fr) / (1 + fr), l = new Float64Array(N), rho = 10 ** (-3 / (f * t60)), k = 1 - Math.exp(-2 * Math.PI * doigt / CADENCE);
  let a = 0, b = 0, m = 0; for (let tour = 0; tour < 2; tour++) for (let i = 0; i < N; i++) { const x = (i / N < point ? 1 - point : -point) + (alea() - 0.5) * 0.12; a += (x - a) * k; b += (a - b) * k; l[i] = b; } for (let i = 0; i < N; i++) m += l[i] / N; for (let i = 0; i < N; i++) l[i] -= m;
  let p = 0, x1 = 0, g1 = 0, v1 = 0; for (let i = 0; i < y.length; i++) { const o = l[p]; y[i] = o; const g = (1 - perte) * o + perte * x1; x1 = o; const v = c * (g - v1) + g1; g1 = g; v1 = v; l[p] = v * rho; if (++p === N) p = 0; } // le passe-tout accorde la corde entre deux échantillons
  return y;
}
const INSTRUMENTS = {
  basse: { notes: [28, 31, 34, 37, 40, 43, 46, 49], jouer: (n) => { const f = hz(n), d = corde(f, 1.7, { t60: 3.4 - (n - 28) * 0.07, doigt: 1500, point: 0.2, perte: 0.42 }); filtrer(d, 'relief', 105, 1.4, 4); filtrer(d, 'relief', 210, 1.6, 3); filtrer(d, 'relief', 750, 1, 3); souffler(d, 0, 0.03, 700, 0.7, 0.1); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 2.2); return adoucir(regler(filtrer(filtrer(d, 'bas', 3400), 'haut', 32), 0.24), 0.002, 0.3); } },
  guitare: { notes: [48, 52, 56, 60, 64, 68, 72, 76, 80], jouer: (n) => { const d = corde(hz(n), 2.1, { t60: 4 - (n - 48) * 0.06, doigt: 3200, point: 0.3, perte: 0.3 }); filtrer(d, 'relief', 190, 1.2, 3); filtrer(d, 'relief', 420, 1.2, 2); souffler(d, 0, 0.014, 2200, 0.7, 0.05); return adoucir(regler(filtrer(filtrer(d, 'bas', 2900), 'haut', 90), 0.18), 0.0015, 0.4); } },
  piano: { notes: [48, 52, 56, 60, 64, 68, 72, 76, 80, 84], jouer: function* (n) {
    const f = hz(n), d = vide(2.7), B = 0.00025 * 2 ** ((n - 48) / 14), T = 5.2 * 2 ** (-(n - 48) / 16);
    for (let k = 1; k <= 16; k++) { const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 6800) break; const a = Math.abs(Math.sin(k * Math.PI / 8.3)) / k ** 0.55 * Math.exp(-fk / 2100) * 1.4, t = T / (1 + 0.28 * (k - 1)); for (const [u, g, l] of [[1, 0.62, 0.32], [1 + 0.0006 * entre(0.6, 1.2), 0.3, 1], [1 - 0.0004, 0.2, 0.8]]) mode(d, 0, fk * u, t * l, a * g); if (k % 4 === 3) yield; }
    souffler(d, 0, 0.04, 480, 0.6, 0.09); return adoucir(regler(d, 0.18), 0.001, 0.6); } },
  vibra: { notes: [60, 64, 68, 72, 76, 80, 84], jouer: (n) => { const f = hz(n), d = vide(3); mode(d, 0, f, 4.6, 0.6); mode(d, 0, f * 3.98, 0.7, 0.12); mode(d, 0, f * 10.1, 0.07, 0.03); const ph = alea() * 6; for (let i = 0; i < d.length; i++) d[i] *= 0.86 + 0.14 * Math.sin(i / CADENCE * 29 + ph); souffler(d, 0, 0.015, 1300, 0.7, 0.05); return adoucir(regler(d, 0.15), 0.001, 0.8); } },
  // Balais : le frotté tourne sur la peau, la tape marque les temps faibles, le pied ferme la charleston.
  frotte: { notes: [0, 1, 2], jouer: () => { const d = filtrer(filtrer(bruit(1), 'haut', 1900), 'bas', 5600); let g = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length; g += ((alea() < 0.09 ? alea() * 6 : 0.4) - g) * 0.08; d[i] *= Math.sin(Math.PI * x ** 0.7) ** 1.4 * (0.6 + 0.4 * g); } return regler(d, 0.05); } },
  tape: { notes: [0, 1, 2], jouer: () => { const d = vide(0.17); mode(d, 0, entre(190, 205), 0.06, 0.12); souffler(d, 0, 0.15, 3300, 0.45, 0.9, { monte: 0.003 }); return regler(filtrer(d, 'bas', 7500), 0.12); } },
  pied: { notes: [0, 1], jouer: () => { const d = vide(0.09); for (const f of [4100, 5350, 6900]) mode(d, 0, f * entre(0.97, 1.03), 0.045, 0.1); souffler(d, 0, 0.06, 6800, 0.8, 0.6, { monte: 0.0015 }); return regler(d, 0.07); } },
};
const orchestre = {};
function* accorder(noms) { for (const nom of noms) { if (orchestre[nom]) continue; const I = INSTRUMENTS[nom], l = []; for (const n of I.notes) { const d = I.jouer(n); l.push([n, tampon(d.next ? yield* d : d)]); yield; } orchestre[nom] = l; } }

// ---------- Le trio ----------
// Morceaux originaux. grille : un accord par mesure, ou deux séparés d’une espace. theme : mesures séparées par « | », notes « hauteur/durée en temps », « - » pour un silence.
const MORCEAUX = {
  premierRire: { tempo: 132, temps: 4, swing: 0.64, grille: 'F6|D7|Gm7|C7|Am7 D7|Gm7 C7|F6 D7|Gm7 C7', theme: '-/.5 D5/.5 C5/.5 A4/1 -/1.5|-/.5 D5/.5 C5/.5 F#4/1 -/1.5|-/.5 D5/.5 Bb4/.5 G4/1 A4/.5 Bb4/1|D5/1.5 C5/.5 G4/1 -/1|-/.5 E5/.5 C5/.5 A4/.5 -/.5 F#4/.5 A4/.5 C5/.5|Bb4/1 -/.5 D5/.5 E5/.5 D5/.5 Bb4/.5 G4/.5|A4/1 F4/1 -/.5 A4/.5 C5/.5 F#4/.5|G4/1.5 E4/.5 -/2' },
  bollwerk: { tempo: 114, temps: 4, swing: 0.65, grille: 'F7|Bb7|F7|Cm7 F7|Bb7|Bo|F7|Am7b5 D7|Gm7|C7|F7 D7|Gm7 C7', theme: 'F4/.5 Ab4/.5 A4/.5 C5/1 -/1.5|F4/.5 Ab4/.5 Bb4/.5 D5/1 -/1.5|F4/.5 Ab4/.5 A4/.5 C5/.5 Eb5/.5 C5/1 -/.5|-/4|F4/.5 Ab4/.5 Bb4/.5 D5/1 -/1.5|F4/.5 Ab4/.5 B4/.5 D5/1 -/1.5|C5/1.5 A4/.5 F4/1 -/1|-/2 C5/.5 A4/.5 F#4/.5 Eb4/.5|D4/1 F4/.5 Bb4/1 A4/.5 G4/1|E4/1 G4/.5 Bb4/1 A4/.5 G4/1|F4/2 -/2|-/4' },
  potiers: { tempo: 108, temps: 4, swing: 0.5, bossa: true, grille: 'CM7|Am7|Dm7|G7|Em7|A7|Dm7|G7|FM7|Fm6|Em7|A7|Dm7|G7|CM7|G7', theme: 'E5/1.5 D5/.5 B4/2|C5/3 -/1|A4/1.5 C5/.5 E5/2|D5/3 -/1|-/.5 B4/.5 D5/.5 G5/1 E5/1.5|C#5/3 -/1|-/.5 A4/.5 C5/.5 F5/1 D5/1.5|B4/3 -/1|A4/1.5 C5/.5 E5/1 C5/1|Ab4/1.5 C5/.5 D5/2|B4/1.5 G4/.5 B4/1 D5/1|C#5/2 E5/1 G5/1|F5/1.5 E5/.5 D5/1 A4/1|B4/1.5 D5/.5 F5/2|E5/3 -/1|-/4' },
  reverberes: { tempo: 92, temps: 4, swing: 0.62, grille: 'Dm6|Dm6|Gm7|A7b9|Dm6|Bb7|Em7b5 A7b9|Dm6 A7b9|FM7|Gm7 C7|FM7|Bb7|Em7b5|A7b9|Dm6|Em7b5 A7b9', theme: '-/1 A4/.5 D5/.5 E5/1 F5/1|E5/1.5 D5/.5 A4/2|-/1 Bb4/.5 D5/.5 F5/1 G5/1|E5/1.5 C#5/.5 A4/2|-/1 A4/.5 D5/.5 E5/1 F5/1|D5/1.5 Bb4/.5 Ab4/2|G4/1 Bb4/1 C#5/1 E5/1|D5/3 -/1|C5/1.5 A4/.5 F4/1 A4/1|Bb4/1.5 D5/.5 C5/1 Bb4/1|A4/3 -/1|Ab4/1 Bb4/.5 D5/1.5 -/1|G4/1 Bb4/1 D5/1 E5/1|C#5/1.5 E5/.5 G4/2|F4/3 -/1|-/4' },
  decembre: { tempo: 126, temps: 3, swing: 0.62, grille: 'GM7|GM7|CM7|Cm6|Bm7|E7|Am7|D7|GM7|B7|Em7|A7|Am7|D7|GM7|Am7 D7', theme: 'B4/2 D5/1|F#5/2 D5/1|E5/2 C5/1|Eb5/2 C5/1|D5/2 B4/1|G#4/3|A4/1 C5/1 E5/1|D5/3|B4/2 D5/1|D#5/2 F#5/1|G5/2 E5/1|C#5/3|C5/1 B4/1 A4/1|F#4/2 A4/1|G4/2 -/1|-/3' },
  sauvage: { tempo: 124, temps: 4, swing: 0.64, grille: 'Bb6 G7|Cm7 F7|Dm7 G7|Cm7 F7|Bb7|Eb6 Eo|Bb6 G7|Cm7 F7', theme: 'Bb4/.5 D5/.5 F5/1 D5/.5 B4/1 -/.5|C5/.5 Eb5/.5 G5/1 Eb5/.5 C5/1 -/.5|D5/.5 F5/.5 A5/1 F5/.5 D5/1 -/.5|Eb5/.5 C5/.5 A4/1 F4/1 -/1|Ab4/.5 Bb4/.5 D5/1 F5/.5 D5/1.5|Eb5/1 G4/1 E5/1 G4/1|F5/1 D5/1 B4/1 D5/1|C5/1 A4/1 Bb4/1 -/1' },
  canal: { tempo: 72, temps: 4, swing: 0.6, grille: 'EbM7|EbM7|Dm7|Dm7|Cm7|F7|BbM7|BbM7', theme: 'G4/1 Bb4/1 D5/2|-/4|F4/1 A4/1 C5/2|-/4|Eb4/1 G4/1 Bb4/1 D5/1|C5/2 A4/2|Bb4/1 F4/2 -/1|-/4' },
};
// Chaque moment a ses morceaux, son instrument chantant, son accompagnement, et le silence qu’il laisse entre deux morceaux (en secondes).
const COULEURS = {
  matin: { liste: ['potiers', 'canal', 'premierRire'], chant: 'guitare', accords: 'guitare', silence: [22, 45], allure: 0.96, niveau: 0.62, voile: 3400 },
  jour: { liste: ['premierRire', 'sauvage', 'bollwerk', 'potiers'], chant: 'piano', accords: 'piano', silence: [20, 45], allure: 1, niveau: 0.6, voile: 4200 },
  soir: { liste: ['reverberes', 'bollwerk', 'canal'], chant: 'piano', accords: 'guitare', silence: [16, 35], allure: 0.94, niveau: 0.62, voile: 3000 },
  hiver: { liste: ['decembre', 'canal', 'reverberes'], chant: 'vibra', accords: 'piano', silence: [20, 40], allure: 0.95, niveau: 0.62, voile: 3800 },
  salle: { liste: ['bollwerk', 'sauvage', 'premierRire'], chant: 'piano', accords: 'piano', silence: [2, 5], allure: 1.04, niveau: 2, voile: 2400 },
  titre: { liste: ['premierRire'], chant: 'piano', accords: 'guitare', silence: [1e9, 1e9], allure: 1, niveau: 1.1, voile: 6000 },
};
const DO = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, demiton = (t) => DO[t[0]] + (t[1] === '#' ? 1 : t[1] === 'b' ? -1 : 0);
const hauteur = (t) => demiton(t) + 12 * (+t.at(-1) + 1);
// Notes tenues par l’accompagnement (sans la fondamentale, laissée à la contrebasse), puis gamme pour improviser.
const ACCORDS = { M7: [[4, 11, 2], [0, 2, 4, 7, 9, 11]], 6: [[4, 9, 2], [0, 2, 4, 7, 9]], 7: [[4, 10, 2], [0, 2, 4, 7, 9, 10]], '7b9': [[4, 10, 1], [0, 1, 4, 5, 7, 8, 10]], m7: [[3, 10, 2], [0, 2, 3, 5, 7, 10]], m6: [[3, 9, 2], [0, 2, 3, 5, 7, 9]], m7b5: [[3, 6, 10], [0, 3, 5, 6, 8, 10]], o: [[3, 6, 9], [0, 2, 3, 5, 6, 8, 9, 11]] };
function lireAccord(t) { const l = t[1] === '#' || t[1] === 'b' ? 2 : 1, [tenues, gamme] = ACCORDS[t.slice(l)]; return { r: demiton(t.slice(0, l)), tenues, gamme }; }
for (const M of Object.values(MORCEAUX)) { M.accords = M.grille.split('|').map((m) => m.split(' ').map(lireAccord)); M.chant = M.theme.split('|').map((m) => { let p = 0; return m.split(' ').flatMap((x) => { const [h, d] = x.split('/'), n = h === '-' ? [] : [[p, +d, hauteur(h)]]; p += +d; return n; }); }); }
const proche = (pc, but, bas, haut) => { let m = null; for (let n = bas; n <= haut; n++) if (((n - pc) % 12 + 12) % 12 === 0 && (m === null || Math.abs(n - but) < Math.abs(m - but))) m = n; return m ?? Math.round(but); };

/** Choisit un morceau et bâtit son plan : entrée, thème, improvisations, respiration, thème, fin. */
function composer(S, couleur) {
  const C = COULEURS[couleur], noms = C.liste.filter((n) => n !== S.dernierMorceau), nom = tirer(noms.length ? noms : C.liste), M = MORCEAUX[nom], n = M.accords.length, titre = couleur === 'titre'; S.dernierMorceau = nom;
  const tour = (genre, a = 0, b = n) => Array.from({ length: b - a }, (_, i) => ({ genre, i: a + i })), long = n > 8;
  const plan = titre ? tour('theme') : [...tour('entree', n - 4), ...tour('theme'), ...(long ? [] : tour('theme')), ...tour('solo'), ...(alea() < 0.5 ? tour('solo') : []), ...tour('souffle', 0, n / 2), ...tour('solo', n / 2), ...tour('theme')]; plan.push({ genre: 'fin', i: 0 }); // on finit sur l’accord de départ
  const bus = S.ctx.createGain(); bus.connect(S.scene); bus.gain.value = C.niveau; return { M, C, couleur, titre, plan, k: 0, bus, ton: titre ? 0 : Math.round(entre(-2, 2)), temps: 60 / (M.tempo * C.allure * (titre ? 1.04 : entre(0.95, 1.05))), basse: 36, chante: 69, phrase: null, fini: false };
}
function noter(S, J, nom, n, t, duree, force, pan = 0) {
  const l = orchestre[nom]; if (!l) return; let e = l[0]; for (const x of l) if (Math.abs(x[0] - n) < Math.abs(e[0] - n)) e = x;
  jouer(S, e[1], { t: Math.max(S.ctx.currentTime, t + cloche3() * 0.006), gain: force * entre(0.92, 1.08), vitesse: 2 ** ((n - e[0]) / 12), pan, duree, vers: J.bus });
}
const coup = (S, J, nom, t, force, pan = 0.25) => orchestre[nom] && jouer(S, tirer(orchestre[nom])[1], { t: Math.max(S.ctx.currentTime, t + cloche3() * 0.005), gain: force * entre(0.8, 1.15), vitesse: entre(0.95, 1.06), pan, vers: J.bus });
const place = (M, p) => { const e = Math.floor(p), x = p - e; return e + (x <= 0.5 ? x * 2 * M.swing : M.swing + (x - 0.5) * 2 * (1 - M.swing)); }; // le balancement : la deuxième croche arrive en retard

// Rythmes des phrases improvisées, sur deux mesures : départ et durée, en temps.
const PHRASES = { 4: [[[0.5, 0.5], [1, 0.5], [1.5, 1], [3, 0.5], [3.5, 1.5]], [[1, 0.5], [1.5, 0.5], [2, 0.5], [2.5, 1.5], [4.5, 0.5], [5, 1.5]], [[0, 1.5], [1.5, 0.5], [2, 1], [3.5, 2]], [[2, 0.5], [2.5, 0.5], [3, 0.5], [3.5, 0.5], [4, 1], [5.5, 1.5]], [[0.5, 1], [1.5, 1], [2.5, 1], [4, 2]], [[1.5, 0.5], [2, 1.5], [5.5, 0.5], [6, 1]]], 3: [[[0, 1], [1, 0.5], [1.5, 0.5], [2, 1], [3, 2]], [[1, 1], [2, 1], [3, 1.5], [4.5, 1]], [[0, 2], [2, 0.5], [2.5, 0.5], [3, 2.5]]] };
const ACCOMPAGNEMENTS = [[[0, 1.2], [1.5, 0.5]], [[1.5, 0.5], [3.5, 0.6]], [[2, 1.6]], [[0, 0.4], [2.5, 0.8]], [], [[0, 3]]];

function jouerMesure(S, J, t0) {
  const { M, C, plan } = J, mes = plan[J.k], b = J.temps, suivante = plan[J.k + 1], ac = M.accords[mes.i], N = M.temps, part = N / ac.length, a = (p) => t0 + place(M, p) * b, theme = mes.genre === 'theme', solo = mes.genre === 'solo', derniere = mes.genre === 'fin';
  const accordA = (p) => ac[Math.min(ac.length - 1, Math.floor(p / part))], suivant = M.accords[suivante ? suivante.i : 0][0], k = J.ton;
  // Contrebasse : à la blanche dans le thème, marchante dans les solos, avec une note d’approche vers l’accord suivant.
  ac.forEach((x, i) => {
    const but = (i + 1 < ac.length ? ac[i + 1] : suivant).r + k, r = proche(x.r + k, J.basse, 29, 46), vers = proche(but, r + (alea() < 0.5 ? 3 : -3), 29, 46), l = [], d = i * part;
    if (M.bossa) l.push([0, 1.4, r], [1.5, 0.45, r], [2, 1.4, r + 7 > 48 ? r - 5 : r + 7], [3.5, 0.45, vers]); else if (N === 3) l.push([0, theme ? 2.6 : 1, r], ...(theme && alea() < 0.6 ? [] : [[1, 0.9, proche(x.r + k + x.tenues[0], r + 3, 29, 48)], [2, 0.9, vers + (vers > r ? -1 : 1)]]));
    else if (part === 4 && (theme || mes.genre === 'souffle')) l.push([0, 1.9, r], [2, alea() < 0.4 ? 0.9 : 1.8, proche(x.r + k + 7, r, 29, 48)], ...(alea() < 0.4 ? [[3, 0.9, vers + (vers > r ? -1 : 1)]] : [])); else { l.push([0, 0.95, r]); if (part === 4) l.push([1, 0.95, proche(x.r + k + x.tenues[0], (r * 2 + vers) / 3 + 2, 29, 48)], [2, 0.95, proche(x.r + k + 7, (r + vers) / 2, 29, 48)]); l.push([part - 1, 0.95, vers + (alea() < 0.6 ? (vers > r ? -1 : 1) : alea() < 0.5 ? 1 : -1)]); }
    if (derniere) l.length = i ? 0 : 1; for (const [p, du, n] of l) { noter(S, J, 'basse', n, a(d + p), derniere ? 3 : du * b, p ? 0.4 : 0.47, -0.12); J.basse = n; }
  });
  // Balais.
  if (!derniere) for (let p = 0; p < N; p++) { const faible = N === 3 ? p > 0 : p % 2; coup(S, J, 'frotte', a(p) - 0.04, faible ? 0.5 : 0.32); if (M.bossa) { coup(S, J, 'tape', a(p), 0.22); coup(S, J, 'tape', a(p + 0.5), 0.14); } else { if (faible || solo) coup(S, J, 'tape', a(p), faible ? 0.42 : 0.2); if (solo && faible && alea() < 0.75) coup(S, J, 'tape', a(p + 0.5), 0.2); } if (faible && !(N === 3 && p === 1)) coup(S, J, 'pied', a(p), 0.35, 0.35); } else coup(S, J, 'frotte', a(0), 0.6);
  // Le chant : le thème écrit, ou une phrase inventée qui reprend souvent la précédente.
  const chant = [];
  if (theme && !derniere) for (const [p, d, n] of M.chant[mes.i]) chant.push([p, d, n + k]);
  if (solo) {
    if (!J.phrase || J.phrase.reste <= 0) { const redite = J.phrase && !J.phrase.muet && alea() < 0.45, muet = !redite && alea() < 0.24; J.phrase = { rythme: redite ? J.phrase.rythme : tirer(PHRASES[N]), pentes: redite ? J.phrase.pentes : Array.from({ length: 8 }, () => Math.round(cloche3() * 2.6)), muet, reste: 2, i: 0 }; }
    const F = J.phrase, d0 = (2 - F.reste) * N; if (!F.muet) for (const [p, d] of F.rythme) if (p >= d0 && p < d0 + N) { const x = accordA(p - d0), fort = p % 2 === 0, sorte = fort || d > 1 ? [...x.tenues, 7] : x.gamme, but = J.chante + (F.pentes[F.i++ % 8] || 1) * 1.5 + (69 - J.chante) * 0.16; let m = null; for (let n = 60; n <= 79; n++) if (sorte.includes(((n - k - x.r) % 12 + 12) % 12) && n !== J.chante && (m === null || Math.abs(n - but) < Math.abs(m - but))) m = n; J.chante = m; chant.push([p - d0, d, m]); }
    F.reste--;
  }
  const bas = C.chant === 'guitare' ? -5 : 0; for (const [p, d, n] of chant) noter(S, J, C.chant, n + (n + bas < 57 ? 0 : bas), a(p), d * b * 0.96 + (C.chant === 'vibra' ? 0.35 : 0.05), (theme ? 0.5 : 0.44) * (p % 1 ? 0.86 : 1), 0.18);
  // Accords : là où le chant se tait, de préférence.
  const rythme = derniere ? [[0, 6]] : mes.genre === 'entree' ? [] : N === 3 ? (alea() < 0.6 ? [[1, 1.4]] : [[0, 2.5]]) : mes.genre === 'souffle' ? (alea() < 0.5 ? [[0, 3]] : []) : tirer(ACCOMPAGNEMENTS);
  for (const [p, d] of rythme) { const x = accordA(Math.min(p, N - 0.01)), occupe = chant.some(([q, e]) => q < p + 0.3 && q + e > p); x.tenues.forEach((h, i) => noter(S, J, C.accords, proche(x.r + h + k, 60, 52, 67), a(p) + i * (derniere ? 0.035 : 0.006), d * b, (occupe ? 0.16 : 0.23) * (derniere ? 1.2 : 1), -0.22)); }
  if (derniere) noter(S, J, C.chant, proche(ac[0].r + k + 7, 72, 62, 77), a(0) + 0.1, 4, 0.4, 0.18);
  J.k++; return t0 + N * b;
}
/** Écrit la musique jusqu’à l’instant « jusqua ». Appelé toutes les 200 ms, une mesure d’avance. */
function avancerMusique(S, jusqua) {
  if (S.muette || !orchestre.basse || !orchestre.pied) return; const veut = S.couleur; if (!orchestre[COULEURS[veut].chant] || !orchestre[COULEURS[veut].accords]) return;
  if (S.prochain < S.ctx.currentTime) S.prochain = S.ctx.currentTime + 0.12;
  for (let garde = 0; S.prochain < jusqua && garde < 400; garde++) {
    if (!S.morceau) { const J = S.morceau = composer(S, veut); if (J.titre) plusTard(S, S.prochain + (J.plan.length - 1) * J.M.temps * J.temps + 1.4, () => rire(0.25, 1)); // le générique finit sur un premier rire
      S.voile.frequency.setTargetAtTime(COULEURS[veut].voile, S.ctx.currentTime, 0.3); }
    const J = S.morceau; S.prochain = jouerMesure(S, J, S.prochain);
    if (J.k >= J.plan.length) { const bus = J.bus; S.morceau = null; S.prochain += J.titre ? 1e9 : entre(...J.C.silence) + 2; plusTard(S, S.prochain + 3, () => bus.disconnect()); }
  }
}
function couperMorceau(S, fondu = 0.35) { const J = S.morceau; if (!J) return; S.morceau = null; const t = S.ctx.currentTime; J.bus.gain.setTargetAtTime(0, t, fondu); plusTard(S, t + fondu * 8, () => J.bus.disconnect()); }

// ---------- Sortie ----------
// Chaque son va dans un des trois bus (musique, ambiance, effets), puis dans un limiteur : rien ne sature, même une salle entière.
let S = null, coupe = false, cache = false, horloge = null, armee = false, enAttente = null;
const VOLUMES = { general: 0.7, musique: 0.7, ambiance: 0.7, effets: 0.7 }, gain = (v) => (borne(v) / 0.7) ** 2; // 0,7 : le mélange prévu
/** Réverbération : quelques échos proches, puis une traîne qui perd ses aigus. */
function resonance(ctx, duree, clarte, echos) {
  const n = Math.ceil(duree * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const x = i / n; y += ((alea() * 2 - 1) - y) * (clarte * (1 - 0.8 * x) + 0.02); d[i] = y * Math.exp(-6.9 * x) * Math.min(1, i / (0.008 * ctx.sampleRate)); } for (const e of echos) d[Math.min(n - 1, Math.floor((e + alea() * 0.003) * ctx.sampleRate))] += 0.7 * (alea() < 0.5 ? -1 : 1) * Math.exp(-e * 14); }
  return b;
}
const LIEUX = { rue: [0.5, 0.25, [0.045, 0.072, 0.11], 0.1], bar: [0.38, 0.4, [0.007, 0.012, 0.019, 0.026], 0.34], club: [0.65, 0.42, [0.011, 0.02, 0.031, 0.043], 0.42], theatre: [1.5, 0.42, [0.024, 0.041, 0.063, 0.09], 0.55] };
function monter(ctx) {
  const g = (v, vers) => { const n = ctx.createGain(); n.gain.value = v; if (vers) n.connect(vers); return n; }, limite = ctx.createDynamicsCompressor(), garde = ctx.createWaveShaper(), sortie = g(1, ctx.destination);
  Object.entries({ threshold: -11, knee: 6, ratio: 14, attack: 0.002, release: 0.16 }).forEach(([k, v]) => { limite[k].value = v; });
  const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.2 * Math.tanh((a - 0.7) / 0.2)); } garde.curve = c; // dernier rempart : jamais au-dessus de 0,9
  const recule = g(0.62, garde); limite.connect(recule); garde.connect(sortie); // le compresseur du navigateur remonte le niveau tout seul : on le redescend
  const general = g(coupe ? 0 : gain(VOLUMES.general), limite), musique = g(gain(VOLUMES.musique), general), ambiance = g(gain(VOLUMES.ambiance), g(0.5, general)), effets = g(gain(VOLUMES.effets), general);
  const jeu = g(1, musique), voile = ctx.createBiquadFilter(), scene = g(0.42, voile), piece = ctx.createConvolver(), reverb = g(0.2, piece); voile.type = 'lowpass'; voile.frequency.value = 4200; voile.Q.value = 0.4; voile.connect(jeu); piece.buffer = resonance(ctx, 0.9, 0.3, [0.013, 0.027]); scene.connect(reverb); piece.connect(voile);
  const salle = ctx.createConvolver(), retour = g(0.3, effets), envoi = g(1, salle); salle.connect(retour);
  const M = { ctx, sortie, general, musique, ambiance, effets, jeu, voile, scene, salle, retour, envoi, lieu: null, places: 0, public: 0, enScene: false, couleur: 'jour', muette: false, morceau: null, dernierMorceau: null, prochain: 0, actifs: new Set(), apres: [] }; poserLieu(M, 'rue'); return M;
}
function poserLieu(M, nom) { if (M.lieu === nom) return; M.lieu = nom; const [d, c, e, v] = LIEUX[nom]; M.salle.buffer = resonance(M.ctx, d, c, e); M.retour.gain.setTargetAtTime(v, M.ctx.currentTime, 0.05); }
/** Joue un son préparé, puis débranche tout quand il est fini. vers : le bus ; reverb : part envoyée dans l’acoustique du lieu. */
export function jouer(M, son, { t = M.ctx.currentTime, gain: v = 1, vitesse = 1, pan = 0, duree = null, vers = M.effets, reverb = 0, voile = 0, boucle = false } = {}) {
  const { ctx } = M, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = son; s.playbackRate.value = vitesse; s.loop = boucle; g.gain.value = v; let bout = s; const noeuds = [s, g];
  if (voile) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = voile; f.Q.value = 0.5; bout.connect(f); bout = f; noeuds.push(f); } bout.connect(g); bout = g;
  if (pan) { const p = ctx.createStereoPanner(); p.pan.value = borne(pan, -1, 1); bout.connect(p); bout = p; noeuds.push(p); } bout.connect(vers); if (reverb) { const e = ctx.createGain(); e.gain.value = reverb; bout.connect(e); e.connect(M.envoi); noeuds.push(e); }
  s.start(t); if (duree !== null && duree < son.duration / vitesse) { g.gain.setValueAtTime(v, t + duree); g.gain.setTargetAtTime(0, t + duree, 0.045); s.stop(t + duree + 0.35); }
  const vivant = { source: s, gain: g.gain }; M.actifs.add(vivant); s.onended = () => { M.actifs.delete(vivant); for (const n of noeuds) n.disconnect(); }; return vivant;
}
/** Arrête tout ce qui sonne ou allait sonner, en un dixième de seconde. */
export function taire() { if (!S) return; const t = S.ctx.currentTime; for (const v of S.actifs) { v.fini = true; v.gain.cancelScheduledValues(t); v.gain.setTargetAtTime(0, t, 0.025); v.source.stop(t + 0.15); } }
function plusTard(M, t, f) { M.apres.push([t, f]); }
/** La sortie si l’on peut jouer maintenant, sinon rien : un son demandé pendant une coupure est perdu, pas mis en attente. */
export const sortie = () => (S && (S.horsLigne || (!coupe && !cache && (S.ctx.state === 'running' || performance.now() - S.ne < 1500))) ? S : null);
function battre() { if (!sortie()) return; const t = S.ctx.currentTime; avancerMusique(S, t + 0.6); if (S.apres.length) S.apres = S.apres.filter(([q, f]) => q > t || (f(), false)); }
function veiller() { // muet ou onglet caché : fondu, puis tout s’arrête vraiment
  if (!S || S.horsLigne) return; const { ctx, sortie: s } = S, dort = coupe || cache, t = ctx.currentTime; s.gain.cancelScheduledValues(t); clearTimeout(S.sommeil);
  if (dort) { s.gain.setTargetAtTime(0, t, 0.025); S.sommeil = setTimeout(() => { if (coupe || cache) ctx.suspend(); }, 180); } else { ctx.resume(); s.gain.setTargetAtTime(1, t, 0.12); }
}
let prete = false;
/** Prépare les sons en mémoire, par tranches de quatre millisecondes. Sans effet la deuxième fois. */
export function preparer() {
  if (prete) return; prete = true;
  cuisiner(() => accorder(['basse', 'frotte', 'tape', 'pied', 'piano', 'guitare']));
  cuisiner(function* () { for (const r of ['franc', 'doux', 'fou']) for (let i = 0; i < VOIX.length; i++) yield* rangerRire(i, r); for (let i = 0; i < 24; i++) banque.mains.push(claquer()); yield; for (const i of [2, 6, 10, 0]) { banque.soupirs.push(tampon(yield* soupirer(VOIX[i]))); yield; } for (const i of [0, 4, 2, 10, 6]) { banque.toux.push(tampon(yield* tousser(VOIX[i]))); yield; } for (let i = 0; i < VOIX.length; i++) { banque.ouh.push(tampon(yield* ouhler(VOIX[i]))); yield; } for (const i of [2, 3, 7, 9]) { banque.cris.push(tampon(yield* crier(VOIX[i]))); yield; } for (let i = 0; i < VOIX.length; i++) yield* rangerRire(i, 'franc'); });
  for (const [cle, r] of Object.entries(FOULES)) cuisiner(() => mijoterFoule(cle, ...r));
  cuisiner(mijoterMurmure); cuisiner(function* () { for (const nom in OBJETS) { objet(nom); yield; } }); cuisiner(() => accorder(['vibra']));
}
/** À appeler après un geste du joueur (clic, touche) : les navigateurs refusent le son avant. */
export function demarrer() {
  if (S) { veiller(); return; }
  try { S = monter(new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })); } catch { return; }
  S.ne = performance.now(); S.ctx.resume?.(); preparer(); horloge ??= setInterval(battre, 200); S.prochain = S.ctx.currentTime + entre(3, 6); if (enAttente) { const f = enAttente; enAttente = null; f(); }
  document.addEventListener('visibilitychange', () => { cache = document.hidden; veiller(); }); cache = document.hidden; if (coupe || cache) veiller();
}
export function muet(v) { coupe = v; if (S) { S.general.gain.value = gain(VOLUMES.general); veiller(); } }
/** Volumes de 0 à 1 ; 0,7 est le mélange prévu. Renvoie les quatre valeurs. */
export function reglerVolumes(v = {}) { for (const k in VOLUMES) if (Number.isFinite(v[k])) { VOLUMES[k] = borne(v[k]); S?.[k].gain.setTargetAtTime(gain(VOLUMES[k]), S.ctx.currentTime, 0.05); } return { ...VOLUMES }; }
/** Niveau de la musique demandé par le jeu : 0,16 en ville, 0,05 sous un spectacle. */
export const volumeMusique = (v) => S?.jeu.gain.setTargetAtTime(v / 0.16, S.ctx.currentTime, 0.6);
/** Rend hors ligne ce que « action » déclenche : mesures et page d’écoute seulement. etapes : [[seconde, fonction], …]. */
export async function rendre(duree, action, { cadence = 48000, etapes = [] } = {}) {
  const M = monter(new OfflineAudioContext(2, Math.ceil(duree * cadence), cadence)); M.horsLigne = true; const dedans = (f) => { const vrai = S; S = M; try { f(M); } finally { S = vrai; } };
  M.dedans = dedans; for (const [t, f] of etapes) M.ctx.suspend(t).then(() => { dedans(f); M.ctx.resume(); }); dedans(action); return M.ctx.startRendering();
}
export const jouerMusique = (couleur, jusqua) => { if (S.couleur !== couleur || !S.prochain) { S.couleur = couleur; S.prochain = 0.05; } avancerMusique(S, jusqua); }; // essais
export const diagnostic = () => ({ etat: S?.ctx.state ?? 'éteint', vivants: S?.actifs.size ?? 0, attente: S?.apres.length ?? 0, recettes: recettes.length, morceau: S?.dernierMorceau ?? null, couleur: S?.couleur ?? null, lieu: S?.lieu ?? null });

// ---------- Fonctions du jeu ----------
/** Le court générique de l’écran titre. Il attend le premier geste, puis se joue une fois et finit sur… un premier rire. */
export function generique() {
  const lancer = () => forcerMusique('titre');
  preparer(); if (S) return lancer(); enAttente = lancer; if (armee) return; armee = true;
  const geste1 = () => { for (const e of ['pointerup', 'keydown']) removeEventListener(e, geste1, true); demarrer(); }; for (const e of ['pointerup', 'keydown']) addEventListener(e, geste1, true);
}
/** Joue tout de suite une couleur précise ; sans argument, fait taire le trio. Pour le générique et la page d’écoute. */
export function forcerMusique(couleur = null) { if (!S) return; couperMorceau(S, 0.1); S.muette = !couleur; if (couleur) { S.couleur = couleur; S.prochain = S.ctx.currentTime + 0.15; } }
/** La couleur de la musique suit l’heure, la saison et le lieu. ambiance() l’appelle toute seule. */
export function couleurMusique({ minute = 720, mois = 5, dansUneSalle = false } = {}) {
  if (!S) return; const c = dansUneSalle ? 'salle' : [11, 0, 1].includes(mois) ? 'hiver' : minute < 780 ? 'matin' : minute < 1080 ? 'jour' : 'soir'; if (c === S.couleur) return;
  if (c === 'salle' || ['salle', 'titre'].includes(S.couleur)) { couperMorceau(S, c === 'salle' ? 0.35 : 0.8); S.prochain = S.ctx.currentTime + (c === 'salle' ? 0.3 : entre(5, 9)); } S.couleur = c; if (!S.morceau) S.prochain = Math.min(S.prochain, S.ctx.currentTime + 12);
}
/** Le public entre : l’acoustique et la musique deviennent celles de la salle. */
export function entrerSalle(places = 60, public_ = places) { if (!S) return; S.places = places; S.public = public_; S.enScene = S.muette = false; poserLieu(S, places < 70 ? 'bar' : places < 300 ? 'club' : 'theatre'); couleurMusique({ dansUneSalle: true }); }
export function sortirSalle() { if (!S) return; S.places = S.public = 0; S.enScene = S.muette = false; poserLieu(S, 'rue'); }
/** Quelqu’un est au micro : la musique se tait, pour qu’on entende vraiment la salle. Elle revient quand il sort. */
export function enScene(oui) { if (!S || S.enScene === oui) return; S.enScene = S.muette = oui; if (oui) { couperMorceau(S, 0.25); if (sortie()) jouer(S, objet('micro'), { gain: 0.35, reverb: 0.5 }); } else S.prochain = S.ctx.currentTime + 0.5; }
export const etatSalle = () => (S ? { places: S.places, public: S.public, enScene: S.enScene } : null);

const large = (i, n) => borne((n > 1 ? (i / (n - 1) * 2 - 1) * 0.75 : 0) + cloche3() * 0.25, -0.9, 0.9);
/** Une foule rit. force : de 0 à 1, à quel point la vanne a marché. foule : combien de personnes écoutaient. */
export function rire(force = 0.5, foule = 20) {
  const M = sortie(); if (!M) return; const f = borne(force), n = Math.max(1, Math.round(foule * (0.04 + 0.94 * f ** 1.25))), k = Math.min(n, M.actifs.size > 120 ? 4 : 11), t0 = M.ctx.currentTime + 0.02, reste = n - k; // déjà beaucoup de bruit : on allège
  // Le volume monte avec la salle et avec la vanne, moins vite que dans la vraie vie pour ne jamais agresser.
  const masse = 0.62 * (0.34 + 0.66 * f) * n ** 0.23, part = reste > 0 ? 0.62 : 1, chacun = masse * part / Math.sqrt(k) * 1.05, reverb = M.lieu === 'rue' ? 0.5 : 0.8, ordre = VOIX.map((_, i) => i).sort(() => alea() - 0.5);
  for (let i = 0; i < k; i++) {
    const fi = borne(f + cloche3() * 0.26 - (i > k * 0.7 ? 0.12 : 0), 0.05), t = i === 0 ? 0 : entre(0.02, 0.1) - Math.log(1 - alea() * 0.95) * (0.32 - 0.2 * f), recul = entre(0, 1);
    jouer(M, prendreRire(ordre[i % ordre.length], rangForce(fi)), { t: t0 + t, gain: chacun * (1.15 - 0.55 * recul), vitesse: entre(0.95, 1.06), pan: large(i, k), reverb: reverb * (0.7 + 0.6 * recul), voile: n > 14 ? 5200 - 2200 * recul : 0 });
  }
  if (reste > 0) { const cle = f < 0.36 ? 'moyenne doux' : `${n > 60 ? 'grande' : 'moyenne'} ${f > 0.7 ? 'fou' : 'franc'}`, s = prendreFoule(cle); if (s) { jouer(M, s, { t: t0 + 0.04, gain: masse * 0.6 * Math.min(1, 0.4 + reste / 50), vitesse: entre(0.95, 1.05), reverb, voile: 6500 }); if (n > 250) jouer(M, s, { t: t0 + entre(0.12, 0.2), gain: masse * 0.42, vitesse: entre(0.86, 0.92), reverb: reverb * 1.2, voile: 3600 }); } }
  // La retombée : un rire en retard, un soupir ; après un triomphe, une seconde vague et quelques mains.
  const fin = t0 + (f > 0.78 ? 2.5 : 1.7); if (n > 2 && f > 0.4) for (let i = 0; i < 1 + (f > 0.7) + (n > 30); i++) jouer(M, prendreRire(ordre[(k + i) % ordre.length], alea() < 0.7 ? 'doux' : 'franc'), { t: fin + i * entre(0.3, 0.7), gain: chacun * 0.6, pan: entre(-0.7, 0.7), reverb });
  if (f > 0.6 && n > 3 && banque.soupirs.length) jouer(M, tirer(banque.soupirs), { t: fin + entre(0.4, 1.1), gain: chacun * 0.7, vitesse: entre(0.94, 1.06), pan: entre(-0.6, 0.6), reverb });
  if (f > 0.86 && n > 12) { mains(M, 1.1, 0.5, Math.min(40, n * 0.25), t0 + 0.9, 0.5); if (alea() < 0.5 && banque.cris.length) jouer(M, tirer(banque.cris), { t: t0 + entre(0.8, 1.4), gain: chacun * 0.8, pan: entre(-0.7, 0.7), reverb: 1 }); }
}
// Des mains : chaque personne a sa main, sa cadence, son départ et sa façon de s’arrêter.
function mains(M, d, force, n, t, volume = 1) {
  if (!banque.mains.length) for (let i = 0; i < 10; i++) banque.mains.push(claquer()); const combien = Math.max(1, Math.min(90, Math.round(n))), duree = d + 1.7, G = vide(duree), D = vide(duree);
  for (let i = 0; i < combien; i++) {
    const m = tirer(banque.mains), p = entre(0.1, 0.9), a = entre(0.35, 1), debut = i === 0 ? 0 : -Math.log(1 - alea() * 0.96) * (0.3 - 0.14 * force), arret = d * entre(0.66, 1.1) + (alea() < 0.22 ? entre(0.2, 0.9) : 0), T = 1 / (entre(3.1, 4.3) + 0.9 * force), loin = entre(0.02, 0.5); let x = debut, c = 0;
    while (x < arret + 0.5 && x < duree - 0.1) { const reste = borne((arret - x) / 0.45 + 0.25), g = a * Math.min(1, 0.55 + c * 0.2) * reste * entre(0.72, 1.1); if (g > 0.03) { const v = entre(0.96, 1.05); meler(G, m, x, g * Math.cos(p * Math.PI / 2), v, loin); meler(D, m, x, g * Math.sin(p * Math.PI / 2), v, loin); } x += T * (1 + cloche3() * 0.09) * (x > arret - 0.4 ? 1.2 : 1); c++; }
  }
  const niveau = volume * 1.5 * (0.5 + 0.5 * force) * n ** 0.2 / combien ** 0.5; jouer(M, tampon(adoucir(G, 0.001, 0.1), adoucir(D, 0.001, 0.1)), { t, gain: niveau, reverb: M.lieu === 'rue' ? 0.35 : 0.7 });
}
/** Applaudissements. d : durée du plein, avant que les mains s’arrêtent une à une. foule : par défaut, le public de la salle. */
export function applaudir(d = 2.4, force = 0.6, foule = null) { const M = sortie(); if (!M) return; const n = (foule ?? (M.public || 30)) * (0.45 + 0.55 * borne(force)), t = M.ctx.currentTime + 0.02; mains(M, d, borne(force), n, t); if (force > 0.72 && n > 15 && banque.cris.length) for (let i = 0; i < 1 + (n > 80); i++) jouer(M, tirer(banque.cris), { t: t + entre(0.4, d), gain: 0.32, vitesse: entre(0.93, 1.05), pan: entre(-0.8, 0.8), reverb: 1 }); }
/** Un « oooh » : la vanne était limite, et tout le monde le sait. */
export function oooh(force = 0.6, foule = 20) { const M = sortie(); if (!M) return; const n = Math.max(2, Math.round(foule * (0.3 + 0.5 * borne(force)))), k = Math.min(16, n), t0 = M.ctx.currentTime + 0.02; for (let i = 0; i < k; i++) jouer(M, banque.ouh.length ? tirer(banque.ouh) : tampon(toutDeSuite(ouhler(tirer(VOIX)))), { t: t0 + entre(0, 0.1) - Math.log(1 - alea() * 0.95) * 0.1, gain: 0.54 * (0.5 + 0.5 * force) * n ** 0.2 / Math.sqrt(k) * entre(0.6, 1.1), vitesse: entre(0.9, 1.1), pan: large(i, k), reverb: 0.8, voile: n > 14 ? 3800 : 0 }); }
/** Un bruit de salle isolé : 'toux', 'chaise', 'verre', 'murmure' ou 'gene' (un rire tout seul). apres : dans combien de secondes. */
export function reaction(type, apres = 0, volume = 1) {
  const M = sortie(); if (!M) return; const t = M.ctx.currentTime + 0.02 + apres, o = { t, pan: entre(-0.75, 0.75), reverb: 0.9, vitesse: entre(0.92, 1.08) };
  if (type === 'toux') jouer(M, banque.toux.length ? tirer(banque.toux) : tampon(toutDeSuite(tousser(tirer(VOIX)))), { ...o, gain: 0.3 * volume }); else if (type === 'gene') jouer(M, prendreRire(Math.floor(alea() * VOIX.length), 'doux'), { ...o, gain: 0.42 * volume }); else if (type === 'murmure') { if (banque.murmure) { const j = jouer(M, banque.murmure, { ...o, vitesse: 1, pan: 0, gain: 0, duree: 2.2, voile: 1800 }); j.gain.cancelScheduledValues(t); j.gain.setValueAtTime(0, t); j.gain.linearRampToValueAtTime(0.16 * volume, t + 0.5); j.gain.setTargetAtTime(0, t + 1.2, 0.35); } } else jouer(M, type === 'chaise' ? tampon(adoucir(regler(OBJETS.chaise(), 0.1))) : objet('verre'), { ...o, gain: (type === 'chaise' ? 0.6 : 0.7) * volume });
}
/** Un bide : d’abord le silence, puis ce que le silence laisse entendre. */
export function bide(force = 0, foule = 20) { const suite = [['toux', entre(0.75, 1.1)], ...(alea() < 0.75 ? [['chaise', entre(1.6, 2.2)]] : []), ...(foule < 130 && alea() < 0.45 ? [['verre', entre(1.3, 2.4)]] : []), ...(foule > 25 ? [['murmure', entre(1.1, 1.6)]] : []), ...(foule > 60 ? [['toux', entre(1.9, 2.6)]] : []), ...(force > 0.06 && foule > 5 ? [['gene', entre(0.35, 0.6)]] : [])]; for (const [type, t] of suite) reaction(type, t, foule > 60 && type !== 'murmure' ? 0.8 : 1); }

const bois = (nom, o) => { const M = sortie(); if (M) jouer(M, objet(nom), { reverb: 0.12, ...o, t: M.ctx.currentTime + (o?.apres ?? 0) }); };
export const clic = () => bois('clic', { vitesse: entre(0.96, 1.04), gain: 0.8 });
export const succes = () => { [[0, 0], [4, 0.08], [7, 0.16], [12, 0.27]].forEach(([n, t], i) => bois('lame', { apres: t, vitesse: 2 ** (n / 12), gain: [0.75, 0.7, 0.72, 0.5][i], pan: i * 0.12 - 0.18 })); };
export const echec = () => { bois('lameGrave', { vitesse: 2 ** (7 / 12), gain: 0.8 }); bois('lameGrave', { apres: 0.15, vitesse: 2 ** (3 / 12), gain: 0.85 }); };
export const argent = () => bois('argent', { gain: 0.9 });
export const colle = () => bois('colle', { gain: 0.95, vitesse: entre(0.95, 1.05) });
export const cloche = () => bois('cloche', { gain: 0.9 });
export const batterie = () => bois('batterie', { gain: 0.95, reverb: 0.5 });
export const murmure = () => banque.murmure;
/** Des rires qui s’échappent d’une salle, au loin. volume : de 0 à 1. */
export function rireAuLoin(volume = 0.5, pan = 0) { const M = sortie(), s = prendreFoule(alea() < 0.5 ? 'moyenne fou' : 'moyenne franc'); if (M && s) jouer(M, s, { t: M.ctx.currentTime + 0.02, gain: 0.2 * volume, vitesse: entre(0.94, 1.04), pan, vers: M.ambiance, reverb: 0.25 * volume, voile: 900 }); }
/** Les recettes elles-mêmes, pour les essais. Le jeu ne s’en sert pas. */
export const atelier = { toutDeSuite, battre, composer, jouerMesure, VOIX, rireDe, soupirer, tousser, ouhler, crier, parler, claquer, OBJETS, INSTRUMENTS, MORCEAUX, COULEURS, banque, orchestre };
