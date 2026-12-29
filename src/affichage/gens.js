// Personnages : un seul maillage articulé par personne (donc un seul appel de dessin), sept os, silhouettes variées.
import * as THREE from 'three';
import { Geo, hasard } from './geo.js';

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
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

export function personne(look = {}) {
  const {
    haut = '#c4264b', bas = '#2b3350', peau = '#eab79a', cheveux = '#4a2f1f', coupe = 'court', chaussures = '#2a2228', taille = 1, echarpe = null, bonnet = null,
    carrure = 1, tenue = 'uni', lunettes = false, barbe = false, chapeau = null, sac = null, canne = false, micro = false, fin = false,
  } = look.bas === undefined ? complete(look) : look;
  const n = (k) => (fin ? Math.round(k * 1.7) : k), cap = (r, l, s = 6) => new THREE.CapsuleGeometry(r, l, fin ? 4 : 2, n(s)), sph = (r, a = 6, b = 4) => new THREE.SphereGeometry(r, n(a), n(b));
  const cyl = (r1, r2, h, s = 8, ouvert = false) => new THREE.CylinderGeometry(r1, r2, h, n(s), 1, ouvert), cube = (l, h, p) => new THREE.BoxGeometry(l, h, p);
  const c = new Geo(), os = [], pour = (i) => { while (os.length < c.pos.length / 3) os.push(i); };
  const large = 1.08 * carrure, epais = 0.82 * (0.55 + carrure * 0.45), xBras = 0.232 * large + 0.06;

  const clair = new THREE.Color(haut).getHSL({}).l > 0.6 ? '#20275c' : '#f3efe6';

  // Tronc et vêtements
  c.ajoute(cap(0.23, 0.42, 9), haut, 0, 1.12, 0, { sx: large, sz: epais });
  c.ajoute(cyl(0.246, 0.212, 0.26, 9), tenue === 'robe' ? haut : bas, 0, 0.865, 0, { sx: large * 1.03, sz: epais * 1.09 });
  if (carrure > 1.14 && !['robe', 'manteau'].includes(tenue)) c.ajoute(sph(0.21, 8, 6), haut, 0, 1.04, 0.045, { sx: 1.2 });
  if (tenue === 'veste') { c.ajoute(cube(0.15, 0.42, 0.05), clair, 0, 1.19, 0.172 * epais / 0.82); for (const k of [-1, 1]) c.ajoute(cube(0.05, 0.3, 0.05), haut, k * 0.095, 1.29, 0.185 * epais / 0.82, { rz: k * 0.22 }); }
  if (tenue === 'rayures') for (const y of [0.98, 1.12, 1.26]) c.ajoute(cyl(0.249, 0.249, 0.055, 9, true), clair, 0, y, 0, { sx: large, sz: epais });
  if (tenue === 'capuche') { c.ajoute(new THREE.TorusGeometry(0.15, 0.065, n(4), n(8)), haut, 0, 1.47, -0.03, { rx: Math.PI / 2 - 0.35 }); c.ajoute(cube(0.22, 0.11, 0.05), haut, 0, 1.06, 0.185 * epais / 0.82); }
  if (tenue === 'manteau') c.ajoute(cyl(0.255, 0.33, 0.5, 9, true), haut, 0, 0.7, 0, { sx: large, sz: epais * 1.05 });
  if (tenue === 'robe') c.ajoute(cyl(0.235, 0.37, 0.4, 9, true), haut, 0, 0.62, 0, { sx: carrure, sz: 0.86 });
  if (echarpe) { c.ajoute(new THREE.TorusGeometry(0.14, 0.06, n(5), n(9)), echarpe, 0, 1.5, 0.01, { rx: Math.PI / 2 }); c.ajoute(cube(0.1, 0.36, 0.05), echarpe, 0.09, 1.31, 0.2 * epais / 0.82, { rz: 0.1 }); }
  if (sac === 'dos') { c.ajoute(cube(0.32, 0.4, 0.17), '#d98f2f', 0, 1.2, -0.2 - 0.09 * epais); c.ajoute(cube(0.22, 0.16, 0.06), '#a8662a', 0, 1.12, -0.31 - 0.09 * epais); for (const k of [-1, 1]) c.ajoute(cube(0.045, 0.36, 0.03), '#a8662a', k * 0.13, 1.25, 0.183 * epais / 0.82); }
  if (sac === 'epaule') { c.ajoute(cube(0.11, 0.2, 0.24), '#7a4a2a', 0.25 * carrure + 0.05, 0.9, 0.02); c.ajoute(cube(0.035, 0.6, 0.02), '#5a3520', 0.03, 1.16, 0.19 * epais / 0.82, { rz: 0.62 }); }
  c.ajoute(cyl(0.08, 0.09, 0.14, 6), peau, 0, 1.52, 0); pour(CORPS);

  // Tête, yeux, coiffure
  c.ajoute(sph(0.235, 10, 8), peau, 0, 1.76, 0, { sy: 1.08 }); c.ajoute(sph(0.035, 5, 4), peau, 0, 1.735, 0.24);
  for (const k of [-1, 1]) { c.ajoute(sph(0.03, 5, 4), '#1d1722', k * 0.088, 1.79, 0.212); c.ajoute(cube(0.075, 0.018, 0.02), cheveux, k * 0.09, 1.862, 0.215, { rz: -k * 0.12 }); c.ajoute(sph(0.045, 5, 4), peau, k * 0.232, 1.76, 0); }
  if (lunettes) { for (const k of [-1, 1]) { c.ajoute(new THREE.TorusGeometry(0.058, 0.011, 3, n(8)), '#23202b', k * 0.09, 1.79, 0.236); c.ajoute(cube(0.012, 0.016, 0.22), '#23202b', k * 0.2, 1.8, 0.12, { ry: -k * 0.32 }); } c.ajoute(cube(0.05, 0.013, 0.012), '#23202b', 0, 1.8, 0.246); }
  if (barbe) { c.ajoute(new THREE.SphereGeometry(0.243, n(9), n(5), 0, 6.29, 1.9, 1.24), cheveux, 0, 1.762, 0.002, { sy: 1.12 }); c.ajoute(cube(0.13, 0.026, 0.03), cheveux, 0, 1.7, 0.228); }
  const calotte = (r = 0.258, y = 1.79, couleur = cheveux, rx = -0.32) => c.ajoute(new THREE.SphereGeometry(r, n(10), n(6), 0, 6.29, 0, 1.45), couleur, 0, y, -0.025, { rx });
  if (coupe === 'chauve') c.ajoute(new THREE.TorusGeometry(0.2, 0.05, n(4), n(9), Math.PI), cheveux, 0, 1.74, -0.05, { rx: Math.PI / 2, rz: Math.PI });
  else {
    calotte();
    if (coupe === 'long') c.ajoute(cap(0.17, 0.26, 8), cheveux, 0, 1.56, -0.13, { sx: 1.3, sz: 0.6 });
    if (coupe === 'chignon') c.ajoute(sph(0.12, 7, 6), cheveux, 0, 2.02, -0.13);
    if (coupe === 'couettes') for (const k of [-1, 1]) c.ajoute(sph(0.115, 6, 5), cheveux, k * 0.22, 1.94, -0.1);
    if (coupe === 'brosse') c.ajoute(cyl(0.165, 0.225, 0.09, 8), cheveux, 0, 1.995, -0.02);
    if (coupe === 'boucle') for (let i = 0; i < 8; i++) { const a = i * 0.9, r = i === 7 ? 0 : 0.17; c.ajoute(new THREE.IcosahedronGeometry(0.1, 0), cheveux, Math.cos(a) * r, 1.99 + (i === 7 ? 0.05 : 0), Math.sin(a) * r - 0.05, { ry: a }); }
    if (coupe === 'meche') c.ajoute(sph(0.14, 7, 5), cheveux, 0.06, 1.97, 0.1, { sx: 1.35, sy: 0.62, rz: -0.35 });
    if (coupe === 'queue') { c.ajoute(cap(0.065, 0.28, 6), cheveux, 0, 1.68, -0.31, { rx: 0.28 }); c.ajoute(sph(0.075, 6, 4), echarpe ?? '#c4264b', 0, 1.86, -0.25); }
    if (coupe === 'carre') c.ajoute(new THREE.CylinderGeometry(0.262, 0.285, 0.3, n(9), 1, true, 0.95, 4.38), cheveux, 0, 1.69, -0.015);
    if (coupe === 'tresses') for (const k of [-1, 1]) { c.ajoute(cap(0.052, 0.34, 5), cheveux, k * 0.2, 1.5, 0.07, { rz: k * 0.1 }); c.ajoute(sph(0.05, 5, 4), '#ffc63a', k * 0.19, 1.31, 0.07); }
    if (coupe === 'afro') c.ajoute(new THREE.IcosahedronGeometry(0.33, fin ? 2 : 1), cheveux, 0, 1.96, -0.1);
  }
  if (bonnet) { calotte(0.268, 1.82, bonnet, -0.2); c.ajoute(sph(0.06, 5, 4), '#ffffff', 0, 2.11, -0.07); }
  if (chapeau === 'casquette') { calotte(0.268, 1.82, haut, -0.1); c.ajoute(cyl(0.17, 0.17, 0.025, 8), haut, 0, 1.87, 0.22, { sz: 0.85, rx: 0.12 }); }
  if (chapeau === 'beret') { c.ajoute(sph(0.27, 9, 6), '#2b2b33', 0.05, 1.985, -0.04, { sy: 0.34, rz: -0.18 }); c.ajoute(cube(0.02, 0.06, 0.02), '#2b2b33', 0.07, 2.08, -0.04); }
  if (chapeau === 'feutre') { c.ajoute(cyl(0.36, 0.36, 0.025, 11), '#6b5a48', 0, 1.93, -0.02); c.ajoute(cyl(0.18, 0.235, 0.19, 9), '#6b5a48', 0, 2.03, -0.02); c.ajoute(cyl(0.238, 0.242, 0.05, 9, true), '#2a2228', 0, 1.965, -0.02); }
  pour(TETE);
  // La bouche a son os : elle sourit au repos et s’ouvre quand la personne parle.
  c.ajoute(new THREE.CircleGeometry(0.066, n(7), Math.PI, Math.PI), '#7a2430', 0, 1.682, 0.24, { rx: 0.14 }); pour(BOUCHE);

  const jambe = tenue === 'robe' ? peau : bas;
  [-1, 1].forEach((k, i) => { c.ajoute(cap(0.072 + 0.006 * carrure, 0.4), haut, k * xBras, 1.14, 0); c.ajoute(sph(0.075, 6, 5), peau, k * xBras, 0.83, 0);
    if (i && sac === 'cabas') { c.ajoute(cube(0.1, 0.3, 0.26), '#f3efe6', k * xBras, 0.6, 0.02); c.ajoute(cube(0.11, 0.1, 0.27), '#c4264b', k * xBras, 0.6, 0.02); }
    if (i && canne) { c.ajoute(cyl(0.016, 0.016, 0.78, 5), '#5a3520', k * xBras, 0.44, 0.06); c.ajoute(cube(0.03, 0.03, 0.14), '#5a3520', k * xBras, 0.83, 0.05); }
    if (i && micro) { c.ajoute(cyl(0.021, 0.028, 0.2, 6), '#23202b', k * xBras, 0.9, 0.07, { rx: Math.PI / 4 }); c.ajoute(sph(0.048, 7, 6), '#c9ced6', k * xBras, 0.98, 0.15); }
    pour(BRAS[i]); });
  [-1, 1].forEach((k, i) => { c.ajoute(cap(0.092, 0.52), jambe, k * 0.115, 0.44, 0); c.ajoute(cube(0.15, 0.1, 0.27), chaussures, k * 0.115, 0.06, 0.05); pour(JAMBES[i]); });

  // Squelette : chaque os pivote autour d’un point de repos, sans déformer la peau.
  const geo = c.geometrie(), poids = new Uint8Array(os.length * 4), index = new Uint8Array(os.length * 4);
  os.forEach((o, i) => { index[i * 4] = o; poids[i * 4] = 255; });
  geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(index, 4)); geo.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(poids, 4, true));
  const repos = [[0, 0, 0], [0, 1.56, 0], [0, 1.69, 0.2], [-xBras, 1.38, 0], [xBras, 1.38, 0], [-0.115, 0.8, 0], [0.115, 0.8, 0]], parents = [-1, CORPS, TETE, CORPS, CORPS, -1, -1];
  const g = new THREE.Group(), maille = new THREE.SkinnedMesh(geo, mat), bones = repos.map(() => new THREE.Bone());
  repos.forEach((p, i) => { const o = parents[i], b = o < 0 ? [0, 0, 0] : repos[o]; bones[i].position.set(p[0] - b[0], p[1] - b[1], p[2] - b[2]); (o < 0 ? maille : bones[o]).add(bones[i]); });
  maille.bind(new THREE.Skeleton(bones, repos.map((p) => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]))), new THREE.Matrix4());
  maille.boundingSphere = ENVELOPPE; maille.castShadow = maille.receiveShadow = true;
  g.add(maille); g.scale.setScalar(taille);
  const corps = bones[CORPS], tete = bones[TETE], bouche = bones[BOUCHE], bras = BRAS.map((i) => bones[i]), jambes = JAMBES.map((i) => bones[i]);
  bras.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * 0.1; }); bouche.scale.y = 0.4;
  g.userData = { corps, tete, bouche, jambes, bras, phase: Math.random() * 6, elan: 0 };
  // Les passants changent chaque mois : on rend leur mémoire graphique dès qu’ils quittent la scène.
  g.addEventListener('removed', () => { geo.dispose(); maille.skeleton.dispose(); });
  return g;
}

// vitesse en m/s ; geste : bras qui parlent.
export function anime(g, dt, vitesse, geste = 0) {
  const u = g.userData; u.elan += ((vitesse > 0.2 ? Math.min(1, vitesse / 5) + 0.35 : 0) - u.elan) * Math.min(1, dt * 10);
  u.phase += dt * (vitesse > 0.2 ? 4.4 + vitesse * 1.15 : 2);
  const s = Math.sin(u.phase) * u.elan, calme = 1 - Math.min(1, u.elan);
  u.jambes[0].rotation.x = s * 0.75; u.jambes[1].rotation.x = -s * 0.75;
  u.bras[0].rotation.x = -s * 0.7 - geste * (0.7 + Math.sin(u.phase * 1.7) * 0.5); u.bras[1].rotation.x = s * 0.7 - geste * (0.9 + Math.sin(u.phase * 1.3 + 1) * 0.6);
  u.corps.position.y = Math.abs(Math.cos(u.phase)) * 0.05 * u.elan + (u.elan < 0.1 ? Math.sin(u.phase) * 0.006 : 0);
  u.corps.rotation.x = u.elan * 0.07;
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
