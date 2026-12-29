// Le chef d’orchestre : boucle 3D, déplacements, journée, soirées, sauvegarde. Le monde lui-même vit dans src/sim.
import * as THREE from 'three';
import * as S from './sim/moteur.js';
import { LIEUX, STYLES } from './sim/params.js';
import { annee, dateTexte, moisCivil } from './sim/chronique.js';
import { construireVilleParEtapes, lieux, COINS, COLONNES, ARRETS, degage, heurte, obstacles } from './affichage/ville.js';
import { personne, anime, auHasard, creerFoule, ecarter, preparerOs, presenter } from './affichage/gens.js';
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
const vue = $('#vue'), rendu = new THREE.WebGLRenderer({ canvas: vue, antialias: true, powerPreference: 'high-performance' });
rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.shadowMap.autoUpdate = false; rendu.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, 1, 0.25, 900), camera = creerCamera(cam); scene.fog = new THREE.Fog('#bcd4e6', 90, 420);
const hemi = new THREE.HemisphereLight('#cfe2f5', '#8a7a68', 1.5), soleil = new THREE.DirectionalLight('#fff0d8', 2.6);
soleil.castShadow = true; soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.06; Object.assign(soleil.shadow.camera, { near: 10, far: 260 }); scene.add(hemi, soleil, soleil.target);
// Le ciel : dégradé, halo de l’astre, nuages en deux couches qui dérivent, étoiles. Dessiné en dernier, là où rien ne le cache.
const ciel = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 14), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { haut: { value: new THREE.Color() }, bas: { value: new THREE.Color() }, astre: { value: new THREE.Vector3(0, 1, 0) }, halo: { value: new THREE.Color() }, nuage: { value: new THREE.Color() }, nuit: { value: 0 }, couvert: { value: 0.4 }, temps: { value: 0 }, fin: { value: 1 } },
  vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform vec3 haut, bas, astre, halo, nuage; uniform float nuit, couvert, temps, fin; varying vec3 v;
    float bruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
    void main() {
      vec3 d = normalize(v); float h = d.y, s = max(dot(d, astre), 0.);
      vec3 c = mix(bas, haut, smoothstep(-.02, .5, h)); c += halo * (.55 * pow(s, 9.) * (1. - smoothstep(.0, .75, h)) + .5 * pow(s, 90.));
      if (nuit > .3 && h > .02) { vec2 q = d.xz / (h + .25) * 46., g = floor(q); float e = fract(sin(dot(g, vec2(12.99, 78.23))) * 43758.55); float r = length(fract(q) - .5); c += (nuit - .3) * smoothstep(.17, .0, r) * step(.975, e) * smoothstep(.02, .3, h) * (.6 + .4 * sin(temps * 2. + e * 900.)); }
      c = mix(c, mix(vec3(1., .93, .78), vec3(.93, .95, 1.), nuit), smoothstep(.99935, .9996, s) * (1. - couvert * .5));
      if (h > .015) { vec2 q = d.xz / (h + .16) * 1.5 + temps * vec2(.006, .002); float n = bruit(q) * .55 + bruit(q * 2.3 + 7.) * .28; if (fin > .5) n += bruit(q * 5.1 + 3.) * .17; else n += .085;
        float m = smoothstep(.72 - couvert * .5, 1.02 - couvert * .42, n) * smoothstep(.015, .16, h); c = mix(c, nuage + halo * .5 * pow(s, 5.), m * .82); }
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
})); ciel.frustumCulled = false; ciel.renderOrder = 10; scene.add(ciel);
const lampions = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight('#ffc27a', 0, 15, 1.6); l.userData.force = 0; scene.add(l); return l; });
const repere = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: '#ffc63a' })); repere.scale.y = 1.5; repere.visible = false; scene.add(repere);
let ville, foule, soiree = null;

// ---------- Qualité d’image ----------
// pixels : finesse maximale. ombre : taille de la carte, portee : mètres couverts, cadence : une mise à jour toutes les n images.
// details, gens, ombreGens : distances au-delà desquelles on simplifie. brume : part de l’horizon gardée.
const NIVEAUX = {
  legere: { pixels: 0.85, ombre: 1024, portee: 26, cadence: 3, details: 26, gens: 9, ombreGens: 14, horizon: 65, brume: 0.62, nuages: 0 },
  equilibree: { pixels: 1.15, ombre: 1536, portee: 36, cadence: 2, details: 36, gens: 12, ombreGens: 24, horizon: 90, brume: 0.85, nuages: 1 },
  belle: { pixels: 1.6, ombre: 2048, portee: 46, cadence: 2, details: 52, gens: 17, ombreGens: 34, horizon: 110, brume: 1, nuages: 1 },
}, RANGS = Object.keys(NIVEAUX), CLE_QUALITE = 'premier-rire-qualite';
const Q = { choix: 'auto', niveau: tactile ? 'equilibree' : 'belle', plafond: 2, monter: false, somme: 0, n: 0, longues: 0, lentes: 0, fluides: 0, repos: 1.5 };
let N = NIVEAUX[Q.niveau];
function appliquerQualite(niveau) {
  Q.niveau = niveau; N = NIVEAUX[niveau]; Q.somme = Q.n = Q.longues = Q.lentes = Q.fluides = 0; Q.repos = 1.5; Q.monter = false;
  rendu.setPixelRatio(Math.min(devicePixelRatio, tactile ? Math.min(1.3, N.pixels) : N.pixels)); taille();
  soleil.shadow.mapSize.set(N.ombre, N.ombre); Object.assign(soleil.shadow.camera, { left: -N.portee, right: N.portee, top: N.portee, bottom: -N.portee }); soleil.shadow.camera.updateProjectionMatrix(); rendu.shadowMap.needsUpdate = true; ciel.material.uniforms.fin.value = N.nuages; eclaire = null;
  try { localStorage.setItem(CLE_QUALITE, JSON.stringify({ choix: Q.choix, niveau })); } catch { /* le réglage ne survivra pas à la page */ }
}
/** Le réglage du joueur : 'auto', 'legere', 'equilibree' ou 'belle' (accents acceptés). Sans argument, renvoie l’état. */
J.qualite = (choix) => {
  const c = choix?.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); if (c === 'auto') { Q.choix = 'auto'; Q.plafond = 2; appliquerQualite(Q.niveau); } else if (NIVEAUX[c]) { Q.choix = c; appliquerQualite(c); }
  return { choix: Q.choix, niveau: Q.niveau, niveaux: ['auto', ...RANGS] };
};
/**
 * Choisit le niveau d’après la fluidité réelle. On descend vite (deux tranches lentes de suite), on remonte rarement : après une vingtaine de secondes
 * parfaitement fluides, et seulement pendant un fondu au noir. Un niveau qui s’est révélé trop lourd n’est plus retenté de la partie : pas d’aller-retour.
 */
function juger(ms, dt) {
  if (Q.choix !== 'auto' || document.hidden) return; if ((Q.repos -= dt) > 0) return; if (ms > 250) return; // onglet caché, chargement
  Q.somme += ms; Q.n++; if (ms > 26) Q.longues++; if (Q.somme < (J.etat === 'titre' ? 1300 : 2400)) return;
  const moyenne = Q.somme / Q.n, longues = Q.longues / Q.n, rang = RANGS.indexOf(Q.niveau); Q.somme = Q.n = Q.longues = 0;
  if (moyenne > 22.5) { Q.fluides = 0; if (++Q.lentes >= (moyenne > 40 || J.etat === 'titre' ? 1 : 2) && rang > 0) { Q.plafond = rang - 1; appliquerQualite(RANGS[rang - 1]); } } else {
    Q.lentes = 0; Q.fluides = moyenne < 17.6 && longues < 0.03 ? Q.fluides + 1 : 0; Q.monter = Q.fluides >= 8 && rang < Q.plafond;
  }
}
const profiterDuNoir = () => { if (Q.monter && Q.choix === 'auto') appliquerQualite(RANGS[RANGS.indexOf(Q.niveau) + 1]); };

const H = { x: 0, z: 0, cap: 0, v: 0, vx: 0, vz: 0, cote: 0, bloque: 0, mesh: null }; // le joueur dans la ville. v : vitesse réelle ; vx, vz : élan ; cote : par où il contourne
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
function peupler() {
  for (const p of passants) scene.remove(p.g); passants = []; foule.oublier();
  const hiver = [11, 0, 1].includes(moisCivil(J.m.t)), base = (tactile ? 18 : 26) + Math.round(pop.cultureLocale(J.m) * 0.16), renfort = tactile ? 4 : 9, genres = R.distribuerPassants(J, base + renfort);
  for (let i = 0; i < base + renfort; i++) {
    const [prenom, femme] = PRENOMS[(i * 7 + J.m.t * 11) % PRENOMS.length], g = auHasard(Math.random, hiver, femme), pr = profil(); // l’allure suit le prénom
    const p = { g, ...pr, prenom, femme, genre: genres[i], engage: Math.random() < 0.6, v: (1.1 + Math.random() * 0.6) * (pr.a === 3 ? 0.7 : 1), vu: false, x: 0, z: 0 };
    // Un tiers sur la place, les autres dans les rues ; le renfort reste chez lui jusqu’aux soirées du joueur.
    if (i % 3 === 0) foule.installer(p, (Math.random() - 0.5) * 62, (Math.random() - 0.5) * 46); else { const d = ville.destinations[Math.floor(Math.random() * ville.destinations.length)]; foule.installer(p, d.x + (Math.random() - 0.5) * 16, d.z + (Math.random() - 0.5) * 16); }
    if (i >= base) p.etat = 'absent';
    g.position.set(p.x, 0.05, p.z); scene.add(g); passants.push(p);
  }
}
/** Dès 18 h 15, le public du soir se rassemble devant la salle du joueur. */
function rassembler() {
  const p = moi().programmes[0], l = p && lieux[p.lieu], ouverte = l && !J.m.national.fermeture && J.jour.minute >= 1095;
  foule.convoquer(ouverte ? (l.rassemblement ??= { x: l.porte.x, z: l.porte.z, rot: l.rot }) : null, 5 + Math.round(moi().notoriete * 9), passants);
}
const enVille = (p) => p.etat !== 'dedans' && p.etat !== 'absent' && p.etat !== 'entre' && p.etat !== 'sort';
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
// Le plus proche de ce qui est à portée. On ne rédige l’invitation que pour lui.
function chercher() {
  let genre = null, sujet = null, meilleure = Infinity;
  const voir = (x, z, portee, priorite, g, s) => { const dx = H.x - x, dz = H.z - z; if (dx > portee || dx < -portee || dz > portee || dz < -portee) return; const d = Math.hypot(dx, dz); if (d < portee && d - priorite < meilleure) { meilleure = d - priorite; genre = g; sujet = s; } };
  for (const id in lieux) if (LIEUX[id] || P.LIEUX_PUBLICS[id]) voir(lieux[id].porte.x, lieux[id].porte.z, 2.8, 0.5, 'lieu', id);
  for (const p of artistesVille) voir(p.x, p.z, 2.4, 1, 'artiste', p);
  for (const c of ville.colonnes) if (!J.jour.colonnes.includes(c.i)) voir(c.x, c.z, 2.5, 0.6, 'colonne', c);
  for (const a of ARRETS) voir(a.x, a.z, 2.6, 0, 'arret', a);
  for (const p of passants) if (!p.vu && enVille(p)) voir(p.x, p.z, 2.1, 0, 'passant', p);
  return genre && { ...INVITES[genre](sujet), sujet };
}
const INVITES = {
  lieu(id) {
    const l = lieux[id], { x, z } = l.porte;
    if (LIEUX[id]?.type === 'local') { const occupant = S.locataire(J.m, id); return { x, z, texte: occupant?.id === 'joueur' ? `Entrer ${au(nomLieu(J.m, id))}` : occupant ? `Regarder la vitrine : ${occupant.nom}` : `Visiter ${le(l.nom)}`, faire: () => P.local(J, id), qui: null }; }
    if (LIEUX[id]) return { x, z, texte: `Parler à ${LIEUX[id].patron} (${l.nom})`, faire: () => P.salle(J, id), qui: l.hote };
    return { x, z, texte: id === 'maison' ? 'Rentrer chez toi' : `Entrer ${au(l.nom)}`, faire: () => P.LIEUX_PUBLICS[id](J), qui: l.hote ?? null };
  },
  artiste: (p) => ({ x: p.x, z: p.z, texte: p.a.rencontre ? `Parler à ${p.a.nom}` : 'Aborder cette personne au carnet', faire: () => R.artiste(J, p.a), qui: p.g }),
  colonne: (c) => ({ x: c.x, z: c.z, texte: `Coller une affiche (10 min, ${euros(prixAffiche())})`, faire: () => coller(c), qui: null }),
  arret: (a) => ({ x: a.x, z: a.z, texte: `Prendre le tram (${a.nom})`, faire: () => P.tram(J, a), qui: null }),
  passant: (p) => ({ x: p.x, z: p.z, texte: `Aborder ${p.prenom}`, faire: () => R.passant(J, p), qui: p.g }),
};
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
  if (J.etat !== 'marche' || !(cible = chercher())) return;
  const c = cible; J.etat = 'parle'; touches.clear(); arreter(); $('#invite').hidden = true;
  if (c.qui) { // on se tourne l’un vers l’autre
    const q = c.qui.position, autres = [...passants.filter(enVille), ...artistesVille].filter((p) => p.g !== c.qui && Math.hypot(p.x - q.x, p.z - q.z) < 7);
    H.cap = Math.atan2(q.x - H.x, q.z - H.z); H.mesh.rotation.y = H.cap; c.qui.rotation.y = Math.atan2(H.x - q.x, H.z - q.z);
    cadre = camera.cadrer(H, q, autres);
  }
  await c.faire(); cadre = null; if (J.etat === 'parle') J.etat = 'marche'; maj(); sauver();
}

// ---------- Journée ----------
J.passer = (min) => { J.jour.minute += min; annoncerTemps(min); maj(); };
J.vitrines = () => ville.enseignes(Object.fromEntries(['mercerie', 'atelier', 'cinema'].map((l) => { const o = S.locataire(J.m, l); return [l, o ? o.baux.find((b) => b.lieu === l).nom ?? o.nom : null]; })));
J.voyager = async (a) => { await fondu(true); profiterDuNoir(); J.passer(10); H.x = a.x + Math.sin(a.rot) * 1.6; H.z = a.z + Math.cos(a.rot) * 1.6; H.cap = regard.lacet = Math.atan2(-H.x, -H.z); placerJoueur(); camera.poser(H); son.cloche(); await fondu(false); };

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
  profiterDuNoir(); arreter(); ville.saison(moisCivil(J.m.t)); ville.culture(pop.cultureLocale(J.m)); ville.relever(); habillerColonnes(); J.vitrines(); peupler(); placerArtistes(); eclaire = null; degage(H, 0.45); liberer(1.5); placerJoueur(); camera.poser(H); maj(); sauver();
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
async function plan() { J.etat = 'parle'; touches.clear(); arreter(); await ouvrirPlan(etatPlan(), (id) => S.locataire(J.m, id)?.baux.find((b) => b.lieu === id)?.nom ?? S.locataire(J.m, id)?.nom ?? lieux[id].nom); J.etat = 'marche'; }
async function carnet() {
  J.etat = 'parle'; touches.clear(); arreter();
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
let prise = null;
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
const C1 = new THREE.Color(), C2 = new THREE.Color(), DIR = new THREE.Vector3(), DROITE = new THREE.Vector3(), HAUT = new THREE.Vector3(); let t0 = performance.now(), temps = 0, tic = 0, coup = 0, quete = 0, cliches = 0, eclaire = null, nuitCourante = 0;
// Une averse certains mois de printemps et d’automne. Le ciel de chaque mois est fixé : recharger la partie ne change pas le temps.
function averse() {
  if (!J.m || !J.jour) return 0; const t = J.m.t, mois = moisCivil(t); if (![2, 3, 4, 8, 9, 10].includes(mois)) return 0;
  const h = (k) => { const x = Math.sin(t * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); }; if (h(1) > 0.45) return 0;
  const debut = 660 + h(2) * 300, fin = debut + 110 + h(3) * 130, m = J.jour.minute; return lisse(debut, debut + 25, m) * (1 - lisse(fin - 30, fin, m)) * (0.6 + 0.4 * h(4));
}
/** Couleurs du ciel et des lumières. Recalculé quand l’heure a bougé de quelques secondes de jeu, pas à chaque image. */
function lumiere() {
  const minute = J.jour ? J.jour.minute : 17.6 * 60, pluie = averse(); if (eclaire !== null && Math.abs(minute - eclaire) < 0.35) return; eclaire = minute;
  const mois = J.m ? moisCivil(J.m.t) : 9, h = minute / 60, hiver = [11, 0, 1].includes(mois), u = ciel.material.uniforms;
  const coucher = 19.1 + 2.1 * Math.cos((mois - 5.5) / 12 * 6.283), n = lisse(coucher - 0.7, coucher + 0.7, h), or = Math.max(0, 1 - Math.abs(h - coucher + 0.55) / 1.7) ** 0.8 * (1 - pluie * 0.8), gris = Math.max(pluie, hiver ? 0.35 : 0);
  u.haut.value.set('#3f86cc').lerp(C1.set(hiver ? '#8fa9c4' : '#4f94d4'), 0.6).lerp(C1.set('#7c8894'), pluie * 0.8).lerp(C1.set('#54508f'), or * 0.6).lerp(C1.set('#0d1238'), n);
  u.bas.value.set('#cfe3f0').lerp(C1.set('#aab4bc'), pluie * 0.8).lerp(C1.set('#ffb074'), or * 0.85).lerp(C1.set('#2a2d60'), n);
  u.halo.value.set('#fff0c8').multiplyScalar(0.35).lerp(C1.set('#ff8a3c'), or).multiplyScalar((1 - pluie * 0.9) * (1 - n * 0.85)); u.nuage.value.set('#ffffff').lerp(C1.set('#8d969e'), gris * 0.8).lerp(C1.set('#ffb9a0'), or * 0.75).lerp(C1.set('#23264f'), n * 0.92);
  u.nuit.value = n * (1 - pluie); u.couvert.value = Math.max(0.36, gris * 1.15);
  scene.fog.color.copy(u.bas.value); scene.fog.near = (hiver ? 50 : 90 - pluie * 40) * N.brume; scene.fog.far = (hiver ? 300 : 420 - pluie * 130) * N.brume;
  const a = Math.min(0.97, (h - 6) / (coucher - 6)) * Math.PI, el = Math.max(0.16, Math.sin(a)) * 0.9; DIR.set(Math.cos(a) * 90, Math.max(26, el * 110), 46).normalize(); if (n > 0.5) DIR.set(-0.45, 0.72, 0.53).normalize(); // la nuit, la lune
  u.astre.value.set(DIR.x, n > 0.5 ? DIR.y : Math.max(0.03, DIR.y - 0.24 * or), DIR.z).normalize();
  // Le relais du soleil à la lune se fait au moment le plus sombre : personne ne voit les ombres changer de sens.
  const relais = 1 - 0.85 * Math.max(0, 1 - Math.abs(n - 0.5) / 0.3); soleil.intensity = melanger(hiver ? 2.3 : 3.1, 0.55, n) * (1 - pluie * 0.7) * relais; soleil.color.set('#fff2dc').lerp(C2.set('#ff9450'), or * 0.75).lerp(C2.set('#8fa4ff'), n);
  hemi.intensity = melanger(2.7, 1.25, n) * (1 - pluie * 0.12); hemi.color.set('#d5e6f7').lerp(C2.set('#ffd9c4'), or * 0.35).lerp(C2.set('#6a74c4'), n); hemi.groundColor.set('#8a7a68').lerp(C2.set('#a8745a'), or * 0.5); ville.nuit(n); ville.pleuvoir(pluie); nuitCourante = n;
  DROITE.set(0, 1, 0).cross(DIR).normalize(); HAUT.crossVectors(DIR, DROITE);
}
/** La carte d’ombre suit le joueur par pas d’un point entier : le bord des ombres ne tremble pas quand il marche. */
function ombrer() {
  if (++cliches % N.cadence && !rendu.shadowMap.needsUpdate) return; const p = 2 * N.portee / N.ombre, x = J.etat === 'titre' ? 0 : H.x, z = J.etat === 'titre' ? 0 : H.z, avance = J.etat === 'titre' ? 0 : N.portee * 0.35, X = x + Math.sin(regard.lacet) * avance, Z = z + Math.cos(regard.lacet) * avance;
  const a = Math.round((X * DROITE.x + Z * DROITE.z) / p) * p, b = Math.round((X * HAUT.x + Z * HAUT.z) / p) * p; soleil.target.position.set(DROITE.x * a + HAUT.x * b, HAUT.y * b, DROITE.z * a + HAUT.z * b); soleil.position.copy(soleil.target.position).addScaledVector(DIR, 130); rendu.shadowMap.needsUpdate = true;
}
// Quatre lampes éclairent vraiment, les plus proches. Une lampe s’éteint en douceur avant que sa lumière ne parte ailleurs.
const proches = [];
function allumer(dt) {
  if (nuitCourante < 0.01) { if (lampions[0].intensity || lampions[3].intensity) for (const l of lampions) l.intensity = 0; return; }
  if (coup === 0) { proches.length = 0; for (const l of ville.lampes) { l.d = (l[0] - H.x) ** 2 + (l[1] - H.z) ** 2; let i = proches.length; while (i > 0 && proches[i - 1].d > l.d) i--; if (i < 4) { proches.splice(i, 0, l); proches.length = Math.min(4, proches.length); } } }
  for (const l of lampions) {
    const u = l.userData, garde = proches.includes(u.lampe); u.force = Math.max(0, Math.min(1, u.force + (garde ? dt : -dt) * 3));
    if (!garde && u.force === 0) { u.lampe = proches.find((q) => !lampions.some((o) => o.userData.lampe === q)); if (u.lampe) l.position.set(u.lampe[0], 3.7, u.lampe[1]); }
    l.intensity = nuitCourante * 26 * u.force;
  }
}

// ---------- Marche ----------
const PIED = 0.4, MARCHE = 5, COURSE = 9.2;
const arreter = () => { H.v = H.vx = H.vz = H.bloque = 0; };
function placerJoueur() { H.mesh.position.set(H.x, 0.06, H.z); H.mesh.rotation.y = H.cap; }
/** Ramène le joueur sur un chemin s’il en est à plus de « ecartMax » mètres : cour fermée, vieille sauvegarde. */
function liberer(ecartMax) { const p = ville.praticable(H.x, H.z, 40); if (!p || Math.hypot(p.x - H.x, p.z - H.z) < ecartMax) return false; H.x = p.x; H.z = p.z; arreter(); return true; }
/** Un poteau, un angle de mur, un banc : on passe à côté. Un vrai mur, de face, arrête. */
function contourner(a) {
  const libre = (b) => !heurte(H.x + Math.sin(b) * 0.55, H.z + Math.cos(b) * 0.55, 0.36) && !heurte(H.x + Math.sin(b) * 1, H.z + Math.cos(b) * 1, 0.36);
  if (libre(a)) { H.cote = 0; return a; }
  const s = H.cote || 1; for (let e = 0.2; e < 1.35; e += 0.22) { if (libre(a + s * e)) { H.cote = s; return a + s * e; } if (libre(a - s * e)) { H.cote = -s; return a - s * e; } }
  return a;
}
function marcher(dt) {
  const tenu = (a, b) => touches.has(a) || touches.has(b); let ax = stick.x, az = stick.y;
  if (tenu('KeyW', 'ArrowUp')) az -= 1; if (tenu('KeyS', 'ArrowDown')) az += 1; if (tenu('KeyA', 'ArrowLeft')) ax -= 1; if (tenu('KeyD', 'ArrowRight')) ax += 1;
  const n = Math.hypot(ax, az), veut = n > 0.1, court = tenu('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.y) > 0.92, vmax = veut ? (court ? COURSE : MARCHE) * Math.min(1, n) : 0;
  const cap = veut ? contourner(regard.lacet + Math.atan2(-ax, -az)) : 0;
  // L’élan rejoint ce que demande le joueur : départ franc, freinage court, virage un peu plus large en courant.
  const ex = Math.sin(cap) * vmax - H.vx, ez = Math.cos(cap) * vmax - H.vz, e = Math.hypot(ex, ez), k = e > 1e-4 ? Math.min(1, (veut ? 20 + e * 3 : 16 + e * 5) * dt / e) : 0; H.vx += ex * k; H.vz += ez * k;
  if (veut && regard.main <= 0) regard.lacet += ecart(regard.lacet, regard.lacet + Math.atan2(-ax, -az)) * (1 - Math.exp(-dt * 0.85)) * Math.abs(ax) / n;
  // Petits pas : même à dix images par seconde, on ne traverse rien.
  const x0 = H.x, z0 = H.z, pas = Math.max(1, Math.ceil(Math.hypot(H.vx, H.vz) * dt / 0.16));
  for (let i = 0; i < pas; i++) { H.x += H.vx * dt / pas; H.z += H.vz * dt / pas; for (const p of artistesVille) ecarter(H, p, 0.8); for (const p of passants) if (enVille(p)) ecarter(H, p, 0.7); ville.pousseTram(H, PIED); degage(H, PIED); degage(H, PIED); }
  // Un mur mange l’élan qui le vise : on glisse le long, sans piétiner sur place.
  const vx = (H.x - x0) / dt, vz = (H.z - z0) / dt, reel = Math.hypot(vx, vz), elan = Math.hypot(H.vx, H.vz); if (elan > 0.05 && reel < elan * 0.98) { const m = 1 - Math.exp(-dt * 16); H.vx += (vx - H.vx) * m; H.vz += (vz - H.vz) * m; }
  H.v += (Math.min(reel, elan + 0.5) - H.v) * (1 - Math.exp(-dt * 14));
  const avant = H.cap; if (veut) H.cap += ecart(H.cap, H.v > 0.8 ? Math.atan2(H.vx, H.vz) : cap) * (1 - Math.exp(-dt * 13));
  const u = H.mesh.userData, vire = dt > 0 ? ecart(avant, H.cap) / dt : 0; u.roulis += (Math.max(-0.16, Math.min(0.16, -vire * H.v * 0.006)) - u.roulis) * (1 - Math.exp(-dt * 8));
  H.bloque = veut && reel < 0.3 ? H.bloque + dt : 0; if (H.bloque > 1.2) { H.bloque = 0; if (liberer(1.4)) camera.poser(H); }
  placerJoueur(); anime(H.mesh, dt, H.v);
}
const CTX = { H, artistes: null, cadre: null, cible: null, parle: false, renom: 0, n: null };
function vivre(dt) {
  Object.assign(CTX, { artistes: artistesVille, cadre, cible: cible?.qui ?? null, parle: J.etat === 'parle', renom: moi().notoriete, n: N }); foule.vivre(dt, passants, CTX);
  for (const a of artistesVille) { const d = Math.hypot(a.x - H.x, a.z - H.z); presenter(a.g, d, N); if (d < 50) anime(a.g, dt, 0, 0.35); }
  for (const g of hotes) { const d = Math.hypot(g.position.x - H.x, g.position.z - H.z); presenter(g, d, N); if (d < 40) anime(g, dt, 0, dialogueOuvert() && cible?.qui === g ? 0.5 : 0); }
}
function cadrerVue(dt) {
  if (J.etat === 'titre') camera.survoler(temps, innerWidth > 900); else if (cadre) camera.converser(dt, cadre); else camera.suivre(dt, H);
}
const invite = $('#invite'), texteInvite = $('span', invite);
function image(t) {
  requestAnimationFrame(image); const ms = t - t0, dt = Math.min(0.05, Math.max(0.001, ms / 1000)); t0 = t; temps += dt; juger(ms, dt);
  if (soiree) { rendu.shadowMap.needsUpdate = true; soiree.maj(dt); rendu.render(soiree.scene, soiree.cam); return; }
  if ((coup += dt) > 0.2) coup = 0;
  if (J.etat === 'marche') {
    marcher(dt); J.jour.minute += dt * 1.35;
    if ((quete += dt) > 0.09) { quete = 0; cible = chercher(); if (invite.hidden === !!cible) invite.hidden = !cible; if (cible && texteInvite.textContent !== cible.texte) texteInvite.textContent = cible.texte; }
    if (J.jour.minute >= FIN) soirTombe(); if (performance.now() - derniereSauvegarde > 20000) sauver();
  } else if (H.mesh) anime(H.mesh, dt, 0, dialogueOuvert() ? 0.35 : 0);
  if (J.m && J.etat !== 'titre') {
    vivre(dt); if ((tic += dt) > 0.15) { tic = 0; if (J.etat === 'marche') { maj(); rassembler(); } dessinerMini(etatPlan()); }
    repere.visible = !!but && J.etat === 'marche' && Math.hypot(but.x - H.x, but.z - H.z) > 4; if (but) { repere.position.set(but.x, 3.4 + Math.sin(temps * 3) * 0.2, but.z); repere.rotation.y = temps * 1.5; }
  }
  ville.bougeTram(dt, H); ville.bougeNeige(dt, H, temps); lumiere(); allumer(dt); cadrerVue(dt); ombrer(); if (coup === 0) ville.regarder(cam.position, N.details, scene.fog.far);
  ciel.position.copy(cam.position); ciel.material.uniforms.temps.value = temps; preparerOs(scene); scene.matrixWorldAutoUpdate = false; rendu.render(scene, cam);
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
async function titre(prete) {
  const sauvegarde = charger(), choix = await accueil(sauvegarde); let reprise = null;
  son.demarrer(); await fondu(true); await prete;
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
  Object.assign(window, { J, H, S, R, P, ville, lieux, rendu, scene, cam, heurte, touches, interagir, regard, artistesVille: () => artistesVille, passants: () => passants.filter(enVille), foule: () => passants, qualite: Q, soiree: () => soiree, regler: (l, t, z, libre = false) => { regard.lacet = l; regard.tangage = t; regard.zoom = z ?? regard.zoom; regard.figee = !libre; regard.main = 0; } });
}
// L’accueil s’affiche tout de suite, sur un ciel d’aube ; la ville se construit derrière, par petites tranches, et apparaît en fondu.
async function demarrer() {
  document.body.style.background = 'linear-gradient(#5f8fc4, #b9d0e4 46%, #ffd2a4 78%, #e8a77c)'; Object.assign(vue.style, { opacity: 0, transition: 'opacity .7s' });
  const attente = Object.assign(document.createElement('div'), { id: 'attente', innerHTML: '<span>Mulhouse se réveille</span><i><b></b></i>' }); attente.setAttribute('role', 'status');
  attente.style.cssText = 'position:fixed;right:28px;bottom:24px;z-index:6;color:#fff;font-weight:700;text-shadow:0 1px 3px rgba(18,22,58,.55);text-align:right;transition:opacity .4s'; $('i', attente).style.cssText = 'display:block;width:190px;height:6px;margin-top:6px;border-radius:3px;background:rgba(18,22,58,.35);overflow:hidden'; $('b', attente).style.cssText = 'display:block;height:100%;width:4%;background:#ffc63a;transition:width .2s'; document.body.append(attente);
  let pretVille; const prete = new Promise((ok) => { pretVille = ok; });
  await Promise.all(['800 40px', '600 20px'].map((f) => document.fonts.load(`${f} "Bricolage Grotesque Variable"`))).catch(() => {});
  titre(prete); await new Promise((ok) => setTimeout(ok, 30));
  ville = await construireVilleParEtapes(scene, (k) => { $('b', attente).style.width = `${4 + k * 84}%`; }); creerHotes(); foule = creerFoule({ ville, degage, heurte });
  for (const c of COINS) { const p = { x: c[0], z: c[1] }; for (let i = 0; i < 4; i++) degage(p, 0.6); c[0] = p.x; c[1] = p.z; }
  let choisi = null; try { choisi = JSON.parse(localStorage.getItem(CLE_QUALITE)); } catch { /* réglage illisible : on repart de zéro */ } if (NIVEAUX[choisi?.niveau]) { Q.niveau = choisi.niveau; if (NIVEAUX[choisi.choix]) Q.choix = choisi.choix; }
  dessinerFond(); appliquerQualite(Q.niveau); ville.saison(9); lumiere(); cadrerVue(0); $('b', attente).style.width = '94%';
  await rendu.compileAsync(scene, cam); // les programmes de la carte graphique se préparent sans figer la page
  if (location.hash === '#test') exposer(); requestAnimationFrame((t) => { t0 = t; image(t); vue.style.opacity = 1; attente.style.opacity = 0; setTimeout(() => attente.remove(), 500); pretVille(); });
}
demarrer();
