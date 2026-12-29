// Le plan de la ville : la pastille du coin de l’écran et la grande carte. Lecture seule.
import { RUES, PLACE, ARRETS, empreintes, lieux } from '../affichage/ville.js';
import { $, esc, panneau } from './ui.js';
import { pluriel } from './francais.js';

const DEMI = 130, FIN = 3.2; // demi-largeur de la ville en mètres, pixels par mètre du fond
const fond = document.createElement('canvas'); fond.width = fond.height = DEMI * 2 * FIN;
const COULEURS = { lieu: '#c4264b', inconnu: '#ffc63a', connu: '#ffe39a', suivi: '#c4264b', libre: '#ffffff', collee: '#1d7a6e', tram: '#5670c4', encre: '#20275c' };

export function dessinerFond() {
  const x = fond.getContext('2d'); x.translate(DEMI * FIN, DEMI * FIN); x.scale(FIN, FIN);
  x.fillStyle = '#9db585'; x.fillRect(-DEMI, -DEMI, DEMI * 2, DEMI * 2);
  x.fillStyle = '#5f9bb0'; x.fillRect(-85, 114, 170, 14);
  x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#f3efe6';
  for (const r of RUES) { x.beginPath(); r.pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.lineWidth = r.l + r.t * 2; x.stroke(); }
  x.fillStyle = '#f3e2c4'; x.fillRect(-PLACE.x, -PLACE.z, PLACE.x * 2, PLACE.z * 2);
  for (const o of empreintes) { x.save(); x.translate(o.x, o.z); x.rotate(-o.rot); x.fillStyle = o.site ? COULEURS.lieu : '#a3a8c6'; x.fillRect(-o.hw, -o.hd, o.hw * 2, o.hd * 2); x.restore(); }
}

const rond = (x, a, b, r, couleur, bord = COULEURS.encre) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = couleur; x.fill(); x.lineWidth = r * 0.35; x.strokeStyle = bord; x.stroke(); };
function etoile(x, a, b, r) {
  x.beginPath(); for (let i = 0; i < 10; i++) { const t = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r; x.lineTo(a + Math.cos(t) * k, b + Math.sin(t) * k); }
  x.closePath(); x.fillStyle = COULEURS.suivi; x.fill(); x.lineWidth = r * 0.22; x.strokeStyle = '#fff'; x.stroke();
}
function marcheur(x, H, r) {
  x.save(); x.translate(H.x, H.z); x.rotate(-H.cap + Math.PI); x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.68, r * 0.8); x.lineTo(0, r * 0.44); x.lineTo(-r * 0.68, r * 0.8); x.closePath();
  x.fillStyle = COULEURS.encre; x.fill(); x.lineWidth = r * 0.2; x.strokeStyle = '#fff'; x.stroke(); x.restore();
}
// etat : { H, artistes: [{ a, x, z, ou }], colonnes: [{ x, z, i }], collees: [i], but, suivis: [id] }
function reperes(x, etat, k) {
  for (const a of ARRETS) rond(x, a.x, a.z, 1.9 * k, COULEURS.tram, '#fff');
  for (const c of etat.colonnes) rond(x, c.x, c.z, 1.35 * k, etat.collees.includes(c.i) ? COULEURS.collee : COULEURS.libre);
  for (const p of etat.artistes) if (etat.suivis.includes(p.a.id)) etoile(x, p.x, p.z, 3.2 * k); else rond(x, p.x, p.z, 1.8 * k, p.a.rencontre ? COULEURS.connu : COULEURS.inconnu);
}

export function dessinerMini(etat) {
  const x = $('#mini').getContext('2d'), rayon = 62, k = 160 / rayon, { H, but } = etat;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 320, 320); x.translate(160, 160); x.scale(k, k); x.translate(-H.x, -H.z);
  x.drawImage(fond, -DEMI, -DEMI, DEMI * 2, DEMI * 2); reperes(x, etat, 1.1);
  if (but) { let dx = but.x - H.x, dz = but.z - H.z; const d = Math.hypot(dx, dz), l = rayon - 6; if (d > l) { dx *= l / d; dz *= l / d; } rond(x, H.x + dx, H.z + dz, 4, COULEURS.inconnu, COULEURS.lieu); }
  marcheur(x, H, 5);
}

// ---------- Étiquettes ----------
const couper = (t) => { const mots = t.split(' '); if (t.length < 13 || mots.length < 2) return [t]; let i = 1, mieux = 99; for (let k = 1; k < mots.length; k++) { const e = Math.abs(mots.slice(0, k).join(' ').length - mots.slice(k).join(' ').length); if (e < mieux) { mieux = e; i = k; } } return [mots.slice(0, i).join(' '), mots.slice(i).join(' ')]; };
const recouvre = (a, b) => Math.max(0, Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x - a.l, b.x - b.l)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y - a.h, b.y - b.h));
/** Pose chaque nom au plus près de son lieu, là où il ne cache ni un autre nom, ni un repère. */
function etiqueter(x, noms, points, corps, limite) {
  const poses = points.map((p) => ({ x: p.x, y: p.z, l: 2.5, h: 2.5 }));
  x.font = `750 ${corps}px "Bricolage Grotesque Variable"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  for (const n of noms) {
    const lignes = couper(n.texte), l = Math.max(...lignes.map((t) => x.measureText(t).width)) / 2 + 1, h = lignes.length * corps * 0.52 + 0.4;
    let choix = null, cout = Infinity;
    for (const [dx, dy] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 1], [-0.7, 1], [0.7, -1], [-0.7, -1], [0, 1.7], [0, -1.7]]) {
      const p = { x: n.x + dx * (l + 6), y: n.z + dy * (h + 6), l, h }, dehors = Math.max(0, Math.abs(p.x) + l - limite) + Math.max(0, Math.abs(p.y) + h - limite);
      const c = poses.reduce((s2, q) => s2 + recouvre(p, q), 0) * 3 + Math.hypot(dx, dy) * 14 + dehors * 40; if (c < cout) { cout = c; choix = p; }
    }
    poses.push(choix);
    lignes.forEach((t, i) => { const y = choix.y + (i - (lignes.length - 1) / 2) * corps * 1.02; x.lineWidth = corps * 0.36; x.strokeStyle = '#fff'; x.strokeText(t, choix.x, y); x.fillStyle = COULEURS.encre; x.fillText(t, choix.x, y); });
  }
}
function numeroter(x, noms, corps) {
  x.font = `800 ${corps}px "Bricolage Grotesque Variable"`; x.textAlign = 'center'; x.textBaseline = 'middle';
  noms.forEach((n, i) => { rond(x, n.x, n.z, corps * 0.8, COULEURS.encre, '#fff'); x.fillStyle = '#fff'; x.fillText(i + 1, n.x, n.z + corps * 0.06); });
}

/** nomLieu : (id) => nom affiché, celui du club qui l’occupe s’il y en a un. */
export function ouvrirPlan(etat, nomLieu) {
  const noms = Object.keys(lieux).map((id) => ({ texte: nomLieu(id), x: lieux[id].x, z: lieux[id].z })), etroit = innerWidth <= 760;
  const connus = etat.artistes.filter((p) => p.a.rencontre), inconnus = etat.artistes.length - connus.length;
  const pastille = (couleur, texte, classe = '') => `<li><i class="${classe}" style="background:${couleur}"></i>${texte}</li>`;
  const p = panneau(`<h1>Plan de Mulhouse</h1><div class="plan" style="margin-top:14px"><canvas id="plan-grand" width="1464" height="1464" aria-label="Carte de la ville"></canvas><div>
    <ul class="legende">${pastille(COULEURS.encre, 'Toi')}${pastille(COULEURS.lieu, 'Lieu où entrer', 'carre')}${etat.suivis.length ? '<li><b style="color:var(--garance);width:15px;text-align:center">★</b>Artiste que tu suis</li>' : ''}${pastille(COULEURS.connu, 'Artiste au carnet')}${pastille(COULEURS.inconnu, 'Artiste à rencontrer')}${pastille(COULEURS.libre, 'Colonne d’affichage libre')}${pastille(COULEURS.collee, 'Affiche collée')}${pastille(COULEURS.tram, 'Arrêt de tram')}</ul>
    ${etroit ? `<h2>Les lieux</h2><ol style="padding-left:1.6em">${noms.map((n) => `<li>${esc(n.texte)}</li>`).join('')}</ol>` : ''}
    <h2>En ville aujourd’hui</h2>${connus.length ? `<p>${connus.map((c) => `<strong>${esc(c.a.nom)}</strong>, ${c.ou}`).join('<br>')}</p>` : ''}<p class="doux">${inconnus ? `${pluriel(inconnus, 'artiste')} que tu ne connais pas encore.` : 'Tu connais tous les artistes du jour.'}</p>
    </div></div><div class="actions"><button class="bouton second" data-v="ok">Fermer le plan</button></div>`, { echap: 'ok', entree: 'ok' });
  const toile = $('#plan-grand'), x = toile.getContext('2d'), limite = 122, echelle = toile.width / limite / 2, corps = Math.min(8, Math.max(14, toile.clientWidth * 0.025) / (toile.clientWidth / limite / 2));
  x.scale(echelle, echelle); x.translate(limite, limite); x.drawImage(fond, -DEMI, -DEMI, DEMI * 2, DEMI * 2);
  reperes(x, etat, etroit ? 1.7 : 1.35);
  if (etroit) numeroter(x, noms, 8.5); else etiqueter(x, noms, [...etat.artistes, ...etat.colonnes, ...ARRETS, etat.H], corps, limite);
  marcheur(x, etat.H, etroit ? 8 : 6);
  return p;
}
