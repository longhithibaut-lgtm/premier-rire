// Le chef d’orchestre : boucle 3D, déplacements, journée, soirées, sauvegarde. Le monde lui-même vit dans src/sim.
import * as THREE from 'three';
import * as S from './sim/moteur.js';
import { LIEUX, STYLES } from './sim/params.js';
import { annee, dateTexte, moisCivil } from './sim/chronique.js';
import { construireVille, lieux, COINS, COLONNES, ARRETS, RUES, degage, heurte, obstacles } from './affichage/ville.js';
import { personne, anime, auHasard } from './affichage/gens.js';
import { creerSoiree } from './affichage/salle.js';
import * as son from './affichage/son.js';
import { $, esc, euros, annoncer, annoncerTemps, confirmer, dire, dialogueOuvert, panneau, puces, valeur, fondu } from './interface/ui.js';
import { creerCamera, regard } from './interface/camera.js';
import { dessinerFond, dessinerMini, ouvrirPlan } from './interface/plan.js';
import { ouvrirCarnet } from './interface/carnet.js';
import { afficherAnnee, afficherBilan } from './interface/bilan.js';
import { completer, nouvellesDesSuivis, solderPromesses } from './interface/memoire.js';
import { honorer, nomLieu, recitDeLAnnee, reprenables } from './interface/acces.js';
import { au, de, le, pluriel, typographier } from './interface/francais.js';
import { PRENOMS } from './interface/textes.js';
import * as R from './interface/rencontres.js';
import * as P from './interface/portes.js';
const { art, pop, eco, commandes: C } = S;

const DEBUT = 600, SOIR = 1200, FIN = 1260; // minutes depuis minuit
const CLE = 'premier-rire', CLE_ILLISIBLE = 'premier-rire-illisible';
// m : le monde. jour : la journée en cours. memo : la mémoire du jeu (déjà-vu, suivis, promesses). etat : titre, marche, parle ou soiree.
const J = { m: null, jour: null, memo: completer(), etat: 'titre' };
const moi = () => J.m.orgs.joueur;
const tactile = matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('tactile', tactile);

// ---------- Rendu ----------
const rendu = new THREE.WebGLRenderer({ canvas: $('#vue'), antialias: true, powerPreference: 'high-performance' });
rendu.setPixelRatio(Math.min(devicePixelRatio, tactile ? 1.3 : 1.6)); rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, 1, 0.25, 900), camera = creerCamera(cam); scene.fog = new THREE.Fog('#bcd4e6', 90, 420);
const hemi = new THREE.HemisphereLight('#cfe2f5', '#8a7a68', 1.5), soleil = new THREE.DirectionalLight('#fff0d8', 2.6);
soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); Object.assign(soleil.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 260 }); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.06; scene.add(hemi, soleil, soleil.target);
const ciel = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 14), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { haut: { value: new THREE.Color() }, bas: { value: new THREE.Color() } },
  vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 haut; uniform vec3 bas; varying float h; void main(){ gl_FragColor = vec4(mix(bas, haut, smoothstep(-0.02, 0.5, h)), 1.);\n#include <colorspace_fragment>\n}',
})); ciel.frustumCulled = false; scene.add(ciel);
const lampions = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight('#ffc27a', 0, 15, 1.6); scene.add(l); return l; });
const repere = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: '#ffc63a' })); repere.scale.y = 1.5; repere.visible = false; scene.add(repere);
let ville, soiree = null;

const H = { x: 0, z: 0, cap: 0, v: 0, mesh: null }; // le joueur dans la ville
const touches = new Set(), stick = { x: 0, y: 0 };
const melanger = (a, b, k) => a + (b - a) * k, ecart = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Personnages de la ville ----------
let passants = [], artistesVille = []; const hotes = [];
const HOTES = {
  bretzel: { haut: '#f4f6fb', cheveux: '#8d8d8d', coupe: 'chauve', peau: '#eab79a' }, potiers: { haut: '#2f5a50', coupe: 'chignon', cheveux: '#a4502a' }, triangle: { haut: '#ffc63a', peau: '#6d412a', cheveux: '#111111' },
  hangar: { haut: '#e0603f', peau: '#d29b74', coupe: 'long', cheveux: '#1c120e' }, tisserands: { haut: '#5670c4', cheveux: '#b9b9c2' }, theatre: { haut: '#7a2f33', cheveux: '#d9d9e0' },
  tribunal: { haut: '#2b2b33', coupe: 'chignon', cheveux: '#8a5a2f' }, mairie: { haut: '#1d7a6e', coupe: 'long', cheveux: '#c9a25a' }, banque: { haut: '#3d4a5c', cheveux: '#4a2f1f' },
  radio: { haut: '#c4264b', coupe: 'long', cheveux: '#7a3f97', peau: '#eab79a' }, lycee: { haut: '#39507e', coupe: 'chignon', cheveux: '#d9d9e0' },
};
function creerHotes() {
  for (const [id, look] of Object.entries(HOTES)) {
    const l = lieux[id], g = personne(look);
    g.position.set(l.porte.x - l.fz * 1.5, 0.05, l.porte.z + l.fx * 1.5); g.rotation.y = l.rot; scene.add(g); hotes.push(g); l.hote = g;
    obstacles.push({ x: g.position.x, z: g.position.z, r: 0.35 });
  }
}
// Un passant est tiré parmi les vrais habitants : son quartier, son âge, son revenu et son humour existent dans le moteur.
function profil() {
  let t = Math.random() * pop.total(J.m); const h = J.m.population.find((x) => (t -= x.n) <= 0) ?? J.m.population[0];
  let g = Math.random(); const gout = STYLES.find((k) => (g -= h.gouts[k]) <= 0) ?? 'quotidien';
  return { q: h.q, a: h.a, r: h.r, gout };
}
const pointPlace = () => [(Math.random() - 0.5) * 62, (Math.random() - 0.5) * 46];
function trottoir(i) { // un aller-retour le long d’une rue
  const r = RUES[i % (RUES.length - 1)], cote = Math.random() < 0.5 ? 1 : -1, d = (r.l / 2 + r.t * 0.62) * cote, k = Math.floor(Math.random() * (r.pts.length - 1)), A = r.pts[k], B = r.pts[k + 1];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = -(B[1] - A[1]) / L * d, nz = (B[0] - A[0]) / L * d, m = Math.min(6, L * 0.2) / L;
  return [[A[0] + (B[0] - A[0]) * m + nx, A[1] + (B[1] - A[1]) * m + nz], [B[0] - (B[0] - A[0]) * m + nx, B[1] - (B[1] - A[1]) * m + nz]];
}
function peupler() {
  for (const p of passants) scene.remove(p.g); passants = [];
  const hiver = [11, 0, 1].includes(moisCivil(J.m.t)), n = (tactile ? 18 : 26) + Math.round(pop.cultureLocale(J.m) * 0.16), genres = R.distribuerPassants(J, n);
  for (let i = 0; i < n; i++) {
    const [prenom, femme] = PRENOMS[(i * 7 + J.m.t * 11) % PRENOMS.length], g = auHasard(Math.random, hiver, femme), pr = profil(); // l’allure suit le prénom
    const p = { g, ...pr, prenom, femme, cote: i % 2 ? 1 : -1, bute: 0, essais: 0, detour: 0, record: Infinity, genre: genres[i], engage: Math.random() < 0.6, v: (1.1 + Math.random() * 0.6) * (pr.a === 3 ? 0.7 : 1), vu: false, x: 0, z: 0 };
    if (i % 3 === 0) { p.place = true; do { [p.x, p.z] = pointPlace(); } while (heurte(p.x, p.z, 0.8)); p.but = [p.x, p.z]; } else {
      p.seg = trottoir(i); const t = Math.random(); p.x = melanger(p.seg[0][0], p.seg[1][0], t); p.z = melanger(p.seg[0][1], p.seg[1][1], t); p.sens = Math.random() < 0.5 ? 0 : 1; p.but = p.seg[p.sens];
    }
    g.position.set(p.x, 0.05, p.z); scene.add(g); passants.push(p);
  }
}
function placerArtistes() {
  for (const a of artistesVille) scene.remove(a.g);
  const m = J.m, rang = (a) => ((parseInt(a.id.slice(1), 10) * 37 + m.t * 13) % 29) + (a.rencontre ? 6 : 0) - (J.memo.favoris.includes(a.id) ? 40 : 0);
  const presents = m.artistes.filter((a) => art.joignable(a, moi())).sort((x, y) => rang(x) - rang(y)).slice(0, 12);
  artistesVille = presents.map((a, i) => { const [x, z, ou] = COINS[(i * 5 + m.t * 7) % COINS.length], g = personne(a.look); g.position.set(x, 0.08, z); g.rotation.y = Math.atan2(-x, -z); scene.add(g); return { a, g, x, z, ou }; });
}
/** Où se trouve un artiste aujourd’hui, s’il est en ville : « près de la fontaine ». */
J.ouEst = (id) => artistesVille.find((x) => x.a.id === id)?.ou ?? null;
J.artistesDuJour = () => artistesVille;

// ---------- Interactions ----------
let cible = null, cadre = null, but = null;
function chercher() {
  let trouve = null, meilleure = Infinity;
  const voir = (x, z, portee, texte, faire, priorite = 0, qui = null) => { const d = Math.hypot(H.x - x, H.z - z); if (d < portee && d - priorite < meilleure) { meilleure = d - priorite; trouve = { texte, faire, qui, x, z }; } };
  for (const id in lieux) {
    const l = lieux[id], { x, z } = l.porte;
    if (LIEUX[id]?.type === 'local') {
      const occupant = S.locataire(J.m, id), texte = occupant?.id === 'joueur' ? `Entrer ${au(nomLieu(J.m, id))}` : occupant ? `Regarder la vitrine : ${occupant.nom}` : `Visiter ${le(l.nom)}`;
      voir(x, z, 2.8, texte, () => P.local(J, id), 0.5);
    } else if (LIEUX[id]) voir(x, z, 2.8, `Parler à ${LIEUX[id].patron} (${l.nom})`, () => P.salle(J, id), 0.5, l.hote);
    else if (P.LIEUX_PUBLICS[id]) voir(x, z, 2.8, id === 'maison' ? 'Rentrer chez toi' : `Entrer ${au(l.nom)}`, () => P.LIEUX_PUBLICS[id](J), 0.5, l.hote);
  }
  for (const p of artistesVille) voir(p.x, p.z, 2.4, p.a.rencontre ? `Parler à ${p.a.nom}` : 'Aborder cette personne au carnet', () => R.artiste(J, p.a), 1, p.g);
  ville.colonnes.forEach((c) => { if (!J.jour.colonnes.includes(c.i)) voir(c.x, c.z, 2.5, `Coller une affiche (10 min, ${euros(prixAffiche())})`, () => coller(c), 0.6); });
  for (const a of ARRETS) voir(a.x, a.z, 2.6, `Prendre le tram (${a.nom})`, () => P.tram(J, a));
  for (const p of passants) if (!p.vu) voir(p.x, p.z, 2.1, `Aborder ${p.prenom}`, () => R.passant(J, p), 0, p.g);
  return trouve;
}
const prixAffiche = () => Math.round(8 * J.m.national.prix);
// Le quartier que touche une affiche selon l’endroit où on la colle.
const quartier = (x, z) => (Math.hypot(x, z) < 45 ? 'centre' : z > 40 ? (x < -20 ? 'rebberg' : 'fonderie') : x < -45 ? (z < -30 ? 'dornach' : 'coteaux') : z < -45 ? 'bourtzwiller' : 'fonderie');
const habillerColonnes = () => ville.afficher({ colonnes: J.jour.colonnes, couleur: J.m.joueur.couleur, asso: moi().nomClub ?? moi().nom }, dateTexte(J.m.t));
async function coller(c) {
  if (!moi().programmes.length) return void annoncer('Réserve d’abord une salle : une affiche sans date, c’est de la décoration.');
  const r = C.payer(J.m, 'Affiches', prixAffiche()); if (!r.ok) return void annoncer(r.motif);
  C.communiquer(J.m, 'affiche', quartier(c.x, c.z)); J.jour.colonnes.push(c.i); son.colle(); J.passer(10); habillerColonnes();
  annoncer(`Affiche collée (${J.jour.colonnes.length} sur ${COLONNES.length})`, 'plus');
}
async function interagir() {
  if (J.etat !== 'marche' || !cible) return;
  const c = cible; J.etat = 'parle'; touches.clear(); $('#invite').hidden = true;
  if (c.qui) { // on se tourne l’un vers l’autre
    const q = c.qui.position, autres = [...passants, ...artistesVille].filter((p) => p.g !== c.qui && Math.hypot(p.x - q.x, p.z - q.z) < 7);
    H.cap = Math.atan2(q.x - H.x, q.z - H.z); H.mesh.rotation.y = H.cap; c.qui.rotation.y = Math.atan2(H.x - q.x, H.z - q.z);
    cadre = camera.cadrer(H, q, autres);
  }
  await c.faire(); cadre = null; if (J.etat === 'parle') J.etat = 'marche'; maj(); sauver();
}

// ---------- Journée ----------
J.passer = (min) => { J.jour.minute += min; annoncerTemps(min); maj(); };
J.vitrines = () => ville.enseignes(Object.fromEntries(['mercerie', 'atelier', 'cinema'].map((l) => { const o = S.locataire(J.m, l); return [l, o ? o.baux.find((b) => b.lieu === l).nom ?? o.nom : null]; })));
J.voyager = async (a) => { await fondu(true); J.passer(10); H.x = a.x + Math.sin(a.rot) * 1.6; H.z = a.z + Math.cos(a.rot) * 1.6; H.cap = regard.lacet = Math.atan2(-H.x, -H.z); placerJoueur(); camera.poser(H); son.cloche(); await fondu(false); };

// Une suggestion, jamais une obligation. { t: titre, d: détail, lieu: où pointer }
function piste() {
  const m = J.m, o = moi(), p = o.programmes[0], fondee = o.statut === 'association', manque = 6 - m.joueur.membres, reprise = reprenables(m)[0];
  const indice = J.jour.piste && artistesVille.find((x) => x.a.id === J.jour.piste.id && !x.a.rencontre);
  if (indice) return { t: `La piste ${de(J.jour.piste.de)}`, d: `Quelqu’un de drôle, ${indice.ou}.`, lieu: 'piste' };
  if (!fondee && !o.historique.length && manque > 0) return { t: `Convaincs ${pluriel(manque, 'cofondateur')}`, d: 'À chaque passant sa vanne, à chaque artiste son argument. Ou passe-toi d’association.', lieu: 'artiste' };
  if (!fondee && manque <= 0) return { t: 'Dépose les statuts au tribunal', d: 'Vous êtes sept, le compte est bon.', lieu: 'tribunal' };
  if (!p && reprise) return { t: `Reprends tes soirées ${au(nomLieu(m, reprise.lieu))}`, d: 'Un geste suffit, depuis le carnet. Ou change tout.', lieu: reprise.lieu };
  if (!p) return { t: 'Réserve une salle', d: o.historique.length ? 'Un bar, une salle, ou plus grand : à toi de voir.' : 'Marcel, au Bretzel penché, a une palette libre.', lieu: 'bretzel' };
  if (p.format !== 'ouverte' && p.plateau.length < 3) return { t: `Trouve ${pluriel(3 - p.plateau.length, 'artiste')}`, d: 'En ville, ou par téléphone depuis le carnet.', lieu: 'artiste' };
  if (J.jour.minute >= SOIR - 60) return { t: 'Rejoins la salle', d: `Le public arrive ${au(nomLieu(m, p.lieu))}.`, lieu: p.lieu };
  if (J.jour.colonnes.length < 3) return { t: 'Fais connaître la soirée', d: 'Affiches, radio, passants : chaque quartier compte.', lieu: 'colonne' };
  if (fondee && o.historique.length && m.mairie.demande == null && m.t - m.mairie.derniereAide >= 12) return { t: 'Une subvention est possible', d: 'L’adjointe à la culture reçoit à l’hôtel de ville.', lieu: 'mairie' };
  return { t: `Soirée ${au(nomLieu(m, p.lieu))}`, d: 'Rejoins la salle quand tu veux, ou profite du temps qui reste.', lieu: p.lieu };
}
function viser(p) {
  if (!p.lieu) return null;
  const plusProche = (l) => l.sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z))[0] ?? null;
  if (p.lieu === 'artiste') { const plateau = moi().programmes[0]?.plateau ?? [], fondation = moi().statut !== 'association' && !moi().historique.length; return plusProche(artistesVille.filter((x) => (fondation ? !x.a.rencontre : !plateau.includes(x.a.id)))); }
  if (p.lieu === 'piste') return artistesVille.find((x) => x.a.id === J.jour.piste?.id) ?? null;
  if (p.lieu === 'colonne') return plusProche(ville.colonnes.filter((c) => !J.jour.colonnes.includes(c.i)));
  return lieux[p.lieu]?.porte ?? null;
}
function maj() {
  const o = moi(), h = Math.min(J.jour.minute, 1439), p = piste();
  $('#mois').textContent = dateTexte(J.m.t); $('#heure').textContent = `${Math.floor(h / 60)} h ${String(Math.floor(h % 60)).padStart(2, '0')}`; $('#jour').style.width = `${Math.min(100, (J.jour.minute - DEBUT) / (FIN - DEBUT) * 100)}%`;
  $('#argent').textContent = euros(o.tresorerie); $('#argent').classList.toggle('rouge', o.tresorerie < 0);
  $('#m-rep').style.width = `${o.reputation}%`; $('#m-noto').style.width = `${o.notoriete * 100}%`; $('#m-cult').style.width = `${pop.cultureLocale(J.m)}%`;
  $('#piste-t').textContent = p.t; $('#piste-d').textContent = p.d; but = viser(p);
}

// ---------- Sauvegarde ----------
let derniereSauvegarde = 0;
function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify({ jour: { ...J.jour, x: H.x, z: H.z }, memo: J.memo, monde: S.serialiser(J.m) })); derniereSauvegarde = performance.now(); } catch { if (!J.alerte) { J.alerte = true; annoncer('Sauvegarde impossible dans ce navigateur'); } }
}
/** Lit la sauvegarde. { etat: 'aucune' }, { etat: 'bonne', m, jour, memo } ou { etat: 'illisible', motif }. */
function charger() {
  let texte = null; try { texte = localStorage.getItem(CLE); } catch { return { etat: 'aucune' }; }
  if (!texte) return { etat: 'aucune' };
  try {
    const b = JSON.parse(texte), m = S.restaurer(b.monde), jour = { minute: DEBUT, colonnes: [], cafe: false, ...b.jour };
    if (!m?.orgs?.joueur || !Array.isArray(m.population) || !Array.isArray(m.artistes) || !Number.isFinite(m.t) || !Number.isFinite(jour.minute)) throw new Error('Il manque une partie du monde.');
    dateTexte(m.t); pop.cultureLocale(m); // les deux chiffres affichés à l’accueil doivent se lire
    return { etat: 'bonne', m, jour, memo: completer(b.memo) };
  } catch (e) {
    try { localStorage.setItem(CLE_ILLISIBLE, texte); } catch { /* tant pis pour la copie */ }
    return { etat: 'illisible', motif: /trop ancienne/.test(e.message) ? 'Elle vient d’une version trop ancienne du jeu.' : /plus récente/.test(e.message) ? 'Elle vient d’une version plus récente du jeu.' : 'Le fichier est abîmé ou incomplet.' };
  }
}

function nouveauJour(reprise = null) {
  const depart = lieux.maison.porte; cadre = cible = null; // la conversation d’hier est finie
  J.jour = reprise ?? { minute: DEBUT, colonnes: [], cafe: false };
  H.x = reprise?.x ?? depart.x; H.z = reprise?.z ?? depart.z; H.cap = regard.lacet = lieux.maison.rot - Math.PI / 2; regard.main = 0;
  ville.saison(moisCivil(J.m.t)); ville.culture(pop.cultureLocale(J.m)); habillerColonnes(); J.vitrines(); peupler(); placerArtistes(); degage(H, 0.45); placerJoueur(); camera.poser(H); maj(); sauver();
}
async function evenement() {
  const e = S.evenementCourant(J.m); if (!e) return;
  const i = await dire(e.titre, e.texte, e.choix.map((c) => ({ t: c.t, off: c.cout > 0 && c.cout > moi().tresorerie ? 'Pas assez d’argent' : null })), { indice: R.humeurs(J, e.artistes) }), r = C.trancher(J.m, i);
  await dire(e.titre, r.ok ? r.texte : r.motif, ['Continuer']); if (r.ok) placerArtistes(); maj(); sauver();
}

// ---------- Soirée ----------
const anonyme = () => ({ nom: 'Quelqu’un du premier rang', age: 34, metier: 'n’a jamais fait de scène', style: STYLES[Math.floor(Math.random() * 4)], look: {}, femme: false, qualite: 32 + Math.round(Math.random() * 16) });
const REACTIONS = [[0.12, 'Silence. Quelqu’un tousse.'], [0.35, 'Quelques sourires'], [0.6, 'La salle rit'], [0.85, 'Gros rire'], [2, 'La salle est pliée en deux']];
function passagesDe(r) {
  const l = r.passages.map((p) => { const a = art.trouver(J.m, p.id); return a ? { nom: a.nom, femme: a.femme, age: art.age(J.m, a), metier: a.metier, style: a.style, look: a.look, qualite: p.qualite } : p; });
  return l.length ? l : [anonyme(), anonyme()];
}
J.lancer = async (lieu, retard = false) => {
  J.etat = 'soiree'; await fondu(true); $('#hud').hidden = $('#manette').hidden = true;
  const m = J.m, r = S.jouerSoirees(m).find((x) => x.org === 'joueur' && x.prog.lieu === lieu); let bonus = retard ? -6 : 0;
  if (r && r.total > 0) {
    soiree = creerSoiree({ lieu, chezSoi: eco.estBail(moi(), lieu), nomLieu: nomLieu(m, lieu), places: r.places, public: Math.max(1, r.parDate), passages: passagesDe(r), dejaVu: J.memo.salle }, moi().nomClub ?? moi().nom);
    taille(); $('#scene').hidden = false; $('#passer').hidden = false; await fondu(false);
    bonus += await soiree.jouer({
      passage: (a, b) => { $('#scene header strong').textContent = a; $('#scene header span').textContent = b; },
      replique: (t) => { $('#replique').textContent = typographier(t); $('#reaction').textContent = ''; },
      reaction: (f) => { $('#reaction').textContent = REACTIONS.find(([max]) => f < max)[1]; },
      note: (q) => { $('#reaction').textContent = `Passage noté ${q} sur 100`; },
      decision: dire,
    });
    await fondu(true); $('#scene').hidden = true; $('#replique').textContent = ''; soiree.liberer(); soiree = null;
  } else if (r) {
    await fondu(false);
    await dire('Personne', m.national.fermeture ? 'Les salles sont fermées par décision nationale. Les chaises restent sur les tables.' : 'Vingt heures. Vingt heures trente. Personne n’a poussé la porte. Il faudra se faire connaître.', ['Ranger les chaises']);
    await fondu(true);
  }
  await finDuMois({ [lieu]: bonus });
};

// Clôt un mois : le moteur fait les comptes, le jeu solde les promesses et suit les favoris.
function cloreUnMois(bonus) {
  const t = J.m.t, trouver = (id) => art.trouver(J.m, id), affiches = moi().programmes.map((p) => ({ lieu: p.lieu, plateau: [...p.plateau] })), b = S.cloreMois(J.m, bonus);
  const promesses = solderPromesses(J.memo, affiches, t, trouver); for (const p of promesses) honorer(J.m, p.artiste, p.tenue);
  J.memo.dernier = { t, soirees: b.soirees };
  return { b, promesses, suivis: nouvellesDesSuivis(J.memo, t, trouver), annee: moisCivil(t) === 11 ? { an: annee(t), lignes: recitDeLAnnee(J.m, annee(t)) } : null };
}
async function lendemain(clotures) {
  await fondu(false); await afficherBilan(J, clotures); for (const c of clotures) if (c.annee) await afficherAnnee(J, c.annee); await fondu(true);
  nouveauJour(); $('#hud').hidden = false; $('#manette').hidden = !tactile; await fondu(false);
  J.etat = 'parle'; await evenement(); J.etat = 'marche';
}
const finDuMois = async (bonus) => lendemain([cloreUnMois(bonus)]);
J.laisserFiler = async (n) => {
  J.etat = 'soiree'; await fondu(true); $('#hud').hidden = $('#manette').hidden = true;
  const clotures = [];
  for (let i = 0; i < n; i++) { clotures.push(cloreUnMois({})); if (clotures.at(-1).b.faillite) break; }
  await lendemain(clotures);
};
let finEnCours = false;
async function soirTombe() {
  if (finEnCours) return; finEnCours = true; J.etat = 'parle';
  const p = moi().programmes.find((x) => x.format === 'ouverte' || x.plateau.length);
  if (p) { await dire('Il est 21 h', `La salle t’attend depuis une heure. Tu cours ${au(nomLieu(J.m, p.lieu))}.`, ['Arriver hors d’haleine']); await J.lancer(p.lieu, true); } else {
    await dire('La nuit tombe', 'Pas de soirée ce mois-ci. Tu rentres à pied en écrivant des vannes dans ta tête.', ['Rentrer chez toi']); await fondu(true); $('#hud').hidden = true; await finDuMois({});
  }
  finEnCours = false;
}

// ---------- Carnet, plan, son ----------
const etatPlan = () => ({ H, artistes: artistesVille, colonnes: ville.colonnes, collees: J.jour.colonnes, but, suivis: J.memo.favoris });
async function plan() { J.etat = 'parle'; touches.clear(); await ouvrirPlan(etatPlan(), (id) => S.locataire(J.m, id)?.baux.find((b) => b.lieu === id)?.nom ?? S.locataire(J.m, id)?.nom ?? lieux[id].nom); J.etat = 'marche'; }
async function carnet() {
  J.etat = 'parle'; touches.clear();
  // Une action du carnet peut ouvrir une conversation (un appel, par exemple) : on y répond, puis le carnet se rouvre à la même page.
  for (let page = {}; page;) page = await ouvrirCarnet(J, page);
  J.etat = 'marche'; maj(); sauver();
}
function basculerSon() { const b = $('[data-o=son]'), v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); b.textContent = v ? 'Son coupé' : 'Son'; son.muet(v); }

// ---------- Commandes ----------
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
  if (J.etat === 'soiree' && e.code === 'Space' && !dialogueOuvert()) { soiree?.accelerer(); e.preventDefault(); return; }
  if (J.etat !== 'marche') return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyE' || e.code === 'Enter') { if (document.activeElement?.closest?.('#outils') && e.code === 'Enter') return; e.preventDefault(); interagir(); } else if (e.code === 'KeyC') carnet(); else if (e.code === 'KeyM' || e.key === 'm') plan(); else touches.add(e.code);
});
addEventListener('keyup', (e) => touches.delete(e.code)); addEventListener('blur', () => touches.clear());
let prise = null; const vue = $('#vue');
vue.addEventListener('pointerdown', (e) => { prise = { x: e.clientX, y: e.clientY, id: e.pointerId }; vue.setPointerCapture(e.pointerId); });
vue.addEventListener('pointermove', (e) => {
  if (!prise || e.pointerId !== prise.id) return;
  regard.lacet -= (e.clientX - prise.x) * 0.0052; regard.tangage = Math.max(-0.05, Math.min(1.1, regard.tangage + (e.clientY - prise.y) * 0.004)); prise.x = e.clientX; prise.y = e.clientY; regard.main = 1.6;
});
for (const fin of ['pointerup', 'pointercancel']) vue.addEventListener(fin, () => { prise = null; });
vue.addEventListener('wheel', (e) => { regard.zoom = Math.max(3.5, Math.min(15, regard.zoom + e.deltaY * 0.006)); e.preventDefault(); }, { passive: false });
$('#invite').onclick = interagir; $('#passer').onclick = () => soiree?.accelerer();
$('#outils').onclick = (e) => { const b = e.target.closest('button'), o = b?.dataset.o; b?.blur(); if (o === 'son') basculerSon(); else if (J.etat === 'marche' && o) ({ carnet, plan })[o](); };
{ // manette tactile
  const zone = $('#stick'), pouce = $('i', zone);
  const bouger = (e) => { const r = zone.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } stick.x = x; stick.y = y; pouce.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
  zone.onpointerdown = (e) => { zone.setPointerCapture(e.pointerId); bouger(e); zone.onpointermove = bouger; };
  zone.onpointerup = zone.onpointercancel = () => { zone.onpointermove = null; stick.x = stick.y = 0; pouce.style.transform = ''; };
}
function taille() { const l = innerWidth, h = innerHeight; rendu.setSize(l, h, false); for (const c of [cam, soiree?.cam]) if (c) { c.aspect = l / h; c.fov = (c === cam ? 52 : 46) * (l < h ? 1.25 : 1); c.updateProjectionMatrix(); } }
addEventListener('resize', taille);

// ---------- Boucle ----------
const C1 = new THREE.Color(), C2 = new THREE.Color(); let t0 = performance.now(), temps = 0, tic = 0, lent = 0;
function lumiere() {
  const mois = J.m ? moisCivil(J.m.t) : 9, h = J.jour ? J.jour.minute / 60 : 17.6, hiver = [11, 0, 1].includes(mois);
  const coucher = 19.1 + 2.1 * Math.cos((mois - 5.5) / 12 * 6.283), n = lisse(coucher - 0.7, coucher + 0.7, h), or = Math.max(0, 1 - Math.abs(h - coucher + 0.5) / 1.6);
  ciel.material.uniforms.haut.value.set('#4f94d4').lerp(C1.set(hiver ? '#8fa9c4' : '#4f94d4'), 0.7).lerp(C1.set('#5a4f8f'), or * 0.6).lerp(C1.set('#10163f'), n);
  ciel.material.uniforms.bas.value.set('#cfe3f0').lerp(C1.set('#ffb27a'), or * 0.85).lerp(C1.set('#2c2f63'), n);
  scene.fog.color.copy(ciel.material.uniforms.bas.value); scene.fog.near = hiver ? 50 : 90; scene.fog.far = hiver ? 300 : 420;
  const a = (h - 6) / (coucher - 6) * Math.PI, el = Math.max(0.16, Math.sin(a)) * 0.9;
  soleil.position.set(H.x + Math.cos(a) * 90, Math.max(26, el * 110), H.z + 46); soleil.target.position.set(H.x, 0, H.z); soleil.intensity = melanger(hiver ? 2.3 : 3.1, 0.5, n); soleil.color.set('#fff2dc').lerp(C2.set('#ff9d5c'), or * 0.7).lerp(C2.set('#8fa4ff'), n);
  hemi.intensity = melanger(2.7, 1.25, n); hemi.color.set('#d5e6f7').lerp(C2.set('#6a74c4'), n); ville.nuit(n);
  const proches = ville.lampes.map((l) => [l, (l[0] - H.x) ** 2 + (l[1] - H.z) ** 2]).sort((x, y) => x[1] - y[1]);
  lampions.forEach((l, i) => { l.position.set(proches[i][0][0], 3.7, proches[i][0][1]); l.intensity = n * 26; });
}
// Écarte p de q quand ils se touchent, avec un pas de côté pour que deux personnes face à face se contournent.
function ecarter(p, q, distance, dt = 0) {
  const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d >= distance) return;
  const ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0; p.x += ux * (distance - d) - uz * dt * 0.9; p.z += uz * (distance - d) + ux * dt * 0.9;
}
function placerJoueur() { H.mesh.position.set(H.x, 0.06, H.z); H.mesh.rotation.y = H.cap; }
function marcher(dt) {
  const tenu = (...c) => c.some((k) => touches.has(k)); let ax = stick.x, az = stick.y;
  if (tenu('KeyW', 'ArrowUp')) az -= 1; if (tenu('KeyS', 'ArrowDown')) az += 1; if (tenu('KeyA', 'ArrowLeft')) ax -= 1; if (tenu('KeyD', 'ArrowRight')) ax += 1;
  const n = Math.hypot(ax, az), court = tenu('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.y) > 0.92, vmax = n > 0.1 ? (court ? 9.2 : 5) * Math.min(1, n) : 0; H.v += (vmax - H.v) * Math.min(1, dt * 9);
  if (n > 0.1) { H.cap += ecart(H.cap, regard.lacet + Math.atan2(-ax, -az)) * Math.min(1, dt * 11); if (regard.main <= 0) regard.lacet += ecart(regard.lacet, H.cap) * Math.min(1, dt * 0.85) * (Math.abs(ax) / n); }
  H.x += Math.sin(H.cap) * H.v * dt; H.z += Math.cos(H.cap) * H.v * dt;
  for (const p of artistesVille) ecarter(H, p, 0.8); for (const p of passants) ecarter(H, p, 0.7);
  ville.pousseTram(H, 0.4); degage(H, 0.4); degage(H, 0.4);
  placerJoueur(); anime(H.mesh, dt, H.v);
}
function nouveauBut(p) {
  if (p.place) { let e = 0; do { p.but = pointPlace(); } while (heurte(...p.but, 0.8) && ++e < 9); } else { p.sens = 1 - p.sens; p.but = p.seg[p.sens]; }
  p.record = Infinity; p.bute = p.essais = p.detour = 0;
}
/** La direction d’un passant. S’il n’avance plus, il contourne l’obstacle par un côté, puis par l’autre ; en vain, il renonce et repart. */
function cap(p, dx, dz, d, dt) {
  if (p.detour > 0) p.detour -= dt; else if (d < p.record - 0.2) { p.record = d; p.bute = 0; } else p.bute += dt;
  if (p.bute > 0.7) { p.bute = 0; p.detour = 0.9 + p.essais * 0.3; p.cote = -p.cote; if (++p.essais > (p.place ? 2 : 5)) nouveauBut(p); }
  return Math.atan2(dx, dz) + (p.detour > 0 ? p.cote * 1.3 : 0);
}
function vivre(dt) {
  passants.forEach((p, i) => {
    const loin = Math.hypot(p.x - H.x, p.z - H.z), arret = cible?.qui === p.g && (J.etat === 'parle' || (loin < 2.1 && H.v < 0.6)); p.g.visible = loin < 110;
    if (!arret) {
      const dx = p.but[0] - p.x, dz = p.but[1] - p.z, d = Math.hypot(dx, dz); if (d < 0.6) { nouveauBut(p); return; }
      const a = cap(p, dx, dz, d, dt); p.x += Math.sin(a) * p.v * dt; p.z += Math.cos(a) * p.v * dt;
      if (loin < 70) { for (const x of artistesVille) ecarter(p, x, 0.85, dt); for (let k = 0; k < i; k++) ecarter(p, passants[k], 0.75, dt); ecarter(p, H, 0.7, dt); }
      if (cadre) { ecarter(p, cadre.position, 1.5, dt); ecarter(p, cadre.passage, 1.3, dt); } // personne ne passe devant l’objectif pendant une conversation
      degage(p, 0.3); p.g.position.set(p.x, 0.06, p.z); p.g.rotation.y += ecart(p.g.rotation.y, a) * Math.min(1, dt * 6);
    }
    if (loin < 60) anime(p.g, dt, arret ? 0 : p.v);
    if (p.rit > 0) { p.rit -= dt; p.g.userData.corps.rotation.x = Math.sin(temps * 18) * 0.12; } // après anime(), qui remet le buste droit
  });
  for (const a of artistesVille) if (Math.hypot(a.x - H.x, a.z - H.z) < 50) anime(a.g, dt, 0, 0.35);
  for (const g of hotes) if (Math.hypot(g.position.x - H.x, g.position.z - H.z) < 40) anime(g, dt, 0, dialogueOuvert() && cible?.qui === g ? 0.5 : 0);
}
function cadrerVue(dt) {
  if (J.etat === 'titre') camera.survoler(temps, innerWidth > 900); else if (cadre) camera.converser(dt, cadre); else camera.suivre(dt, H);
}
function image(t) {
  requestAnimationFrame(image); const dt = Math.min(0.05, (t - t0) / 1000); lent = lent * 0.98 + (t - t0) * 0.02; t0 = t; temps += dt;
  // Machine lente : on baisse d’abord la finesse, puis les ombres.
  if (temps > 8 && lent > 34 && rendu.getPixelRatio() > 1) { rendu.setPixelRatio(1); taille(); lent = 16; } else if (temps > 16 && lent > 45 && rendu.shadowMap.enabled) { soleil.castShadow = false; rendu.shadowMap.enabled = false; }
  if (soiree) { soiree.maj(dt); rendu.render(soiree.scene, soiree.cam); return; }
  if (J.etat === 'marche') {
    marcher(dt); J.jour.minute += dt * 1.35; cible = chercher(); const inv = $('#invite'); inv.hidden = !cible; if (cible && $('span', inv).textContent !== cible.texte) $('span', inv).textContent = cible.texte;
    if (J.jour.minute >= FIN) soirTombe(); if (performance.now() - derniereSauvegarde > 20000) sauver();
  } else if (H.mesh) anime(H.mesh, dt, 0, dialogueOuvert() ? 0.35 : 0);
  if (J.m && J.etat !== 'titre') {
    vivre(dt); if ((tic += dt) > 0.12) { tic = 0; if (J.etat === 'marche') maj(); dessinerMini(etatPlan()); }
    repere.visible = !!but && J.etat === 'marche' && Math.hypot(but.x - H.x, but.z - H.z) > 4; if (but) { repere.position.set(but.x, 3.4 + Math.sin(temps * 3) * 0.2, but.z); repere.rotation.y = temps * 1.5; }
  }
  ville.bougeTram(dt, H); ville.bougeNeige(dt, H, temps); lumiere(); cadrerVue(dt); ciel.position.copy(cam.position); rendu.render(scene, cam);
}

// ---------- Titre ----------
const COULEURS = [['#c4264b', 'garance'], ['#20275c', 'indigo'], ['#1d7a6e', 'vert canard'], ['#e0603f', 'brique'], ['#7a3f97', 'violet']];
const DEPARTS = [[800, '800 €, un livret et du culot'], [12000, '12 000 €, une prime de licenciement'], [60000, '60 000 €, l’héritage de tante Huguette']];
const formulaireDepart = () => `<div class="deux"><div class="champ"><label for="f-nom">Ton prénom</label><input type="text" id="f-nom" name="nom" maxlength="16" value="Sam"></div><div class="champ"><label for="f-asso">Le nom de ta troupe</label><input type="text" id="f-asso" name="asso" maxlength="28" value="Les Rires de Mulhouse"></div></div>
  <div class="champ"><span>Ton point de départ</span>${puces('depart', DEPARTS, 800)}</div>
  <div class="deux"><div class="champ"><span>Ta couleur</span><div class="puces">${COULEURS.map(([c, nom], i) => `<label><input type="radio" name="couleur" value="${c}" ${i ? '' : 'checked'} aria-label="${nom}"><span class="teinte" style="background:${c}"></span></label>`).join('')}</div></div><div class="champ"><label for="f-graine">Graine du monde (facultatif)</label><input type="text" id="f-graine" name="graine" maxlength="12" placeholder="Au hasard" inputmode="numeric"></div></div>`;
const COMMANDES = `<details><summary>Comment jouer</summary><div class="aide" style="margin-top:8px">${tactile ? '<span>Pouce gauche</span><span>marcher</span><span>Glisser</span><span>tourner la vue</span>' : '<kbd>Z Q S D</kbd><span>marcher (ou les flèches), avec Maj pour courir</span><kbd>Souris</kbd><span>glisser pour tourner la vue, molette pour zoomer</span><kbd>E</kbd><span>parler, entrer, coller une affiche</span><kbd>1 à 9</kbd><span>choisir une réponse</span>'}</div><p class="doux" style="margin:8px 0 14px">La ville, les bars et les médias sont librement inspirés de Mulhouse ; les personnages sont inventés.</p></details>`;

/** Renvoie 'suite' ou les choix d’une nouvelle partie. */
async function accueil(sauvegarde) {
  const bonne = sauvegarde.etat === 'bonne'; let ecran = bonne ? 'reprise' : 'neuf', form = null;
  for (;;) {
    const v = await panneau(`<h1 id="titre-jeu">Premier<br>Rire</h1>
      ${sauvegarde.etat === 'illisible' ? `<p class="alerte" role="alert">Ta partie précédente ne peut pas être reprise. ${sauvegarde.motif} Une copie est gardée dans ce navigateur ; il faut commencer une nouvelle partie.</p>` : ''}
      <p>${ecran === 'reprise' ? `${esc(sauvegarde.m.joueur.nom)} et ${esc(sauvegarde.m.orgs.joueur.nomClub ?? sauvegarde.m.orgs.joueur.nom)} t’attendent en ${dateTexte(sauvegarde.m.t)}, avec ${euros(sauvegarde.m.orgs.joueur.tresorerie)} en caisse.` : 'Mulhouse, 2015. Presque personne ici n’a vu de stand-up. Fais-en la capitale française de l’humour. Une journée jouée vaut un mois.'}</p>
      ${ecran === 'neuf' ? formulaireDepart() : ''}${COMMANDES}
      <div class="actions">${ecran === 'reprise' ? '<button class="bouton" data-v="suite">Continuer</button><button class="bouton second" data-v="autre">Nouvelle partie</button>' : `<button class="bouton" data-v="neuf">Commencer en septembre 2015</button>${bonne ? '<button class="bouton second" data-v="retour">Revenir à ma partie</button>' : ''}`}</div>`,
    { classe: 'accueil', surChange: (p) => { form = Object.fromEntries(['nom', 'asso', 'couleur', 'depart', 'graine'].map((k) => [k, valeur(p, k)])); } });
    if (v === 'suite') return 'suite';
    if (v === 'autre') ecran = 'neuf'; else if (v === 'retour') ecran = 'reprise';
    else if (!bonne || await confirmer('Nouvelle partie', `La partie ${de(dateTexte(sauvegarde.m.t))} sera effacée. Il n’y en a qu’une à la fois.`, 'Effacer et recommencer', 'Garder ma partie')) return form;
  }
}
async function titre() {
  const sauvegarde = charger(), choix = await accueil(sauvegarde); let reprise = null;
  son.demarrer(); await fondu(true);
  if (choix === 'suite') { J.m = sauvegarde.m; J.memo = sauvegarde.memo; reprise = sauvegarde.jour; } else {
    const graine = parseInt(choix.graine, 10);
    J.m = S.nouveauMonde({ graine: Number.isFinite(graine) ? graine >>> 0 : Math.floor(Math.random() * 1e9), nom: choix.nom.trim() || 'Sam', asso: choix.asso.trim() || 'Les Rires de Mulhouse', couleur: choix.couleur, tresorerie: +choix.depart });
    J.memo = completer(); S.ouvrirMois(J.m);
  }
  H.mesh = personne({ haut: J.m.joueur.couleur, bas: '#2b3350', echarpe: '#ffc63a', cheveux: '#3a2418' }); scene.add(H.mesh);
  nouveauJour(reprise); $('#hud').hidden = false; $('#manette').hidden = !tactile; J.etat = 'parle'; await fondu(false);
  if (!reprise) await dire(J.m.joueur.nom, 'Bon. Personne ne m’attend, personne ne me connaît, et le bar le plus proche pense que « open mic », c’est une marque de bière.\n\nParfait. On commence où ?', ['Descendre dans la rue']); else await evenement();
  J.etat = 'marche';
}

function exposer() { // #test : les objets du jeu dans la console. regler(lacet, tangage, zoom, libre) fige la vue, sauf si libre.
  Object.assign(window, { J, H, S, R, P, ville, lieux, rendu, scene, cam, heurte, touches, interagir, regard, artistesVille: () => artistesVille, passants: () => passants, soiree: () => soiree, regler: (l, t, z, libre = false) => { regard.lacet = l; regard.tangage = t; regard.zoom = z ?? regard.zoom; regard.figee = !libre; regard.main = 0; } });
}
async function demarrer() {
  await Promise.all(['800 40px', '600 20px'].map((f) => document.fonts.load(`${f} "Bricolage Grotesque Variable"`))).catch(() => {});
  ville = construireVille(scene); creerHotes();
  for (const c of COINS) { const p = { x: c[0], z: c[1] }; for (let i = 0; i < 4; i++) degage(p, 0.6); c[0] = p.x; c[1] = p.z; }
  dessinerFond(); taille(); ville.saison(9); if (location.hash === '#test') exposer(); requestAnimationFrame(image); titre();
}
demarrer();
