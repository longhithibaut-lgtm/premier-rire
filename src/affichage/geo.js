// Accumulateur de géométrie : toute la ville tient dans quelques maillages à couleurs par sommet.
import * as THREE from 'three';

const c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
const nm = new THREE.Matrix3(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();

export class Geo {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.m = new THREE.Matrix4(); }
  repere(x = 0, y = 0, z = 0, rot = 0) { this.m.makeRotationY(rot).setPosition(x, y, z); return this; }
  tri(p1, p2, p3_, couleur) {
    c.set(couleur);
    a.set(...p2).sub(v.set(...p1)); b.set(...p3_).sub(v.set(...p1));
    n.crossVectors(a, b).normalize().transformDirection(this.m);
    for (const p of [p1, p2, p3_]) { v.set(...p).applyMatrix4(this.m); this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); }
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
    const g = geometrie.index ? geometrie.toNonIndexed() : geometrie;
    m2.compose(p3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s3.set(sx, sy, sz)).premultiply(this.m);
    nm.getNormalMatrix(m2); c.set(couleur);
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m2); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b);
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
  // Découpe en carreaux de « cote » mètres : la caméra et le soleil n’en dessinent que ce qu’ils voient.
  carreaux(materiau, ombre = true, cote = 80) {
    const cases = new Map(), P = this.pos;
    for (let i = 0; i < P.length; i += 9) {
      const k = `${Math.floor((P[i] + P[i + 3] + P[i + 6]) / 3 / cote + 0.5)},${Math.floor((P[i + 2] + P[i + 5] + P[i + 8]) / 3 / cote + 0.5)}`;
      let g = cases.get(k); if (!g) cases.set(k, g = new Geo());
      for (let j = i; j < i + 9; j++) { g.pos.push(P[j]); g.nor.push(this.nor[j]); g.col.push(this.col[j]); }
    }
    const groupe = new THREE.Group(); for (const g of cases.values()) groupe.add(g.maillage(materiau, ombre));
    return groupe;
  }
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
  do { x.font = `${graisse} ${taille}px ${POLICE}`; taille -= 2; } while (x.measureText(texte).width > large && taille > 8);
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
