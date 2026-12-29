// Personnages : un seul maillage articulé par personne (donc un seul appel de dessin), sept os, silhouettes variées. Et la foule : où vont les passants, et ce qu’ils font en chemin.
import * as THREE from 'three';
import { Geo, compacter, hasard } from './geo.js';

// Chaque sommet suit un seul os, dont le numéro est rangé dans l’alpha de sa couleur : quatre fois moins de calculs qu’un habillage souple.
const rigide = (m) => { m.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <skinbase_vertex>', 'mat4 os = bindMatrixInverse * getBoneMatrix(bindMatrix[0][0] + floor(color.a * 255. + .5));').replace('#include <skinnormal_vertex>', 'objectNormal = (os * vec4(objectNormal, 0.)).xyz;')
    .replace('#include <skinning_vertex>', 'transformed = (os * vec4(transformed, 1.)).xyz;').replace('#include <color_vertex>', 'vColor = vec4(color.rgb * color.rgb, 1.);');
}; m.customProgramCacheKey = () => 'gens'; return m; };
const mat = rigide(new THREE.MeshLambertMaterial({ vertexColors: true })), matOmbre = rigide(new THREE.MeshDepthMaterial({ vertexColors: true, colorWrite: false }));
// Les os de tout le monde tiennent dans une seule image, envoyée une fois par image affichée au lieu d’une fois par personne. Chacun y a sa place, notée dans bindMatrix.
const NB_OS = 7, COTE_OS = 64, TOUS_OS = new Float32Array(COTE_OS * COTE_OS * 4), IMAGE_OS = new THREE.DataTexture(TOUS_OS, COTE_OS, COTE_OS, THREE.RGBAFormat, THREE.FloatType), LIBRES = Array.from({ length: Math.floor(COTE_OS * COTE_OS / 4 / NB_OS) }, (_, i) => i).reverse();
class Squelette extends THREE.Skeleton {
  constructor(os, inverses) { super(os, inverses); this.place = LIBRES.pop() ?? 0; this.boneMatrices = TOUS_OS.subarray(this.place * NB_OS * 16, (this.place + 1) * NB_OS * 16); this.boneTexture = IMAGE_OS; this.pret = false; }
  update() { if (this.pret) this.pret = false; else super.update(); }
  dispose() { if (this.place !== null) LIBRES.push(this.place); this.place = null; }
}
/** À appeler juste avant de dessiner la rue : place les os de tous ceux qu’on voit, en une fois. */
export function preparerOs(scene) { scene.updateMatrixWorld(); for (const g of scene.children) { const s = g.userData.maille?.skeleton; if (s && g.visible) { s.pret = false; s.update(); s.pret = true; } } }
const ENVELOPPE = new THREE.Sphere(new THREE.Vector3(0, 1.15, 0), 1.5);
// Ordre des os dans le squelette.
const CORPS = 0, TETE = 1, BOUCHE = 2, BRAS = [3, 4], JAMBES = [5, 6];

// Une même demande de coupe donne plusieurs coiffures, pour que deux artistes « court » ne soient pas jumeaux.
const VARIANTES = {
  court: ['court', 'court', 'brosse', 'boucle', 'meche'], long: ['long', 'queue', 'carre', 'tresses', 'long'],
  chignon: ['chignon', 'couettes', 'afro'], chauve: ['chauve'],
};
const NEUTRES = ['#2b3350', '#3b3b42', '#6b5a48', '#4a5f7a', '#23262e', '#5a4a63'];

// Détails d’allure tirés du look lui-même : une personne garde les mêmes en ville et sur scène.
function allure(look) {
  let h = 7; for (const k of [look.haut, look.peau, look.cheveux, look.coupe]) for (const l of String(k)) h = (h * 31 + l.charCodeAt(0)) >>> 0;
  const r = hasard(h), t = (l) => l[Math.floor(r() * l.length)], coupe = t(VARIANTES[look.coupe ?? 'court'] ?? [look.coupe]);
  return {
    coupe, bas: t(NEUTRES), carrure: 0.92 + r() * 0.26, taille: 0.95 + r() * 0.1, lunettes: r() < 0.3, barbe: look.coupe === 'chauve' && r() < 0.6,
    tenue: t(['uni', 'veste', 'rayures', 'capuche', look.coupe === 'chignon' ? 'robe' : 'veste']), chaussures: t(['#2a2228', '#f3efe6', '#7a4a2a', '#c4264b']),
  };
}

const complete = (look) => { const a = allure(look); return { ...a, ...look, coupe: a.coupe }; };

// Les mêmes boules, tubes et cubes servent à tout le monde : on ne les fabrique qu’une fois.
const FORMES = new Map();
const forme = (genre, ...p) => { const cle = genre + p.join(); let g = FORMES.get(cle); if (!g) FORMES.set(cle, g = new THREE[`${genre}Geometry`](...p)); return g; };

export function personne(look = {}) {
  const {
    haut = '#c4264b', bas = '#2b3350', peau = '#eab79a', cheveux = '#4a2f1f', coupe = 'court', chaussures = '#2a2228', taille = 1, echarpe = null, bonnet = null,
    carrure = 1, tenue = 'uni', lunettes = false, barbe = false, chapeau = null, sac = null, canne = false, micro = false, fin = false,
  } = look.bas === undefined ? complete(look) : look;
  const n = (k) => (fin ? Math.round(k * 1.7) : k), cap = (r, l, s = 6) => forme('Capsule', r, l, fin ? 4 : 2, n(s)), sph = (r, a = 6, b = 4) => forme('Sphere', r, n(a), n(b));
  const cyl = (r1, r2, h, s = 8, ouvert = false) => forme('Cylinder', r1, r2, h, n(s), 1, ouvert), cube = (l, h, p) => forme('Box', l, h, p);
  const c = new Geo(), os = [], pour = (i) => { while (os.length < c.pos.length / 3) os.push(i); };
  const large = 1.08 * carrure, epais = 0.82 * (0.55 + carrure * 0.45), xBras = 0.232 * large + 0.06;

  const clair = new THREE.Color(haut).getHSL({}).l > 0.6 ? '#20275c' : '#f3efe6';

  // Tronc et vêtements
  c.ajoute(cap(0.23, 0.42, 9), haut, 0, 1.12, 0, { sx: large, sz: epais });
  c.ajoute(cyl(0.246, 0.212, 0.26, 9), tenue === 'robe' ? haut : bas, 0, 0.865, 0, { sx: large * 1.03, sz: epais * 1.09 });
  if (carrure > 1.14 && !['robe', 'manteau'].includes(tenue)) c.ajoute(sph(0.21, 8, 6), haut, 0, 1.04, 0.045, { sx: 1.2 });
  if (tenue === 'veste') { c.ajoute(cube(0.15, 0.42, 0.05), clair, 0, 1.19, 0.172 * epais / 0.82); for (const k of [-1, 1]) c.ajoute(cube(0.05, 0.3, 0.05), haut, k * 0.095, 1.29, 0.185 * epais / 0.82, { rz: k * 0.22 }); }
  if (tenue === 'rayures') for (const y of [0.98, 1.12, 1.26]) c.ajoute(cyl(0.249, 0.249, 0.055, 9, true), clair, 0, y, 0, { sx: large, sz: epais });
  if (tenue === 'capuche') { c.ajoute(forme('Torus', 0.15, 0.065, n(4), n(8)), haut, 0, 1.47, -0.03, { rx: Math.PI / 2 - 0.35 }); c.ajoute(cube(0.22, 0.11, 0.05), haut, 0, 1.06, 0.185 * epais / 0.82); }
  if (tenue === 'manteau') c.ajoute(cyl(0.255, 0.33, 0.5, 9, true), haut, 0, 0.7, 0, { sx: large, sz: epais * 1.05 });
  if (tenue === 'robe') c.ajoute(cyl(0.235, 0.37, 0.4, 9, true), haut, 0, 0.62, 0, { sx: carrure, sz: 0.86 });
  if (echarpe) { c.ajoute(forme('Torus', 0.14, 0.06, n(5), n(9)), echarpe, 0, 1.5, 0.01, { rx: Math.PI / 2 }); c.ajoute(cube(0.1, 0.36, 0.05), echarpe, 0.09, 1.31, 0.2 * epais / 0.82, { rz: 0.1 }); }
  if (sac === 'dos') { c.ajoute(cube(0.32, 0.4, 0.17), '#d98f2f', 0, 1.2, -0.2 - 0.09 * epais); c.ajoute(cube(0.22, 0.16, 0.06), '#a8662a', 0, 1.12, -0.31 - 0.09 * epais); for (const k of [-1, 1]) c.ajoute(cube(0.045, 0.36, 0.03), '#a8662a', k * 0.13, 1.25, 0.183 * epais / 0.82); }
  if (sac === 'epaule') { c.ajoute(cube(0.11, 0.2, 0.24), '#7a4a2a', 0.25 * carrure + 0.05, 0.9, 0.02); c.ajoute(cube(0.035, 0.6, 0.02), '#5a3520', 0.03, 1.16, 0.19 * epais / 0.82, { rz: 0.62 }); }
  c.ajoute(cyl(0.08, 0.09, 0.14, 6), peau, 0, 1.52, 0); pour(CORPS);

  // Tête, yeux, coiffure
  c.ajoute(sph(0.235, 10, 8), peau, 0, 1.76, 0, { sy: 1.08 }); c.ajoute(sph(0.035, 5, 4), peau, 0, 1.735, 0.24);
  for (const k of [-1, 1]) { c.ajoute(sph(0.03, 5, 4), '#1d1722', k * 0.088, 1.79, 0.212); c.ajoute(cube(0.075, 0.018, 0.02), cheveux, k * 0.09, 1.862, 0.215, { rz: -k * 0.12 }); c.ajoute(sph(0.045, 5, 4), peau, k * 0.232, 1.76, 0); }
  if (lunettes) { for (const k of [-1, 1]) { c.ajoute(forme('Torus', 0.058, 0.011, 3, n(8)), '#23202b', k * 0.09, 1.79, 0.236); c.ajoute(cube(0.012, 0.016, 0.22), '#23202b', k * 0.2, 1.8, 0.12, { ry: -k * 0.32 }); } c.ajoute(cube(0.05, 0.013, 0.012), '#23202b', 0, 1.8, 0.246); }
  if (barbe) { c.ajoute(forme('Sphere', 0.243, n(9), n(5), 0, 6.29, 1.9, 1.24), cheveux, 0, 1.762, 0.002, { sy: 1.12 }); c.ajoute(cube(0.13, 0.026, 0.03), cheveux, 0, 1.7, 0.228); }
  const calotte = (r = 0.258, y = 1.79, couleur = cheveux, rx = -0.32) => c.ajoute(forme('Sphere', r, n(10), n(6), 0, 6.29, 0, 1.45), couleur, 0, y, -0.025, { rx });
  if (coupe === 'chauve') c.ajoute(forme('Torus', 0.2, 0.05, n(4), n(9), Math.PI), cheveux, 0, 1.74, -0.05, { rx: Math.PI / 2, rz: Math.PI });
  else {
    calotte();
    if (coupe === 'long') c.ajoute(cap(0.17, 0.26, 8), cheveux, 0, 1.56, -0.13, { sx: 1.3, sz: 0.6 });
    if (coupe === 'chignon') c.ajoute(sph(0.12, 7, 6), cheveux, 0, 2.02, -0.13);
    if (coupe === 'couettes') for (const k of [-1, 1]) c.ajoute(sph(0.115, 6, 5), cheveux, k * 0.22, 1.94, -0.1);
    if (coupe === 'brosse') c.ajoute(cyl(0.165, 0.225, 0.09, 8), cheveux, 0, 1.995, -0.02);
    if (coupe === 'boucle') for (let i = 0; i < 8; i++) { const a = i * 0.9, r = i === 7 ? 0 : 0.17; c.ajoute(forme('Icosahedron', 0.1, 0), cheveux, Math.cos(a) * r, 1.99 + (i === 7 ? 0.05 : 0), Math.sin(a) * r - 0.05, { ry: a }); }
    if (coupe === 'meche') c.ajoute(sph(0.14, 7, 5), cheveux, 0.06, 1.97, 0.1, { sx: 1.35, sy: 0.62, rz: -0.35 });
    if (coupe === 'queue') { c.ajoute(cap(0.065, 0.28, 6), cheveux, 0, 1.68, -0.31, { rx: 0.28 }); c.ajoute(sph(0.075, 6, 4), echarpe ?? '#c4264b', 0, 1.86, -0.25); }
    if (coupe === 'carre') c.ajoute(forme('Cylinder', 0.262, 0.285, 0.3, n(9), 1, true, 0.95, 4.38), cheveux, 0, 1.69, -0.015);
    if (coupe === 'tresses') for (const k of [-1, 1]) { c.ajoute(cap(0.052, 0.34, 5), cheveux, k * 0.2, 1.5, 0.07, { rz: k * 0.1 }); c.ajoute(sph(0.05, 5, 4), '#ffc63a', k * 0.19, 1.31, 0.07); }
    if (coupe === 'afro') c.ajoute(forme('Icosahedron', 0.33, fin ? 2 : 1), cheveux, 0, 1.96, -0.1);
  }
  if (bonnet) { calotte(0.268, 1.82, bonnet, -0.2); c.ajoute(sph(0.06, 5, 4), '#ffffff', 0, 2.11, -0.07); }
  if (chapeau === 'casquette') { calotte(0.268, 1.82, haut, -0.1); c.ajoute(cyl(0.17, 0.17, 0.025, 8), haut, 0, 1.87, 0.22, { sz: 0.85, rx: 0.12 }); }
  if (chapeau === 'beret') { c.ajoute(sph(0.27, 9, 6), '#2b2b33', 0.05, 1.985, -0.04, { sy: 0.34, rz: -0.18 }); c.ajoute(cube(0.02, 0.06, 0.02), '#2b2b33', 0.07, 2.08, -0.04); }
  if (chapeau === 'feutre') { c.ajoute(cyl(0.36, 0.36, 0.025, 11), '#6b5a48', 0, 1.93, -0.02); c.ajoute(cyl(0.18, 0.235, 0.19, 9), '#6b5a48', 0, 2.03, -0.02); c.ajoute(cyl(0.238, 0.242, 0.05, 9, true), '#2a2228', 0, 1.965, -0.02); }
  pour(TETE);
  // La bouche a son os : elle sourit au repos et s’ouvre quand la personne parle.
  c.ajoute(forme('Circle', 0.066, n(7), Math.PI, Math.PI), '#7a2430', 0, 1.682, 0.24, { rx: 0.14 }); pour(BOUCHE);

  const jambe = tenue === 'robe' ? peau : bas;
  [-1, 1].forEach((k, i) => { c.ajoute(cap(0.072 + 0.006 * carrure, 0.4), haut, k * xBras, 1.14, 0); c.ajoute(sph(0.075, 6, 5), peau, k * xBras, 0.83, 0);
    if (i && sac === 'cabas') { c.ajoute(cube(0.1, 0.3, 0.26), '#f3efe6', k * xBras, 0.6, 0.02); c.ajoute(cube(0.11, 0.1, 0.27), '#c4264b', k * xBras, 0.6, 0.02); }
    if (i && canne) { c.ajoute(cyl(0.016, 0.016, 0.78, 5), '#5a3520', k * xBras, 0.44, 0.06); c.ajoute(cube(0.03, 0.03, 0.14), '#5a3520', k * xBras, 0.83, 0.05); }
    if (i && micro) { c.ajoute(cyl(0.021, 0.028, 0.2, 6), '#23202b', k * xBras, 0.9, 0.07, { rx: Math.PI / 4 }); c.ajoute(sph(0.048, 7, 6), '#c9ced6', k * xBras, 0.98, 0.15); }
    pour(BRAS[i]); });
  [-1, 1].forEach((k, i) => { c.ajoute(cap(0.092, 0.52), jambe, k * 0.115, 0.44, 0); c.ajoute(cube(0.15, 0.1, 0.27), chaussures, k * 0.115, 0.06, 0.05); pour(JAMBES[i]); });

  // De loin, et pour l’ombre : la même silhouette en deux cents triangles, un peu plus mince pour ne jamais dépasser.
  const pres = c.pos.length / 3, tube = (r1, r2, h, s = 5) => forme('Cylinder', r1, r2, h, s, 1, true);
  c.ajoute(forme('Capsule', 0.22, 0.42, 1, 6), haut, 0, 1.12, 0, { sx: large, sz: epais }); c.ajoute(tube(0.24, 0.2, 0.26, 6), tenue === 'robe' ? haut : bas, 0, 0.865, 0, { sx: large, sz: epais });
  if (tenue === 'manteau') c.ajoute(tube(0.25, 0.32, 0.5, 6), haut, 0, 0.7, 0, { sx: large, sz: epais }); if (tenue === 'robe') c.ajoute(tube(0.23, 0.36, 0.4, 6), haut, 0, 0.62, 0, { sx: carrure, sz: 0.86 }); if (echarpe) c.ajoute(tube(0.17, 0.19, 0.12, 6), echarpe, 0, 1.5, 0); if (sac === 'dos') c.ajoute(cube(0.32, 0.4, 0.17), '#d98f2f', 0, 1.2, -0.2 - 0.09 * epais); pour(CORPS);
  c.ajoute(forme('Icosahedron', 0.245, 0), peau, 0, 1.76, 0); if (coupe !== 'chauve' || bonnet) c.ajoute(forme('Sphere', 0.262, 6, 2, 0, 6.29, 0, 1.5), bonnet ?? cheveux, 0, 1.79, -0.03, { rx: -0.32 }); if (['long', 'queue', 'carre', 'tresses'].includes(coupe)) c.ajoute(tube(0.2, 0.17, 0.4), cheveux, 0, 1.6, -0.12, { sz: 0.6 }); if (coupe === 'afro') c.ajoute(forme('Icosahedron', 0.32, 0), cheveux, 0, 1.96, -0.1); if (chapeau) c.ajoute(tube(0.2, 0.3, 0.2, 6), chapeau === 'casquette' ? haut : chapeau === 'beret' ? '#2b2b33' : '#6b5a48', 0, 2, -0.02); pour(TETE);
  [-1, 1].forEach((k, i) => { c.ajoute(tube(0.07, 0.065, 0.52, 4), haut, k * xBras, 1.12, 0); if (i && sac === 'cabas') c.ajoute(cube(0.1, 0.3, 0.26), '#f3efe6', k * xBras, 0.6, 0.02); pour(BRAS[i]); }); [-1, 1].forEach((k, i) => { c.ajoute(tube(0.09, 0.08, 0.72, 4), jambe, k * 0.115, 0.44, 0); c.ajoute(cube(0.14, 0.1, 0.26), chaussures, k * 0.115, 0.06, 0.05); pour(JAMBES[i]); });

  // Squelette : chaque os pivote autour d’un point de repos, sans déformer la peau.
  const geo = compacter([{ g: c, classes: os }]), loin = os.length - pres; geo.setDrawRange(0, pres);
  const repos = [[0, 0, 0], [0, 1.56, 0], [0, 1.69, 0.2], [-xBras, 1.38, 0], [xBras, 1.38, 0], [-0.115, 0.8, 0], [0.115, 0.8, 0]], parents = [-1, CORPS, TETE, CORPS, CORPS, -1, -1];
  const g = new THREE.Group(), maille = new THREE.SkinnedMesh(geo, mat), bones = repos.map(() => new THREE.Bone());
  repos.forEach((p, i) => { const o = parents[i], b = o < 0 ? [0, 0, 0] : repos[o]; bones[i].position.set(p[0] - b[0], p[1] - b[1], p[2] - b[2]); (o < 0 ? maille : bones[o]).add(bones[i]); });
  const squelette = new Squelette(bones, repos.map((p) => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]))); maille.bind(squelette, new THREE.Matrix4()); maille.bindMatrix.elements[0] = squelette.place * NB_OS;
  maille.boundingSphere = ENVELOPPE; maille.castShadow = maille.receiveShadow = true; maille.customDepthMaterial = matOmbre;
  let voulu = null; if (!fin) { maille.onBeforeShadow = () => { voulu = geo.drawRange.start; geo.setDrawRange(pres, loin); }; maille.onAfterShadow = () => detailler(voulu > 0); }
  const detailler = (deLoin) => (deLoin ? geo.setDrawRange(pres, loin) : geo.setDrawRange(0, pres));
  g.add(maille); g.scale.setScalar(taille);
  const corps = bones[CORPS], tete = bones[TETE], bouche = bones[BOUCHE], bras = BRAS.map((i) => bones[i]), jambes = JAMBES.map((i) => bones[i]);
  bras.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * 0.1; }); bouche.scale.y = 0.4;
  g.userData = { corps, tete, bouche, jambes, bras, maille, detailler, phase: Math.random() * 6, elan: 0, salut: 0, roulis: 0 };
  // Les passants changent chaque mois : on rend leur mémoire graphique dès qu’ils quittent la scène.
  g.addEventListener('removed', () => { geo.dispose(); maille.skeleton.dispose(); });
  return g;
}

// vitesse en m/s ; geste : bras qui parlent. userData.salut : secondes restantes d’un signe de la main ; userData.roulis : inclinaison dans les virages.
export function anime(g, dt, vitesse, geste = 0) {
  const u = g.userData, marche = vitesse > 0.15; u.elan += ((marche ? Math.min(1, vitesse / 5) + 0.35 : 0) - u.elan) * (1 - Math.exp(-dt * 10));
  u.phase += dt * (marche ? 2.7 + vitesse * 1.1 : 2); // la cadence suit la vitesse : les pieds ne patinent pas
  const s = Math.sin(u.phase) * u.elan, calme = 1 - Math.min(1, u.elan);
  u.jambes[0].rotation.x = s * 0.75; u.jambes[1].rotation.x = -s * 0.75;
  u.bras[0].rotation.x = -s * 0.7 - geste * (0.7 + Math.sin(u.phase * 1.7) * 0.5); u.bras[1].rotation.x = s * 0.7 - geste * (0.9 + Math.sin(u.phase * 1.3 + 1) * 0.6); u.bras[1].rotation.z = 0.1;
  if (u.salut > 0) { u.salut -= dt; const k = Math.min(1, u.salut * 4, 1); u.bras[1].rotation.x *= 1 - k; u.bras[1].rotation.z = 0.1 + k * (2.5 + Math.sin(u.salut * 13) * 0.28); }
  u.corps.position.y = Math.abs(Math.cos(u.phase)) * 0.05 * u.elan + (u.elan < 0.1 ? Math.sin(u.phase) * 0.006 : 0);
  u.corps.rotation.x = u.elan * 0.07; u.corps.rotation.z = u.roulis;
  u.tete.rotation.y = Math.sin(u.phase * 0.31) * 0.26 * calme * (1 - geste * 0.5); u.tete.rotation.x = Math.sin(u.phase * 1.9) * 0.09 * geste;
  u.bouche.scale.y = 0.4 + geste * Math.abs(Math.sin(u.phase * 4.3)) * 1.1;
}

const HAUTS = ['#c4264b', '#2f8f83', '#5670c4', '#d98f2f', '#7a3f97', '#e8e4d8', '#3d4a5c', '#8fb58a', '#e0603f', '#39507e', '#ffc63a', '#20275c', '#b5647a'];
const PEAUX = ['#f2c9ae', '#eab79a', '#d29b74', '#a86e4a', '#7a4a30', '#f0c3a3'];
const CHEV = ['#2a1a14', '#4a2f1f', '#8a5a2f', '#c9a25a', '#111111', '#b9b9c2', '#a4502a', '#d9d9e0'];
// femme (facultatif) : vrai ou faux pour accorder barbe, robe et coiffure à un prénom ; sans lui, tout est possible.
export function auHasard(rnd, hiver = false, femme = null) {
  const t = (l) => l[Math.floor(rnd() * l.length)], cheveux = t(CHEV), age = cheveux === '#b9b9c2' || cheveux === '#d9d9e0', coupe = t(femme === true ? ['court', 'meche', 'boucle', 'long', 'long', 'queue', 'carre', 'tresses', 'chignon', 'chignon', 'afro', 'couettes'] : femme === false ? ['court', 'court', 'court', 'brosse', 'brosse', 'boucle', 'meche', 'meche', 'afro', 'queue', 'chauve', 'chauve', 'chauve'] : ['court', 'court', 'brosse', 'boucle', 'meche', 'long', 'queue', 'carre', 'tresses', 'chignon', 'afro', 'couettes', 'chauve', 'chauve']);
  const ras = ['court', 'brosse', 'chauve'].includes(coupe), couvre = hiver ? rnd() < 0.5 : false;
  return personne({
    haut: t(HAUTS), bas: t(NEUTRES), peau: t(PEAUX), cheveux, coupe: age && ['couettes', 'afro', 'tresses'].includes(coupe) ? 'chignon' : coupe, chaussures: t(['#2a2228', '#2a2228', '#7a4a2a', '#f3efe6']),
    taille: 0.9 + rnd() * 0.2, carrure: 0.88 + rnd() * rnd() * 0.5, tenue: hiver ? t(['manteau', 'manteau', 'capuche', 'uni']) : t(['uni', 'veste', 'rayures', 'capuche', 'manteau', femme ?? !ras ? 'robe' : 'uni']),
    lunettes: rnd() < (age ? 0.5 : 0.22), barbe: femme !== true && (coupe === 'chauve' || (femme === false && ras)) && rnd() < 0.5, sac: t([null, null, 'dos', 'epaule', 'cabas']), canne: age && rnd() < 0.35,
    chapeau: !couvre && ras && rnd() < 0.4 ? t(['casquette', 'beret', 'feutre']) : null, echarpe: hiver ? t(HAUTS) : null, bonnet: couvre ? t(HAUTS) : null,
  });
}

// ---------- La foule ----------
/** Écarte p de q quand ils se touchent, avec un pas de côté pour que deux personnes face à face se contournent. */
export function ecarter(p, q, distance, dt = 0) {
  const dx = p.x - q.x, dz = p.z - q.z; if (dx > distance || dx < -distance || dz > distance || dz < -distance) return;
  const d = Math.hypot(dx, dz); if (d >= distance) return;
  const ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; p.x += ux * (distance - d) - uz * dt * 0.9; p.z += uz * (distance - d) + ux * dt * 0.9;
}
/** Règle une silhouette selon sa distance : invisible, lointaine ou détaillée, avec ou sans ombre. n : { gens, ombreGens, horizon }. */
export function presenter(g, d, n) {
  const u = g.userData, vu = d < n.horizon, deLoin = d > n.gens, ombre = d < n.ombreGens;
  if (u.vu !== vu) { u.vu = g.visible = g.matrixWorldAutoUpdate = vu; if (vu) g.updateMatrixWorld(true); }
  if (vu && u.deLoin !== deLoin) { u.deLoin = deLoin; u.detailler(deLoin); }
  if (u.ombre !== ombre) u.ombre = u.maille.castShadow = ombre;
}
const tourner = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), entre = (a, b) => a + Math.random() * (b - a);
/**
 * Fait vivre les passants. Chacun choisit une destination, la rejoint par les trottoirs, regarde une vitrine, entre dans une boutique, salue, bavarde.
 * p.etat : marche, pause, entre, dedans, sort, attend (devant la salle, avant une soirée) ou absent (pas encore sorti de chez soi).
 */
export function creerFoule({ ville, degage, heurte }) {
  const vise = { x: 0, z: 0 }; let places = [], rendezVous = null, tour = 0;
  // La plupart vont au plus près ; quelques-uns traversent la ville.
  function destination(p) {
    let choix = null, note = Infinity; const n = Math.random() < 0.3 ? 1 : 3;
    for (let i = 0; i < n; i++) { const d = ville.destinations[Math.floor(Math.random() * ville.destinations.length)], loin = Math.hypot(d.x - p.x, d.z - p.z); if (d === p.but || loin < 8) continue; if (loin < note) { note = loin; choix = d; } }
    return choix ?? ville.destinations[Math.floor(Math.random() * ville.destinations.length)];
  }
  function partir(p, but = destination(p)) { p.but = but; p.champ = ville.champ(but.x, but.z); p.etat = 'marche'; p.lache = 0; p.coince = 0; p.geste = 0; p.ecart = entre(-0.75, 0.75); if (!p.champ && but.genre !== 'attend') p.but = null; }
  const pause = (p, duree, face = null, geste = 0) => { p.etat = 'pause'; p.pause = duree; p.face = face; p.geste = geste; };
  /** Pose un passant quelque part en ville, déjà en chemin. */
  function installer(p, x, z) { const q = ville.praticable(x, z, 20) ?? { x, z }; p.x = q.x; p.z = q.z; p.cap = Math.random() * 6; p.allure = 0; p.repos = entre(4, 30); p.vise = 0; p.retard = 0; partir(p); }
  function arriver(p) {
    const b = p.but, z = Math.random();
    if (b.genre === 'attend') { p.etat = 'attend'; p.face = b.face; p.geste = 0; return; }
    if (b.genre === 'boutique' && z < 0.6) { p.etat = 'entre'; p.pause = 1.4 / p.v; p.face = b.rot; return; }
    if (b.genre === 'boutique' || b.genre === 'arret') return pause(p, entre(3, 9), b.rot);
    if (b.genre === 'place' && z < 0.75) return pause(p, entre(2, 7), Math.random() * 6);
    partir(p);
  }
  /** Devant la salle du joueur : une quinzaine de places en demi-cercle, qui laissent la porte libre. */
  function convoquer(porte, combien, passants) {
    if (rendezVous === porte) return; rendezVous = porte; places = [];
    if (!porte) { for (const p of passants) if (p.but?.genre === 'attend') partir(p); return; }
    for (let r = 2.7; r < 9 && places.length < 18; r += 1.15) for (let a = -1.45; a <= 1.45 && places.length < 18; a += 1.05 / r) { const b = porte.rot + a + r, x = porte.x + Math.sin(b) * r, z = porte.z + Math.cos(b) * r; if (Math.cos(b - porte.rot) > -0.15 && !heurte(x, z, 0.5) && places.every((q) => Math.hypot(q.x - x, q.z - z) > 0.95)) places.push({ x, z, genre: 'attend', face: 0 }); }
    places.forEach((q, i) => { const o = places[i ^ 1]; q.face = o && Math.hypot(o.x - q.x, o.z - q.z) < 2.6 ? Math.atan2(o.x - q.x, o.z - q.z) : Math.atan2(porte.x - q.x, porte.z - q.z); });
    // D’abord ceux qui sortent de chez eux pour l’occasion, puis des passants qui changent d’avis.
    const l = passants.filter((p) => p.etat !== 'dedans' && !p.occupe).sort((a, b) => (b.etat === 'absent') - (a.etat === 'absent')); l.slice(0, Math.min(combien, places.length)).forEach((p, i) => { if (p.etat === 'absent') { const a = Math.random() * 6.28, d = entre(38, 60); installer(p, porte.x + Math.sin(a) * d, porte.z + Math.cos(a) * d); } partir(p, places[i]); });
  }
  // Deux connaissances se croisent : un signe de la main, ou quelques mots.
  function rencontrer(p, q) {
    if (p.repos > 0 || q.repos > 0 || q.etat !== 'marche' || Math.hypot(p.x - q.x, p.z - q.z) > 3.6 || Math.cos(p.cap - q.cap) > 0.2) return false;
    p.repos = entre(25, 60); q.repos = entre(25, 60); if (Math.random() < 0.35) return false;
    if (Math.random() < 0.6) { p.g.userData.salut = 1.5; q.g.userData.salut = 1.7; } else { const t = entre(4, 10), a = Math.atan2(q.x - p.x, q.z - p.z); pause(p, t, a, 0.5); pause(q, t + 0.4, a + Math.PI, 0.35); }
    return true;
  }
  /** c : { H, artistes, cadre, cible, parle, renom, n (réglages d’affichage) }. */
  function vivre(dt0, passants, c) {
    const { H } = c; tour++;
    for (let i = 0; i < passants.length; i++) {
      const p = passants[i], u = p.g.userData, loin = Math.hypot(p.x - H.x, p.z - H.z); p.occupe = false;
      if (p.etat === 'absent') { presenter(p.g, 1e9, c.n); continue; }
      if (p.etat === 'dedans') { presenter(p.g, 1e9, c.n); if ((p.pause -= dt0) < 0) { p.etat = 'sort'; p.pause = 1.4 / p.v; p.face += Math.PI; } continue; }
      if (loin > 55 && (tour + i) % 3) { p.retard += dt0; continue; } // au loin, une image sur trois suffit
      const dt = Math.min(0.12, dt0 + p.retard); p.retard = 0; p.repos -= dt; let voulue = 0, face = null;
      if (c.cible === p.g && (c.parle || (loin < 2.1 && H.v < 0.6))) { p.occupe = true; if (!c.parle) face = Math.atan2(H.x - p.x, H.z - p.z); } else if (p.etat === 'pause') { face = p.face; if ((p.pause -= dt) < 0) partir(p); } else if (p.etat === 'attend') { face = p.face; p.geste = Math.max(0, Math.sin(tour * 0.004 + i * 2.1)) * 0.5; } else if (p.etat === 'entre' || p.etat === 'sort') {
        // La porte est peinte sur le mur : on la passe tout droit, et la façade fait le reste.
        face = p.face; voulue = p.v; p.x += Math.sin(face) * p.v * dt; p.z += Math.cos(face) * p.v * dt; if ((p.pause -= dt) < 0) { if (p.etat === 'entre') { p.etat = 'dedans'; p.pause = entre(7, 26); } else partir(p); }
      } else if (!p.but) partir(p); else {
        const b = p.but, reste = Math.hypot(b.x - p.x, b.z - p.z); voulue = p.v;
        if (reste < (b.genre === 'attend' ? 0.45 : 1.1)) { arriver(p); voulue = 0; } else {
          if ((p.vise -= dt) < 0) { p.vise = 0.16; if (reste < 3.5 || !p.champ || !ville.suivre(p.champ, p.x, p.z, vise)) { p.vx = b.x; p.vz = b.z; } else { const dx = vise.x - p.x, dz = vise.z - p.z, d = Math.hypot(dx, dz) || 1, X = vise.x - dz / d * p.ecart, Z = vise.z + dx / d * p.ecart, ok = !heurte(X, Z, 0.35); p.vx = ok ? X : vise.x; p.vz = ok ? Z : vise.z; } }
          face = Math.atan2(p.vx - p.x, p.vz - p.z) + (p.coince > 0.7 ? 1.2 * Math.sign(p.ecart || 1) : 0);
          const a = p.cap, x0 = p.x, z0 = p.z; p.x += Math.sin(a) * p.allure * dt; p.z += Math.cos(a) * p.allure * dt;
          if (loin < 70) { for (const x of c.artistes) ecarter(p, x, 0.85, dt); for (let k = 0; k < passants.length; k++) { const q = passants[k]; if (k !== i && q.etat !== 'absent' && q.etat !== 'dedans') { ecarter(p, q, 0.72, dt); if (k < i && (tour + i + k) % 20 === 0) rencontrer(p, q); } } ecarter(p, H, 0.7, dt); }
          degage(p, 0.3);
          // Qui n’avance plus contourne par un côté, puis par l’autre ; en vain, il va ailleurs.
          if (Math.hypot(p.x - x0, p.z - z0) < p.allure * dt * 0.35) p.coince += dt; else p.coince = Math.max(0, p.coince - dt * 0.6); if (p.coince > 1.5) { p.coince = 0; p.ecart = -(p.ecart || 0.5); if (++p.lache > 2 && b.genre !== 'attend') partir(p); else if (p.lache > 5) arriver(p); }
        }
        if (c.renom > 0.12 && loin < 4.5 && p.repos < 0 && Math.random() < dt * c.renom) { u.salut = 1.6; p.repos = entre(40, 90); } // la notoriété se voit dans la rue
      }
      if (c.cadre && !p.occupe) { ecarter(p, c.cadre.position, 1.5, dt); ecarter(p, c.cadre.passage, 1.3, dt); } // personne ne passe devant l’objectif pendant une conversation
      p.allure += (voulue - p.allure) * (1 - Math.exp(-dt * 5)); if (face !== null) p.cap += tourner(p.cap, face) * (1 - Math.exp(-dt * (voulue ? 5.5 : 4)));
      p.g.position.set(p.x, 0.06, p.z); if (!(p.occupe && c.parle)) p.g.rotation.y = p.cap; else p.cap = p.g.rotation.y;
      presenter(p.g, loin, c.n); if (loin < c.n.horizon) anime(p.g, dt, p.allure, p.occupe ? 0 : p.etat === 'pause' || p.etat === 'attend' ? p.geste : 0);
      if (p.rit > 0) { p.rit -= dt; u.corps.rotation.x = Math.sin(tour * 0.3) * 0.12; } // après anime(), qui remet le buste droit
    }
  }
  return { installer, vivre, convoquer, oublier: () => { rendezVous = null; places = []; } };
}
