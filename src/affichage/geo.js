// Accumulateur de géométrie : toute la ville tient dans quelques dizaines de maillages, un par secteur, à couleurs par sommet.
import * as THREE from 'three';

const c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
// Les mêmes teintes reviennent des milliers de fois : on ne les convertit qu’une.
const TEINTES = new Map();
const teinte = (couleur) => { let t = TEINTES.get(couleur); if (!t) { c.set(couleur); t = [c.r, c.g, c.b]; if (typeof couleur === 'string') TEINTES.set(couleur, t); } return t; };
const nm = new THREE.Matrix3(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();

export class Geo {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.m = new THREE.Matrix4(); }
  repere(x = 0, y = 0, z = 0, rot = 0) { this.m.makeRotationY(rot).setPosition(x, y, z); return this; }
  tri(p1, p2, p3_, couleur) {
    const [r, g, bl] = teinte(couleur), E = this.m.elements, ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2], wx = p3_[0] - p1[0], wy = p3_[1] - p1[1], wz = p3_[2] - p1[2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, X = E[0] * x + E[4] * y + E[8] * z, Y = E[1] * x + E[5] * y + E[9] * z, Z = E[2] * x + E[6] * y + E[10] * z, L = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
    for (let i = 0; i < 3; i++) {
      const p = i ? (i === 1 ? p2 : p3_) : p1;
      this.pos.push(E[0] * p[0] + E[4] * p[1] + E[8] * p[2] + E[12], E[1] * p[0] + E[5] * p[1] + E[9] * p[2] + E[13], E[2] * p[0] + E[6] * p[1] + E[10] * p[2] + E[14]);
      this.nor.push(X / L, Y / L, Z / L); this.col.push(r, g, bl);
    }
  }
  quad(p1, p2, p3_, p4, couleur) { this.tri(p1, p2, p3_, couleur); this.tri(p1, p3_, p4, couleur); }
  // Rectangle posé sur une façade (plan z constant, tourné vers +z, ou vers -z si dos).
  plaque(x, y, z, l, h, couleur, dos = false) {
    const g = x - l / 2, d = x + l / 2, bas = y - h / 2, ht = y + h / 2;
    if (dos) this.quad([d, bas, z], [g, bas, z], [g, ht, z], [d, ht, z], couleur);
    else this.quad([g, bas, z], [d, bas, z], [d, ht, z], [g, ht, z], couleur);
  }
  boite(x, y, z, l, h, p, couleur, sansDessous = true) {
    const X0 = x - l / 2, X1 = x + l / 2, Y0 = y, Y1 = y + h, Z0 = z - p / 2, Z1 = z + p / 2;
    this.quad([X0, Y0, Z1], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z1], couleur);
    this.quad([X1, Y0, Z0], [X0, Y0, Z0], [X0, Y1, Z0], [X1, Y1, Z0], couleur);
    this.quad([X1, Y0, Z1], [X1, Y0, Z0], [X1, Y1, Z0], [X1, Y1, Z1], couleur);
    this.quad([X0, Y0, Z0], [X0, Y0, Z1], [X0, Y1, Z1], [X0, Y1, Z0], couleur);
    this.quad([X0, Y1, Z1], [X1, Y1, Z1], [X1, Y1, Z0], [X0, Y1, Z0], couleur);
    if (!sansDessous) this.quad([X0, Y0, Z0], [X1, Y0, Z0], [X1, Y0, Z1], [X0, Y0, Z1], couleur);
  }
  // Toit à deux pans. axe 'x' : faîtage parallèle à la rue.
  toit(x, y, z, l, p, h, couleur, mur, axe = 'x', deb = 0.45) {
    if (axe === 'x') {
      const X0 = x - l / 2, X1 = x + l / 2, Z0 = z - p / 2, Z1 = z + p / 2, k = (h * deb) / (p / 2);
      this.quad([X0 - .1, y - k, Z1 + deb], [X1 + .1, y - k, Z1 + deb], [X1 + .1, y + h, z], [X0 - .1, y + h, z], couleur);
      this.quad([X1 + .1, y - k, Z0 - deb], [X0 - .1, y - k, Z0 - deb], [X0 - .1, y + h, z], [X1 + .1, y + h, z], couleur);
      this.tri([X1, y, Z1], [X1, y, Z0], [X1, y + h, z], mur);
      this.tri([X0, y, Z0], [X0, y, Z1], [X0, y + h, z], mur);
      this.quad([X0 - .1, y - k, Z0 - deb], [X1 + .1, y - k, Z0 - deb], [X1 + .1, y - k, Z1 + deb], [X0 - .1, y - k, Z1 + deb], couleur);
    } else {
      const X0 = x - l / 2, X1 = x + l / 2, Z0 = z - p / 2, Z1 = z + p / 2, k = (h * deb) / (l / 2);
      this.quad([X1 + deb, y - k, Z1 + deb], [X1 + deb, y - k, Z0 - deb], [x, y + h, Z0 - deb], [x, y + h, Z1 + deb], couleur);
      this.quad([X0 - deb, y - k, Z0 - deb], [X0 - deb, y - k, Z1 + deb], [x, y + h, Z1 + deb], [x, y + h, Z0 - deb], couleur);
      this.tri([X0, y, Z1], [X1, y, Z1], [x, y + h, Z1], mur);
      this.tri([X1, y, Z0], [X0, y, Z0], [x, y + h, Z0], mur);
      this.quad([X0 - deb, y - k, Z0 - deb], [X1 + deb, y - k, Z0 - deb], [X1 + deb, y - k, Z1 + deb], [X0 - deb, y - k, Z1 + deb], couleur);
    }
  }
  ajoute(geometrie, couleur, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    m2.compose(p3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s3.set(sx, sy, sz)).premultiply(this.m);
    nm.getNormalMatrix(m2); const [r, g, bl] = teinte(couleur), M = m2.elements, K = nm.elements;
    const P = geometrie.attributes.position.array, N = geometrie.attributes.normal.array, I = geometrie.index?.array, total = I ? I.length : P.length / 3;
    for (let k = 0; k < total; k++) {
      const i = (I ? I[k] : k) * 3, a0 = P[i], a1 = P[i + 1], a2 = P[i + 2], n0 = N[i], n1 = N[i + 1], n2 = N[i + 2];
      const X = K[0] * n0 + K[3] * n1 + K[6] * n2, Y = K[1] * n0 + K[4] * n1 + K[7] * n2, Z = K[2] * n0 + K[5] * n1 + K[8] * n2, L = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
      this.pos.push(M[0] * a0 + M[4] * a1 + M[8] * a2 + M[12], M[1] * a0 + M[5] * a1 + M[9] * a2 + M[13], M[2] * a0 + M[6] * a1 + M[10] * a2 + M[14]);
      this.nor.push(X / L, Y / L, Z / L); this.col.push(r, g, bl);
    }
    return this;
  }
  // Donne à chaque triangle, depuis l’indice « debut », sa propre orientation : feuillages et métal martelé accrochent la lumière par facettes.
  facettes(debut = 0) {
    const P = this.pos, N = this.nor;
    for (let i = debut; i < P.length; i += 9) {
      const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], wx = P[i + 6] - P[i], wy = P[i + 7] - P[i + 1], wz = P[i + 8] - P[i + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, L = Math.sqrt(x * x + y * y + z * z) || 1; for (let k = 0; k < 9; k += 3) { N[i + k] = x / L; N[i + k + 1] = y / L; N[i + k + 2] = z / L; }
    }
    return this;
  }
  // Double les triangles ajoutés depuis l’indice « debut » pour qu’on les voie aussi par derrière (toiles, parapluies, linge).
  envers(debut) {
    for (let i = debut, fin = this.pos.length; i < fin; i += 9) for (const j of [6, 3, 0]) for (let k = 0; k < 3; k++) { this.pos.push(this.pos[i + j + k]); this.nor.push(-this.nor[i + j + k]); this.col.push(this.col[i + j + k]); }
    return this;
  }
  // Petite pyramide à quatre faces : fleurs, feuilles, légumes.
  touffe(x, y, z, r, h, couleur) {
    const p = [[x - r, y, z - r], [x - r, y, z + r], [x + r, y, z + r], [x + r, y, z - r]], s = [x, y + h, z];
    for (let i = 0; i < 4; i++) this.tri(p[i], p[(i + 1) % 4], s, couleur);
  }
  // Barre ronde entre deux points : fils, tubes, charpentes, haubans.
  barre(p1, p2, r, couleur, cotes = 5) {
    a.set(...p1); b.set(...p2); const L = a.distanceTo(b), g = new THREE.CylinderGeometry(r, r, L, cotes, 1, true);
    q.setFromUnitVectors(v.set(0, 1, 0), n.copy(b).sub(a).normalize()); g.applyMatrix4(m2.compose(a.add(b).multiplyScalar(0.5), q, s3.set(1, 1, 1)));
    return this.ajoute(g, couleur);
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
  maillage(materiau, ombre = true) {
    const m = new THREE.Mesh(this.geometrie(), materiau);
    m.castShadow = ombre; m.receiveShadow = true;
    return m;
  }
}

// ---------- Assemblage : de longues listes de triangles vers des maillages compacts ----------
// Un sommet pèse 20 octets : position, orientation sur 4 octets, couleur sur 4 octets (racine carrée des composantes, pour garder les teintes sombres).
// Le quatrième octet de la couleur porte la classe de la surface : mur, fenêtre, feuillage… Le matériau y lit sa teinte de saison et sa lueur de nuit.
// Les sommets identiques sont fondus : la carte graphique calcule deux fois moins de points.
const TAILLE = 1 << 17, TABLE = new Int32Array(TAILLE), reel = new Float32Array(3), bits = new Int32Array(reel.buffer);
class Compacteur {
  constructor(max, uv) {
    this.pos = new Float32Array(max * 3); this.nor = new Int8Array(max * 4); this.col = new Uint8Array(max * 4); this.uv = uv ? new Uint16Array(max * 2) : null; this.index = new Uint32Array(max); this.n = this.k = 0;
    this.iN = new Int32Array(this.nor.buffer); this.iC = new Int32Array(this.col.buffer); this.iU = uv ? new Uint32Array(this.uv.buffer) : null; this.iP = new Int32Array(this.pos.buffer); TABLE.fill(0);
  }
  sommet(P, N, C, i, classe, UV = null) {
    reel[0] = P[i]; reel[1] = P[i + 1]; reel[2] = P[i + 2]; const n = this.n, n4 = n * 4;
    this.nor[n4] = Math.round(N[i] * 127); this.nor[n4 + 1] = Math.round(N[i + 1] * 127); this.nor[n4 + 2] = Math.round(N[i + 2] * 127);
    if (C) { this.col[n4] = Math.round(Math.sqrt(C[i]) * 255); this.col[n4 + 1] = Math.round(Math.sqrt(C[i + 1]) * 255); this.col[n4 + 2] = Math.round(Math.sqrt(C[i + 2]) * 255); } else this.col[n4] = this.col[n4 + 1] = this.col[n4 + 2] = 255;
    this.col[n4 + 3] = classe; let u = 0; if (UV) { const j = i / 3 * 2; this.uv[n * 2] = Math.round(UV[j] * 65535); this.uv[n * 2 + 1] = Math.round(UV[j + 1] * 65535); u = this.iU[n]; }
    const a0 = bits[0], a1 = bits[1], a2 = bits[2], no = this.iN[n], co = this.iC[n], { iP, iN, iC, iU } = this;
    let h = Math.imul(a0, 73856093) ^ Math.imul(a1, 19349663) ^ Math.imul(a2, 83492791) ^ Math.imul(no, 39916801) ^ Math.imul(co, 27644437) ^ Math.imul(u, 15485863); h = (h ^ (h >>> 15)) & (TAILLE - 1);
    for (;;) {
      const v = TABLE[h] - 1; if (v < 0) break;
      if (iP[v * 3] === a0 && iP[v * 3 + 1] === a1 && iP[v * 3 + 2] === a2 && iN[v] === no && iC[v] === co && (!iU || iU[v] === u)) { this.index[this.k++] = v; return v; }
      h = (h + 1) & (TAILLE - 1);
    }
    TABLE[h] = n + 1; iP[n * 3] = a0; iP[n * 3 + 1] = a1; iP[n * 3 + 2] = a2; this.index[this.k++] = n; this.n++; return n;
  }
  geometrie() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    if (this.uv) g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2, true));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.index.subarray(0, this.k)) : this.index.slice(0, this.k), 1)); return g;
  }
}
/** Une seule géométrie, dans l’ordre donné. liste : [{ g, classe }]. extra(sommet, rang) reçoit chaque sommet gardé. */
export function compacter(liste, extra = null) {
  let max = 0; for (const { g } of liste) max += g.pos.length / 3;
  const k = new Compacteur(max, !!liste[0].g.uv);
  let rang = 0; for (const { g, classe = 0, classes = null } of liste) for (let i = 0; i < g.pos.length; i += 3, rang++) { const v = k.sommet(g.pos, g.nor, g.uv ? null : g.col, i, classes ? classes[i / 3] : classe, g.uv); extra?.(v, rang); }
  return k.geometrie();
}
/**
 * Découpe la ville en secteurs : on ne dessine que ceux que la caméra ou le soleil voient.
 * liste : [{ g, classe, ombre }]. Dans chaque secteur, les triangles sont rangés ainsi : grands porteurs d’ombre, porteurs moyens, autres surfaces, puis les plus petits.
 * L’ombre ne dessine que le début (les grands seulement, loin du joueur) ; au loin, on se passe de la fin. userData.rangs donne ces longueurs.
 */
const matOmbre = new THREE.MeshDepthMaterial({ colorWrite: false }); // seule la profondeur compte : rien à peindre
export { matOmbre };
export function secteurs(liste, materiau, { cote = 48, cle = null, fin = 0.055, grand = 0.16, uv = false } = {}) {
  const cases = new Map(), debuts = []; let total = 0; for (const { g } of liste) { debuts.push(total); total += g.pos.length / 9; }
  const quel = new Uint16Array(total), rang = new Uint8Array(total), source = new Uint8Array(total); let t = 0;
  liste.forEach(({ g, ombre = false }, s) => {
    const P = g.pos;
    for (let i = 0; i < P.length; i += 9, t++) {
      const x = (P[i] + P[i + 3] + P[i + 6]) / 3, z = (P[i + 2] + P[i + 5] + P[i + 8]) / 3, k = cle ? cle(x, z) : (Math.floor(x / cote + 0.5) + 500) * 1000 + Math.floor(z / cote + 0.5) + 500;
      let c0 = cases.get(k); if (!c0) cases.set(k, c0 = { i: cases.size, n: [0, 0, 0, 0] });
      const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], wx = P[i + 6] - P[i], wy = P[i + 7] - P[i + 1], wz = P[i + 8] - P[i + 2], a0 = uy * wz - uz * wy, a1 = uz * wx - ux * wz, a2 = ux * wy - uy * wx;
      const aire = Math.sqrt(a0 * a0 + a1 * a1 + a2 * a2) / 2, r = aire < fin ? 3 : !ombre ? 2 : aire < grand ? 1 : 0; quel[t] = c0.i; rang[t] = r; source[t] = s; c0.n[r]++;
    }
  });
  const l = [...cases.values()], places = []; let o = 0; for (const c0 of l) { const [a0, a1, a2, a3] = c0.n; places.push([o, o + a0, o + a0 + a1, o + a0 + a1 + a2]); c0.debut = o; o += a0 + a1 + a2 + a3; }
  const ordre = new Uint32Array(total); for (t = 0; t < total; t++) ordre[places[quel[t]][rang[t]]++] = t;
  const groupe = new THREE.Group();
  for (const c0 of l) {
    const [a0, a1, a2, a3] = c0.n, n = a0 + a1 + a2 + a3, k = new Compacteur(n * 3, uv);
    for (let j = c0.debut; j < c0.debut + n; j++) { const s = source[ordre[j]], { g, classe = 0 } = liste[s], i = (ordre[j] - debuts[s]) * 9; for (let v0 = 0; v0 < 9; v0 += 3) k.sommet(g.pos, g.nor, uv ? null : g.col, i + v0, classe, uv ? g.uv : null); }
    const m = new THREE.Mesh(k.geometrie(), materiau), G = m.geometry, rangs = { ombre: a0 * 3, ombreFine: (a0 + a1) * 3, gros: (a0 + a1 + a2) * 3, tout: n * 3 };
    G.computeBoundingBox(); G.computeBoundingSphere(); m.userData.rangs = rangs; m.userData.ombre = rangs.ombreFine; m.castShadow = rangs.ombreFine > 0; m.customDepthMaterial = matOmbre; m.intersectsFrustum = (f) => f.intersectsBox(G.boundingBox); m.receiveShadow = true; m.matrixAutoUpdate = false;
    let voulu = Infinity; m.onBeforeShadow = () => { voulu = G.drawRange.count; G.setDrawRange(0, m.userData.ombre); }; m.onAfterShadow = () => G.setDrawRange(0, voulu);
    groupe.add(m);
  }
  groupe.matrixAutoUpdate = false; return groupe;
}

// Planche d’images : affiches, enseignes et fresques partagent une seule texture, donc un seul appel de dessin.
export class Planche {
  constructor(l, h) { this.toile = document.createElement('canvas'); this.toile.width = l; this.toile.height = h; this.x = this.toile.getContext('2d'); this.cx = this.cy = this.rang = 0; }
  // Réserve un rectangle, appelle dessin(x, l, h) avec l’origine dans son coin, renvoie sa position dans la texture.
  image(l, h, dessin) {
    if (this.cx + l > this.toile.width) { this.cx = 0; this.cy += this.rang; this.rang = 0; }
    if (this.cy + h > this.toile.height) console.warn('Planche d’images pleine');
    const { x } = this, X = this.cx, Y = this.cy; x.save(); x.beginPath(); x.rect(X, Y, l, h); x.clip(); x.translate(X, Y); dessin(x, l, h); x.restore();
    this.cx += l; this.rang = Math.max(this.rang, h);
    const L = this.toile.width, H = this.toile.height; return { u0: (X + 1) / L, u1: (X + l - 1) / L, v0: 1 - (Y + h - 1) / H, v1: 1 - (Y + 1) / H, ratio: l / h };
  }
  texture() { const t = new THREE.CanvasTexture(this.toile); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
}
// Rectangles qui prennent leur image dans une planche.
export class GeoImage extends Geo {
  constructor() { super(); this.uv = []; }
  pose(r, x, y, z, l, h = l / r.ratio, dos = false) {
    this.plaque(x, y, z, l, h, '#ffffff', dos); const { u0, u1, v0, v1 } = r;
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    return this;
  }
  geometrie() { const g = super.geometrie(); g.deleteAttribute('color'); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); return g; }
}

export function hasard(graine) { let t = graine >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

export const POLICE = '"Bricolage Grotesque Variable", system-ui, sans-serif';
export function toile(l, h, dessin) {
  const cv = document.createElement('canvas'); cv.width = l; cv.height = h;
  dessin(cv.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function texteAjuste(x, texte, cx, cy, large, taille, graisse = 800) {
  const poser = (t) => { x.font = `${graisse} ${t}px ${POLICE}`; return x.measureText(texte).width; };
  // La largeur suit la taille : une mesure suffit pour viser juste, une seconde pour vérifier.
  const l = poser(taille); if (l > large && taille > 8) { let t = Math.max(8, taille - 2 * Math.ceil((taille - taille * large / l) / 2)); while (poser(t) > large && t > 8) t -= 2; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(texte, cx, cy);
}

// ---------- Motifs partagés par la ville et les salles ----------
// Le grand rire : l’emblème de la ville à mesure que l’humour y prend racine.
export function bouche(x, cx, cy, r, levre = '#c4264b', dents = '#ffffff') {
  const o = (dy, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy + dy * r, rx * r, ry * r, 0, 0, 7); x.fill(); };
  o(0, 1, 0.76, levre); o(0.05, 0.81, 0.55, '#5a0f22'); o(-0.27, 0.7, 0.21, dents); o(0.37, 0.43, 0.2, '#ff7f93');
}
// Tissu imprimé à la manière des indiennes de Mulhouse : fleurs, feuilles et points en semis.
export function indienne(x, l, h, fond, encres, pas = 64, graine = 5) {
  const r = hasard(graine); x.fillStyle = fond; x.fillRect(0, 0, l, h);
  for (let j = 0, y = pas / 2; y < h + pas; y += pas * 0.86, j++) for (let i = 0; i <= l / pas + 1; i++) {
    const X = i * pas + (j % 2) * pas / 2, [c1, c2, c3] = encres, k = pas / 64, a0 = r() * 6;
    x.fillStyle = c3; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(X + s * 20 * k, y + 14 * k, 13 * k, 5 * k, s * 0.7, 0, 7); x.fill(); }
    x.fillStyle = c1; for (let p = 0; p < 6; p++) { const a = a0 + p * 1.047; x.beginPath(); x.ellipse(X + Math.cos(a) * 11 * k, y + Math.sin(a) * 11 * k, 9 * k, 6 * k, a, 0, 7); x.fill(); }
    x.fillStyle = c2; x.beginPath(); x.arc(X, y, 6 * k, 0, 7); x.fill();
    for (let p = 0; p < 3; p++) { x.beginPath(); x.arc(X + pas / 2 + Math.cos(p * 2.1) * 6 * k, y + Math.sin(p * 2.1) * 6 * k, 2.4 * k, 0, 7); x.fill(); }
  }
}
