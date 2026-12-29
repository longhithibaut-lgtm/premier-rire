// La caméra. Elle suit le joueur ; quand un mur, un auvent ou une colonne la gêne, elle tourne autour de lui. Elle ne prend jamais de hauteur pour s’en sortir.
import * as THREE from 'three';
import { obstacles, heurte, COLONNES } from '../affichage/ville.js';

const TETE = 1.75; // hauteur du regard
const AUVENT = { bas: 2.4, haut: 3.7, avancee: 1.65 }; // entre ces hauteurs, une façade porte peut-être un auvent
const PAS = 0.35, RECUL_MIN = 1.5;
const DETOURS = [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.15, -1.15, 1.5, -1.5, 1.9, -1.9, 2.4, -2.4, 2.9, -2.9];
const ecart = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Ce que le joueur règle à la souris. main : secondes pendant lesquelles il garde la main. figee : réservé aux prises de vue. */
export const regard = { lacet: 0, tangage: 0.3, zoom: 7.2, main: 0, figee: false };

// ---------- Ce qui gêne ----------
// Les marches et le canal sont des obstacles pour les pieds, pas pour la vue.
const cache = (o) => o.hw !== undefined && o.hw < 60 && (o.hd > 1.5 || (o.hw > 2 && o.hd < 0.5));
const dansBloc = (o, x, z, marge) => {
  const dx = x - o.x, dz = z - o.z, c = Math.cos(o.rot), s = Math.sin(o.rot);
  return Math.abs(dx * c - dz * s) < o.hw + marge && Math.abs(dx * s + dz * c) < o.hd + marge;
};
const voisins = (p, portee) => obstacles.filter((o) => cache(o) && Math.hypot(o.x - p.x, o.z - p.z) < portee + o.hw + o.hd);

/** Distance libre derrière le joueur dans une direction, jusqu’à « vise ». */
function reculLibre(p, murs, angle, vise) {
  const plat = Math.cos(regard.tangage), monte = Math.sin(regard.tangage) + 0.35 / vise, dx = -Math.sin(angle) * plat, dz = -Math.cos(angle) * plat;
  for (let k = 0.5; k <= vise; k += PAS) {
    const x = p.x + dx * k, z = p.z + dz * k, h = TETE + monte * k, marge = h > AUVENT.bas && h < AUVENT.haut ? AUVENT.avancee : 0.3;
    if (murs.some((o) => dansBloc(o, x, z, marge)) || COLONNES.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 1.15)) return k - PAS;
  }
  return vise;
}
/** Le plus petit détour qui donne assez de recul. 0 si la vue est déjà bonne. */
function meilleurDetour(p, murs, vise) {
  const assez = Math.min(vise, 5.5); let choix = 0, mieux = -Infinity;
  for (const detour of DETOURS) {
    const libre = Math.min(assez, reculLibre(p, murs, regard.lacet + detour, vise)), note = 3 * libre / assez - Math.abs(detour) * 0.55;
    if (detour === 0 && libre >= assez) return 0;
    if (note > mieux) { mieux = note; choix = detour; }
  }
  return choix;
}

export function creerCamera(cam) {
  const but = new THREE.Vector3(), vise = new THREE.Vector3(), tete = new THREE.Vector3();
  let recul = regard.zoom, voulu = null, attente = 0;

  function suivre(dt, H) {
    const murs = voisins(H, regard.zoom + 2); regard.main -= dt; attente -= dt;
    // Le joueur tourne lui-même la vue : on raccourcit, sans lui prendre la main.
    if (regard.main <= 0 && !regard.figee && attente <= 0) { attente = 0.12; const d = meilleurDetour(H, murs, regard.zoom); voulu = d ? regard.lacet + d : null; }
    if (regard.main > 0) voulu = null;
    if (voulu !== null) regard.lacet += ecart(regard.lacet, voulu) * Math.min(1, dt * 4.5);

    const libre = Math.max(RECUL_MIN, reculLibre(H, murs, regard.lacet, regard.zoom));
    recul += (libre - recul) * Math.min(1, dt * (libre < recul ? 14 : 3));
    // De très près, la caméra passe à côté de l’épaule : la tête ne bouche pas la vue.
    const epaule = 0.6 * Math.max(0, 1 - recul / 3.2), plat = Math.cos(regard.tangage), sin = Math.sin(regard.lacet), cos = Math.cos(regard.lacet);
    but.set(H.x - sin * plat * recul - cos * epaule, Math.max(0.5, TETE + 0.35 + Math.sin(regard.tangage) * recul), H.z - cos * plat * recul + sin * epaule);
    cam.position.lerp(but, Math.min(1, dt * 11)); vise.lerp(tete.set(H.x, TETE, H.z), Math.min(1, dt * 14)); cam.lookAt(vise);
  }

  /** Cadre une conversation entre le joueur et q, par-dessus l’épaule du joueur. Renvoie null si la place manque. genants : autres personnes. */
  function cadrer(H, q, genants = []) {
    const mx = (q.x + H.x) / 2, mz = (q.z + H.z) / 2, axe = Math.atan2(H.x - q.x, H.z - q.z), murs = voisins({ x: mx, z: mz }, 6);
    const degage = (x, z) => !murs.some((o) => dansBloc(o, x, z, 0.35)) && !genants.some((g) => Math.hypot(g.x - x, g.z - z) < 0.8);
    for (const loin of [3.5, 2.8, 2.2]) for (const biais of [1.1, -1.1, 0.85, -0.85, 1.4, -1.4, 0.6, -0.6, 1.75, -1.75, 0.35]) {
      const dx = Math.sin(axe + biais), dz = Math.cos(axe + biais); let ok = !heurte(mx + dx * loin, mz + dz * loin, 0.25);
      for (let k = 0.8; ok && k <= loin; k += 0.4) ok = degage(mx + dx * k, mz + dz * k);
      if (ok) return { position: new THREE.Vector3(mx + dx * loin, TETE, mz + dz * loin), cible: new THREE.Vector3(mx, 0.98, mz), passage: { x: mx + dx * loin * 0.6, z: mz + dz * loin * 0.6 } };
    }
    return null;
  }
  function converser(dt, cadre) { const k = Math.min(1, dt * 5); cam.position.lerp(cadre.position, k); vise.lerp(cadre.cible, k); cam.lookAt(vise); recul = regard.zoom * 0.6; }
  function survoler(temps, large) { const a = temps * 0.03 + 2.2; cam.position.set(Math.cos(a) * 78, 34, Math.sin(a) * 78); cam.lookAt(large ? Math.sin(a) * 22 : 0, 9, large ? -Math.cos(a) * 22 : 0); }
  function poser(H) { cam.position.set(H.x, 4, H.z); vise.set(H.x, TETE, H.z); }
  return { suivre, cadrer, converser, survoler, poser };
}
