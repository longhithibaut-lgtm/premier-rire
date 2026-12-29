// Qui sort, où, et combien. Chaque segment choisit entre toutes les soirées du mois et son canapé.
import { MARCHE as K, PRIX, OUVERTE, COMMUNICATION as C, POPULATION as P, LIEUX, STYLES } from './params.js';
import { occasions, budget } from './population.js';
import { borne, normale } from './alea.js';
import { moisCivil } from './chronique.js';
import { attraitPlateau } from './artistes.js';
import { confortReel } from './lieux.js';

// Distance de chaque quartier à chaque salle, calculée une fois pour toutes. Ce n’est pas un état du monde : rien à sauvegarder.
const chemins = {};
function distances(lieu, nuitTram) {
  return chemins[`${lieu}/${nuitTram}`] ??= Object.fromEntries(Object.entries(P.quartiers).map(([q, a]) => {
    const L = LIEUX[lieu], b = P.quartiers[L.quartier]; return [q, Math.hypot(a.x - b.x, a.z - b.z) / 100 * (1 - K.reductionTram * L.tram * (nuitTram ? 1.4 : 1))];
  }));
}
// La dixième affiche au même endroit ne vaut pas la première.
const rendement = (n) => (n <= C.rendement ? n : C.rendement + Math.sqrt(n - C.rendement));

// Part du segment qui entend parler de la soirée. Un programme du joueur partage la communication du mois.
function portee(m, org, prog, s, vedette) {
  const c = prog.com ?? m.tour.com;
  let x = C.notoriete * org.notoriete + C.fidelite * (s.fid[org.id] ?? 0) + C.vedette * vedette + (c.base ?? 0);
  x += rendement(c.affiches?.[s.q] ?? 0) * C.affiche + rendement(c.nbAffiches ?? 0) * C.afficheAilleurs;
  x += rendement(c.tracts?.[`${s.q}/${s.a}`] ?? 0) * C.tract * 3 + rendement(c.nbTracts ?? 0) * C.tract * 0.15;
  if (c.radio) x += C.radio * [0.6, 1, 1.3, 1.3][s.a];
  if (c.presse) x += C.presse * c.presse * [0.3, 0.8, 1.2, 1.6][s.a];
  x += C.reseaux * m.national.numerique * [1.5, 1.1, 0.5, 0.15][s.a] * (0.25 + org.notoriete);
  return 1 - Math.exp(-x);
}

// Ce que la soirée paraît valoir : un nom, une salle, une réputation, et ce qu’on a l’habitude de payer en ville.
export function prixJuste(m, org, prog, att) {
  return PRIX.juste * m.national.prix * m.habitudePrix * (1 + PRIX.vedette * att.vedette) * (PRIX.confort[0] + PRIX.confort[1] * confortReel(org, prog.lieu)) * (PRIX.reputation[0] + PRIX.reputation[1] * org.reputation / 100);
}
const hesitation = (prix, juste, b) => (prix > 0 ? PRIX.leger * Math.min(1, prix / juste) + PRIX.cher * Math.max(0, prix / juste - 1) + PRIX.budget * prix / b : 0);

// Le poids d’une offre pour chaque segment, avant de la comparer aux autres.
export function preparer(m, { org, prog, neutre = null }, bruit = false) {
  const att = prog.att ?? attraitPlateau(m, prog), loin = distances(prog.lieu, m.mairie.tramNuit), alea = bruit ? Math.exp(normale(m, 0, K.bruit)) : 1, ouverte = prog.format === 'ouverte';
  const o = { org: { ...org, reputation: neutre?.reputation ?? org.reputation, notoriete: neutre?.notoriete ?? org.notoriete } }, juste = prixJuste(m, o.org, prog, att), n = m.population.length, poids = new Array(n), curieux = new Array(n);
  // Tout ce qui ne dépend pas du segment, calculé une seule fois.
  const commun = K.constante + K.poidsReputation * (o.org.reputation - 50) / 50 + K.poidsNotoriete * att.vedette + K.poidsConfort * (confortReel(org, prog.lieu) - 0.5)
    + K.poidsFraicheur * (att.fraicheur - 60) + (ouverte ? OUVERTE.poids - OUVERTE.usure * m.usureOuverte : 0), foisDates = Math.pow(prog.dates, K.rendementDates) * alea * (org.id === 'theatre' ? K.evenement : 1) * (prog.elan ?? 1);
  for (let i = 0; i < n; i++) {
    const s = m.population[i], entendu = portee(m, o.org, prog, s, att.vedette);
    let gout = 0; for (const st of STYLES) gout += s.gouts[st] * att.styles[st];
    const attente = K.exigence + K.exigenceCulture * s.conn * s.int / P.cultureMax;
    const u = commun + K.poidsGout * (gout - 0.25) * 2 + K.poidsFidelite * (s.fid[org.id] ?? 0) - K.poidsDistance * loin[s.q]
      - hesitation(prog.prix, juste, budget(m, s)) + (neutre?.jour ? 0 : K.jour[prog.jour][s.a]) + (att.niveau - attente) * K.poidsNiveau;
    poids[i] = entendu * Math.exp(u) * foisDates;
    curieux[i] = prog.prix === 0 ? s.n * s.conn * (1 - s.int) * K.curieuxGratuit * entendu * (prog.curieux ?? 1) : 0;
  }
  return { org, prog, att, juste, poids, curieux };
}

// offres : [{ org, prog }], ou des offres déjà préparées. Renvoie pour chacune la fréquentation par segment.
// Quand une salle est pleine, une partie des refusés va voir ailleurs : le succès des uns fait vivre les autres.
export function repartir(m, offres, { bruit = true, reposes = false, saison = null } = {}) {
  const prep = offres.map((o) => (o.poids ? o : preparer(m, o, bruit))), n = m.population.length, k0 = saison ?? K.saison[moisCivil(m.t)], ouvert = !(m.national.fermeture > 0);
  const pool = m.population.map((s) => (ouvert ? (reposes ? occasions(s) / (1 - s.sat) : occasions(s)) * k0 : 0)), capacites = prep.map((o) => LIEUX[o.prog.lieu].places * o.prog.dates);
  const obtenu = new Array(prep.length).fill(null), demande = new Array(prep.length).fill(0); let reste = prep.map((_, j) => j);
  for (let tour = 0; reste.length; tour++) {
    const voeux = reste.map(() => new Array(n)), somme = new Array(n), totaux = reste.map(() => 0);
    for (let i = 0; i < n; i++) { let s = K.resterChezSoi; for (const j of reste) s += prep[j].poids[i]; somme[i] = s; }
    reste.forEach((j, x) => { const o = prep[j]; let t = 0; for (let i = 0; i < n; i++) t += voeux[x][i] = ouvert ? pool[i] * o.poids[i] / somme[i] + o.curieux[i] * k0 : 0; totaux[x] = t; if (tour === 0) demande[j] = t; });
    const pleins = reste.filter((j, x) => totaux[x] > capacites[j]);
    reste.forEach((j, x) => { if (pleins.length && !pleins.includes(j)) return; const k = Math.min(1, capacites[j] / (totaux[x] || 1)); obtenu[j] = voeux[x].map((v) => v * k); if (pleins.length) for (let i = 0; i < n; i++) pool[i] = Math.max(0, pool[i] - voeux[x][i] * (k + (1 - k) * (1 - K.reportRefus))); });
    if (!pleins.length) break; reste = reste.filter((j) => !pleins.includes(j));
  }
  return prep.map((o, j) => {
    const places = LIEUX[o.prog.lieu].places, capacite = capacites[j], total = obtenu[j].reduce((a, b) => a + b, 0), exces = Math.max(0, demande[j] - capacite);
    // On ne fait pas la queue indéfiniment : au-delà d’une salle entière de refusés, les gens ne se déplacent même plus.
    return { org: o.org.id, prog: o.prog, att: o.att, juste: o.juste, places, demande: demande[j], total: Math.round(total), parDate: Math.round(total / o.prog.dates), refuses: Math.round(capacite * (1 - Math.exp(-exces / capacite))), remplissage: borne(total / capacite), parSegment: obtenu[j] };
  });
}

// Prévision que l’on montre au joueur : même modèle, sans le hasard, avec une marge honnête.
export function prevoir(m, org, prog, autres = [], options = {}) {
  const r = repartir(m, [{ org, prog }, ...autres], { ...options, bruit: false })[0], marge = org.historique.length > 6 ? 0.18 : 0.35;
  return { ...r, bas: Math.round(r.parDate * (1 - marge)), haut: Math.min(r.places, Math.round(r.demande / prog.dates * (1 + marge))) };
}

// La ville s’habitue à payer, ou à ne pas payer. Cela change lentement, et pour tout le monde.
export function evoluerHabitudes(m, resultats, amateurs) {
  const payes = resultats.reduce((s, r) => s + r.total, 0), H = PRIX.habitude;
  if (payes > 0) { const moyen = resultats.reduce((s, r) => s + r.total * r.prog.prix, 0) / payes / m.national.prix; m.habitudePrix += (borne(moyen / H.reference, H.min, H.max) - m.habitudePrix) * H.inertie * Math.min(1, payes / 400); }
  const passages = resultats.filter((r) => r.prog.format === 'ouverte').reduce((s, r) => s + r.prog.dates * OUVERTE.passages, 0), charge = passages / Math.max(4, amateurs * OUVERTE.datesParAmateur);
  m.usureOuverte += (borne(charge - OUVERTE.seuil, 0, 1.5) - m.usureOuverte) * OUVERTE.inertie;
}
