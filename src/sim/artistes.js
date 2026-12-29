// Les humoristes : des vies entières, pas des fiches. Ils progressent, doutent, partent, reviennent, percent.
import { ARTISTES as A, STYLES, ECONOMIE, CONTRATS, MEMOIRE } from './params.js';
import { tire, entre, entier, chance, choix, normale, pondere, borne, moyenne } from './alea.js';
import { F, H, NOMS, METIERS, BIOS, BIOS_METIERS } from './noms.js';
import { noter, carriere } from './chronique.js';
import { cultureLocale } from './population.js';
import { dansLieu } from './lieux.js';
import { TECH, ac, tirerDestin, plafondActuel, elanActuel, prisDeTrac, apresPassage, effetSignature, vivreDestin, declic } from './trajectoires.js';
import { attachement, seSouvient } from './memoire.js';

const PEAUX = ['#f2c9ae', '#eab79a', '#d29b74', '#a86e4a', '#7a4a30', '#f0c3a3'];
const HAUTS = ['#e0603f', '#ffc63a', '#2f8f83', '#f4f6fb', '#5670c4', '#c4264b', '#6e8f3a', '#20275c', '#7a3f97', '#f0a23a'];

export const age = (m, a) => Math.floor((m.t - a.naissance) / 12);
export const niveau = (a) => TECH.reduce((s, k) => s + a.attr[k] * A.poids[k], 0);
export const vedette = (a) => borne(a.notoLocale / 100 * 0.6 + a.notoNat / 100 * 1.1, 0, 1.3);
export const enVille = (a) => a.ville === 'Mulhouse' && a.statut !== 'retraite';
// Un index des artistes, refait quand la liste change. Il se déduit du monde et n’est jamais sauvegardé.
const index = new WeakMap();
export function trouver(m, id) {
  let i = index.get(m.artistes); if (!i || i.n !== m.artistes.length) index.set(m.artistes, i = { n: m.artistes.length, par: new Map(m.artistes.map((a) => [a.id, a])) });
  return i.par.get(id);
}
export const forme = (a) => (a.dernieres.length ? moyenne(a.dernieres.slice(-5)) : 50); // les cinq derniers passages
export { ac };

// ---------- Naissance ----------
const generation = (ans) => (ans < 26 ? 'jeune' : ans < 60 ? 'adulte' : 'ancien');
const accorde = (x, femme) => (Array.isArray(x) ? x[femme ? 0 : 1] : x);
function presentation(m, style, ans, femme, metier) {
  const propre = BIOS_METIERS[metier[1]]; if (propre && chance(m, 0.5)) return propre;
  return accorde(choix(m, BIOS[style][generation(ans)]), femme);
}

export function creerArtiste(m, { jeune = null, potentielMin = 0, niveauMin = 0, origine = 'Mulhouse' } = {}) {
  const femme = chance(m, 0.5), pris = new Set(m.artistes.map((a) => a.nom)); let nom;
  do nom = `${choix(m, femme ? F : H)} ${choix(m, NOMS)}`; while (pris.has(nom) && pris.size < 2000);
  const ans = jeune ? entier(m, 18, 25) : Math.round(borne(normale(m, 30, 11), 18, 72)), style = pondere(m, STYLES, ans > 50 ? [1, 2, 5, 2] : [3, 3, 1.5, 2.5]), metier = choix(m, METIERS[generation(ans)]);
  // Peu de très grands talents : la distribution est resserrée, avec une queue rare.
  const potentiel = Math.round(borne(normale(m, 58, 12) + (chance(m, 0.07) ? entre(m, 12, 26) : 0), Math.max(30, potentielMin), 98));
  const base = Math.max(niveauMin, borne(normale(m, 30, 7) + (ans - 25) * 0.15, 14, 50)), attr = {}, plafond = {};
  for (const k of TECH) { plafond[k] = Math.round(borne(potentiel + normale(m, 0, 7), 25, 99)); attr[k] = Math.min(plafond[k], borne(base + normale(m, 0, 9), 8, 96)); }
  const a = {
    id: `a${m.prochainId++}`, nom, femme, naissance: m.t - ans * 12 - entier(m, 0, 11), style, origine, ville: 'Mulhouse', arrivee: m.t,
    metier: metier[femme ? 0 : 1], bio: presentation(m, style, ans, femme, metier),
    attr, plafond, potentiel, apparent: null, biais: normale(m, 0, 1), // erreur de jugement que l’on fait sur lui
    destin: null, signature: null, memoire: [], promesse: null, mentor: null, eleves: [], croyance: 0,
    perso: { ambition: tire(m), loyaute: tire(m), travail: tire(m), sociabilite: tire(m), audace: tire(m) },
    image: borne(normale(m, 0.5, 0.2)), moral: 0.65, fraicheur: 80,
    statut: 'amateur', notoLocale: 0, notoNat: 0, revenus: 0, revenusExt: 0, lisse: 0, epargne: entre(m, 0, 2500),
    contrat: null, spectacle: null, liens: {}, lienJoueur: 0, rencontre: false, vu: 0, passages: 0, moisScene: 0, tournees: 0, sansScene: 0, meilleure: 0, dernieres: [],
    debut: null, premiere: null, datesPrises: 0, occupe: 0, carriere: [], decouvreur: null,
    look: { peau: choix(m, PEAUX), haut: choix(m, HAUTS), cheveux: ans > 58 ? '#d9d9e0' : choix(m, ['#2a1a14', '#4a2f1f', '#8a5a2f', '#c9a25a', '#111111', '#a4502a']), coupe: femme ? choix(m, ['long', 'chignon', 'long', 'court']) : choix(m, ['court', 'court', 'chauve']) },
  };
  tirerDestin(m, a, niveau); m.artistes.push(a);
  return a;
}

// ---------- Ce que l’on en sait ----------
// Ce que le joueur croit savoir du potentiel : la fourchette se resserre à chaque passage vu, autour de ce que l’artiste montre.
export function potentielEstime(a) {
  const flou = Math.max(3, 24 - a.vu * 4), centre = (a.apparent ?? a.potentiel) + a.biais * flou * 0.45, n = niveau(a);
  return [Math.round(borne(centre - flou, n, 98)), Math.round(borne(centre + flou, n + 1, 99))];
}
// Une impression en une phrase, après l’avoir vu jouer. Elle peut se tromper : c’est tout l’intérêt.
export function impression(m, a) {
  const d = a.destin, n = niveau(a), il = ac(a, 'il', 'elle'), Il = ac(a, 'Il', 'Elle'); if (a.vu < 2) return `${Il} n’a pas encore assez joué devant toi pour te faire un avis.`;
  if (a.statut === 'retraite') return `${Il} ne joue plus. ${Il} regarde encore les programmes.`;
  if (d.trac > 0.3) return `En coulisses, ${il} est bien plus drôle que sur scène. Quelque chose ${ac(a, 'le', 'la')} bloque.`;
  if (d.declic && m.t - d.declic < 24) return `Tu ne ${ac(a, 'le', 'la')} reconnais plus. ${Il} entre en scène comme on rentre chez soi.`;
  if (d.genre === 'tardif' && !d.declic) return a.vu < 6 ? `C’est tiède. Mais ${il} revient toujours, et ${il} note tout.` : `Toujours tiède. Pourtant, une phrase par soir, tu ne l’as entendue nulle part ailleurs.`;
  if (d.genre === 'feu' && !d.fini) return `Tout le monde ${ac(a, 'le', 'la')} veut. ${Il} joue le même texte partout, et ${il} le joue fort.`;
  if (d.limite != null && n > d.limite - 3) return `${Il} plafonne. Il faudrait que quelqu’un ${ac(a, 'le', 'la')} secoue, ou que quelqu’un l’inspire.`;
  if (forme(a) < 42 && a.dernieres.length > 3) return `Mauvaise passe : ses derniers passages sont ratés, et ${il} le sait.`;
  if (a.fraicheur < 35) return 'Le texte est usé. Les habitués finissent ses phrases.';
  return n > 65 ? `La salle change de température quand ${il} entre.` : a.perso.travail > 0.65 ? `${Il} travaille plus que les autres. Cela finit par s’entendre.` : `${Il} a ses soirs.`;
}

export function cachet(m, a, org = null) {
  const K = A.cachet, n = niveau(a); let c = Math.max(0, n - K.seuil) * K.pente + Math.max(0, n - K.seuil2) * K.pente2 + a.notoLocale * K.local + Math.pow(a.notoNat, K.puissance) * K.national;
  if (a.statut === 'amateur') c *= K.amateur;
  c *= m.national.prix * (1 + ECONOMIE.tensionCachets * Math.max(0, (m.marche.offres?.length ?? 1) - 1)) * (org?.id === 'joueur' ? 1 - a.lienJoueur * K.lien : 1);
  if (org && a.contrat?.org === org.id) c *= K.contrat;
  return Math.round(c / 5) * 5;
}
export const datesLibres = (a) => Math.max(0, A.datesMax[a.statut === 'retraite' ? 'amateur' : a.statut] - a.datesPrises);
export const datesProbables = (a) => Math.max(0, A.datesMax[a.statut] - (a.occupe ?? 0)); // ce qu’il lui restait le mois dernier
export const joignable = (a, org) => enVille(a) && (!a.contrat || a.contrat.org === org.id);
export const placesAffiche = (prog) => A.affiche.base + Math.floor(Math.max(0, prog.dates - A.affiche.parDates) / 2);
export const amateursDisponibles = (m) => m.artistes.filter((a) => enVille(a) && a.statut === 'amateur' && !a.contrat);

// ---------- L’affiche ----------
// Une affiche vaut par sa tête, sa moyenne, et la part des dates que les artistes peuvent réellement assurer.
export function attraitPlateau(m, prog) {
  if (prog.solo) { // une heure d’un seul artiste : on vient pour lui, ou pour ce qu’on en dit
    const a = trouver(m, prog.plateau[0]); return { styles: Object.fromEntries(STYLES.map((s) => [s, s === a.style ? 0.7 : 0.1])), niveau: prog.solo.niveau, vedette: vedette(a), fraicheur: prog.solo.fraicheur, couverture: couverture(m, prog) };
  }
  if (prog.format === 'ouverte') return { styles: Object.fromEntries(STYLES.map((s) => [s, 0.25])), niveau: 31, vedette: 0, fraicheur: 60, couverture: 0 };
  const l = [...prog.plateau.map((id) => trouver(m, id)).filter(Boolean).map((a) => ({ niveau: niveau(a), vedette: vedette(a), style: a.style, fraicheur: a.fraicheur })), ...(prog.invites ?? [])];
  const styles = Object.fromEntries(STYLES.map((s) => [s, l.length ? 0 : 0.25])); for (const x of l) styles[x.style] += 1 / l.length;
  const c = couverture(m, prog), v = l.map((x) => x.vedette);
  return { styles, niveau: l.length ? moyenne(l.map((x) => x.niveau)) * c + 28 * (1 - c) : 28, vedette: v.length ? Math.max(...v) * c : 0, fraicheur: l.length ? moyenne(l.map((x) => x.fraicheur ?? 60)) : 60, couverture: c };
}
export function couverture(m, prog) {
  if (prog.format === 'ouverte') return 0;
  if (prog.invites?.length) return 1;
  const l = prog.plateau.map((id) => trouver(m, id)).filter(Boolean); if (!l.length) return 0;
  const tenu = l.reduce((s, a) => s + Math.min(prog.dates, prog.reserve ? prog.reserve[a.id] ?? 0 : datesLibres(a)), 0);
  return borne(tenu / (prog.dates * Math.min(A.placesParSoiree, l.length)));
}

// Qualité d’un passage : le talent, le texte, le moral, la salle, les nerfs, et un peu de chance.
// solo : un spectacle d’une heure, qui a son propre niveau et sa propre usure.
export function passage(m, a, { remplissage, dernier, gout, complicite = 0, solo = null }) {
  const K = A.qualite, alea = normale(m, 0, 1) * (100 - a.attr.regularite) * K.alea, trac = prisDeTrac(m, a);
  const q = K.base + (solo?.niveau ?? niveau(a)) * K.niveau + ((solo?.fraicheur ?? a.fraicheur) - 60) * K.fraicheur + (a.moral - 0.6) * K.moral + (remplissage - 0.5) * K.salle + (gout - 0.25) * K.gout + (dernier ? (a.attr.presence - 50) * K.final : 0) + (solo ? 0 : effetSignature(a)) + complicite - trac + alea;
  return { qualite: Math.round(borne(q, 4, 99)), trac: trac > 0 };
}

export const progresser = (m, a, dates, qualite) => {
  const ans = age(m, a), jeunesse = ans < A.ageOr[0] ? 1.35 : ans < 35 ? 1.1 : ans < A.ageOr[1] ? 0.85 : 0.5, scene = Math.min(dates, 8) * A.progression * (0.5 + qualite / 110), seul = a.perso.travail * A.chezSoi;
  const elan = elanActuel(m, a) * (a.mentor ? 1.25 : 1);
  for (const k of TECH) { const reste = plafondActuel(a, k) - a.attr[k]; a.attr[k] = borne(a.attr[k] + (reste > 0 ? reste * Math.min(0.5, (scene + seul) * jeunesse * (0.5 + a.perso.travail * 0.8) * elan) : reste * 0.05) * entre(m, 0.5, 1.5), 5, 99); }
};

export function apresSoiree(m, a, { org, lieu, dates, qualite, public: spectateurs, cachetTotal, trac }) {
  const chez = org.id === 'joueur', debute = a.passages === 0;
  if (debute) {
    a.debut = m.t; a.premiere = { t: m.t, lieu, chez: org.nomClub ?? org.nom, org: org.id, public: spectateurs }; a.decouvreur ??= org.id;
    carriere(m, a, `Première scène ${dansLieu(lieu)}, devant ${spectateurs} personne${spectateurs > 1 ? 's' : ''}${trac ? '. Trou de mémoire au bout d’une minute' : ''}.`, 2);
  }
  a.passages += dates; a.sansScene = 0; a.revenus += cachetTotal; a.moisScene += dates; a.dernieres = [...a.dernieres.slice(-11), qualite];
  const n0 = niveau(a); if (chez) { a.vu += 1; a.lienJoueur = borne(a.lienJoueur + 0.05 * (1 - a.lienJoueur) + (qualite - 50) / 700); if (n0 < 46) a.croyance += dates; }
  progresser(m, a, dates, qualite);
  a.fraicheur = borne(a.fraicheur - Math.pow(dates, A.usurePuissance) * A.usureTexte, 5, 100);
  a.moral = borne(a.moral + (qualite - 48) / 260);
  a.notoLocale = borne(a.notoLocale + Math.max(-1, (qualite - 45) / 50) * Math.sqrt(spectateurs * dates) * 0.16 * (1 - a.notoLocale / 105), 0, 100);
  if (qualite > a.meilleure) { a.meilleure = qualite; if (qualite >= 80 && !debute) carriere(m, a, `Un passage à ${qualite} sur 100 ${dansLieu(lieu)}, son meilleur.`, qualite >= 88 ? 2 : 1); }
  apresPassage(m, a, { qualite, lieu, dates });
  return niveau(a) - n0;
}

// Partager l’affiche crée des amitiés et des rancunes. Jouer avec bien meilleur que soi fait grandir.
export function tisserLiens(m, plateau) {
  const haut = Math.max(0, ...plateau.map(niveau));
  for (const x of plateau) { if (haut > niveau(x) + 8) x.entoure = true; for (const y of plateau) if (x.id < y.id) {
    const d = (x.perso.sociabilite + y.perso.sociabilite - 0.8) * 0.12 + normale(m, 0, 0.08) - (x.style === y.style ? 0.03 : 0);
    x.liens[y.id] = y.liens[x.id] = Math.round(borne((x.liens[y.id] ?? 0) + d, -1, 1) * 100) / 100;
  } }
}

// ---------- Un mois de vie ----------
const tasser = (a) => { // des nombres courts : la sauvegarde reste légère, et l’histoire identique puisque c’est l’état lui-même que l’on arrondit
  for (const k of TECH) a.attr[k] = Math.round(a.attr[k] * 1000) / 1000;
  for (const k of ['moral', 'lienJoueur', 'image', 'biais']) a[k] = Math.round(a[k] * 1e4) / 1e4;
  for (const k of ['fraicheur', 'notoLocale', 'notoNat', 'lisse', 'epargne']) a[k] = Math.round(a[k] * 100) / 100;
};
// Vivre de la scène ne veut pas dire la même chose à vingt ans et à soixante-dix.
function seLancer(m, a) {
  const ans = age(m, a); a.statut = 'pro';
  if (ans >= 60) return [`À ${ans} ans, vit enfin de la scène.`, `À ${ans} ans, ${a.nom} vit enfin de la scène.`];
  if (/étudiant/.test(a.metier)) return ['Lâche ses études pour vivre de la scène.', `${a.nom} lâche ses études pour vivre de la scène. Ses parents ont été prévenus par SMS.`];
  return [`Quitte son travail (${a.metier}) pour vivre de la scène.`, `${a.nom} quitte son travail pour vivre de la scène.`];
}

function argentEtGloire(m, a, n, ici) {
  const nat = m.national, X = A.revenusExterieurs, T = A.tournee, suivi = a.contrat?.org === 'joueur', agent = a.contrat ? 1 + CONTRATS.travailAgent : 1, seuil = suivi ? T.niveauAgent : T.niveau;
  a.fraicheur = borne(a.fraicheur + A.renouvellement * (0.6 + a.perso.travail * 0.7) * (a.destin.renouvellement ?? 1) * (a.statut === 'pro' || a.statut === 'star' ? A.renouvellementPro : 1), 0, 100);
  a.notoLocale *= 0.985; a.notoNat *= a.notoNat > 60 ? 0.994 : 0.985;
  // Revenus extérieurs : tournées et plateaux télé pour ceux que la France connaît.
  const ext = a.notoNat > X.seuil ? Math.pow(a.notoNat / 10, X.puissance) * X.coef * nat.prix * (0.5 + nat.popularite) : 0;
  a.revenusExt = Math.round(ext); a.lisse = a.lisse * 0.85 + (a.revenus + ext) * 0.15; a.epargne = Math.min(200000 * nat.prix, a.epargne + a.revenus + ext - (a.statut === 'pro' || a.statut === 'star' ? A.coutVie * nat.prix : 0));
  if (n > 58 && (a.moisScene || !ici)) a.notoNat = borne(a.notoNat + (n - 56) * 0.027 * (0.5 + nat.popularite) * (ici ? 0.7 : 1.4) * (0.4 + a.image) * agent, 0, 100);
  // Une vidéo peut tout changer.
  if (chance(m, A.viral * nat.numerique * Math.pow(n / 45, 2.6) * (0.5 + a.image) * (a.moisScene || !ici ? 1 : 0.2) * (suivi ? CONTRATS.viralAgent : 1))) {
    a.notoNat = borne(a.notoNat + entre(m, 12, 34) * (0.6 + nat.numerique), 0, 100); a.moral = borne(a.moral + 0.2);
    carriere(m, a, `Une vidéo ${a.signature ? `de « ${a.signature.titre} »` : 'de son passage'} fait le tour du pays.`, 3); if (ici || a.rencontre || a.notoNat > 30) noter(m, 'artiste', `Une vidéo de ${a.nom} dépasse le million de vues.`, 2, a.id);
  } else if (n > seuil && a.notoNat < 55 && chance(m, T.chance * Math.min(2, (n - seuil) / 12) * (suivi ? T.agent : 1) * (0.5 + a.perso.ambition))) {
    a.notoNat = borne(a.notoNat + entre(m, ...T.gain), 0, 100); carriere(m, a, 'Assure la première partie d’une tournée nationale.', 2); if (a.rencontre) noter(m, 'artiste', `${a.nom} part en première partie d’une tournée nationale. Vingt dates, vingt gares.`, 2, a.id);
  }
}

function changerDeStatut(m, a, n) {
  const suivi = a.rencontre || a.notoNat > 30, prix = m.national.prix;
  if (a.statut === 'amateur' && a.passages >= 12 && n > 42) { a.statut = 'semi'; carriere(m, a, `Commence à être ${ac(a, 'payé', 'payée')} régulièrement.`, 1); }
  if (['amateur', 'semi'].includes(a.statut) && (a.lisse > A.revenuPro * prix * (1.25 - a.perso.audace * 0.6) || (a.contrat && a.contrat.mensualite > 700 * prix))) {
    const [soi, ville] = seLancer(m, a); carriere(m, a, soi, 3); if (suivi) noter(m, 'artiste', ville, 2, a.id);
  }
  if (a.statut === 'pro' && a.epargne < -2500) { a.statut = 'semi'; a.epargne = 0; a.moral = borne(a.moral - 0.15); carriere(m, a, 'Reprend un emploi alimentaire.', 2); }
  if (a.statut !== 'star' && a.notoNat >= A.etoile) {
    const retour = a.fut; a.statut = 'star'; a.fut = m.t; carriere(m, a, retour ? 'Remplit à nouveau les Zénith.' : 'Remplit les Zénith.', 3); if (retour) return;
    noter(m, 'artiste', a.decouvreur === 'joueur' ? `${a.nom} remplit les Zénith. Sa toute première scène, c’était chez toi.` : `${a.nom} remplit les Zénith.${a.origine === 'Mulhouse' ? ' Mulhouse revendique.' : ''}`, 3, a.id);
    if (a.origine === 'Mulhouse') { m.rayonnement += 6; const o = m.orgs.joueur; if (a.decouvreur === 'joueur') o.notoriete = borne(o.notoriete + 0.12); }
  }
  if (a.statut === 'star' && a.notoNat < A.chute) { a.statut = 'pro'; carriere(m, a, 'Les Zénith sont loin. Retour aux petites salles.', 3); if (suivi) noter(m, 'artiste', `${a.nom} ne remplit plus les Zénith. ${ac(a, 'Il', 'Elle')} dit que les petites salles lui manquaient.`, 2, a.id); }
}

// Partir, revenir, abandonner, reprendre. Les souvenirs avec le joueur comptent autant que l’ambition.
function chercherSaVoie(m, a, n, ici, culture) {
  const suivi = a.rencontre || a.notoNat > 30, ans = age(m, a), souvenirs = attachement(m, a), Il = ac(a, 'Il', 'Elle');
  const attache = (a.contrat ? 0.7 : 0) + a.perso.loyaute * 0.3 + a.lienJoueur * 0.3 + culture * 0.5 + souvenirs * 0.4;
  if (ici && n > 50 && !a.spectacle && !(a.reste > m.t) && !(a.contrat && a.contrat.fin - m.t > 6) && chance(m, A.departParis * a.perso.ambition * borne((n - 45) / 25) * Math.max(0.05, 1.1 - attache))) {
    a.ville = chance(m, 0.75) ? 'Paris' : choix(m, ['Lyon', 'Lille', 'Bruxelles', 'Montréal']); a.contrat = null; a.promesse = null; a.depart = m.t;
    carriere(m, a, `Part tenter sa chance à ${a.ville}.`, 3); noter(m, 'artiste', seSouvient(a, 'promesse-trahie') ? `${a.nom} part à ${a.ville} sans te dire au revoir. On t’a répété le mot « promesse ».` : `${a.nom} part tenter sa chance à ${a.ville}.`, suivi ? 2 : 1, a.id);
  } else if (!ici && a.statut !== 'star' && m.t - (a.depart ?? -99) >= A.exil && chance(m, A.retour * Math.max(0.1, 0.3 + culture * 2 + a.perso.loyaute * 0.6 + a.lienJoueur + souvenirs) * (a.moral < 0.5 ? 1.6 : 1))) {
    const d = a.ville; a.ville = 'Mulhouse'; a.depart = null; a.reste = m.t + A.repos; a.moral = borne(a.moral + 0.1); carriere(m, a, `Rentre de ${d}.`, 3); noter(m, 'artiste', `${a.nom} rentre de ${d} et cherche une scène.`, 2, a.id);
  }
  if (a.statut !== 'star' && !a.contrat && ((a.moral < 0.3 && chance(m, A.abandon * 2)) || (ici && a.sansScene > 14 && chance(m, A.abandon)) || (ans > 66 && chance(m, 0.02)))) {
    prendreSaRetraite(m, a, ans > 66 ? 'Range le micro, le sourire aux lèvres.' : 'Arrête la scène.');
    if (suivi) noter(m, 'artiste', ans > 66 ? `${a.nom} fait ses adieux à la scène à ${ans} ans.` : a.sansScene > 14 ? `${a.nom} arrête la scène, faute d’occasions de jouer.` : `${a.nom} arrête la scène. ${Il} n’en parle pas, on n’ose pas demander.`, a.passages > 20 || ans > 66 ? 2 : 1, a.id);
  }
  if (a.statut === 'star' && ans > 58 && chance(m, 0.01)) { prendreSaRetraite(m, a, 'Tournée d’adieu à guichets fermés.'); noter(m, 'artiste', `Tournée d’adieu pour ${a.nom}.`, 3, a.id); }
}
export function prendreSaRetraite(m, a, texte) { a.statut = 'retraite'; a.finCarriere = m.t; a.contrat = null; a.promesse = null; carriere(m, a, texte, 3); }

// Certains reprennent, ailleurs, des années après. Celui que l’on a découragé n’était pas forcément mauvais.
function reprendre(m, a) {
  const d = a.destin; if (!a.rencontre || a.archive || m.t - a.finCarriere < 14 || age(m, a) > 55 || !chance(m, d.genre === 'tardif' && !d.declic ? 0.03 : 0.003)) return;
  a.statut = 'semi'; a.ville = choix(m, ['Lyon', 'Nantes', 'Bruxelles', 'Paris']); a.depart = m.t; a.moral = 0.7; a.sansScene = 0; carriere(m, a, `Remonte sur scène à ${a.ville}, sans prévenir personne ici.`, 3);
  if (d.genre === 'tardif' && !d.declic) {
    declic(m, a, true); a.notoNat = borne(a.notoNat + entre(m, 16, 30), 0, 100); const seul = seSouvient(a, 'decourage');
    noter(m, 'artiste', seul ? `${a.nom} fait salle comble à ${a.ville}. Tu lui avais conseillé d’arrêter.` : `${a.nom} avait tout arrêté. ${ac(a, 'Il', 'Elle')} fait salle comble à ${a.ville}.`, 3, a.id);
  } else noter(m, 'artiste', `${a.nom} est ${ac(a, 'remonté', 'remontée')} sur scène, à ${a.ville}.`, 1, a.id);
}

export function vieDesArtistes(m) {
  const culture = cultureLocale(m) / 100, repetes = m.tour.repetitions ?? [];
  for (const a of m.artistes) {
    if (a.statut === 'retraite') { reprendre(m, a); if (!a.archive && a.statut === 'retraite' && m.t - a.finCarriere >= A.archive) archiverFiche(a); continue; }
    const ici = a.ville === 'Mulhouse', n = niveau(a);
    if (age(m, a) > A.ageOr[1]) for (const k of ['rythme', 'presence']) a.attr[k] = borne(a.attr[k] - 0.05, 5, 99);
    argentEtGloire(m, a, n, ici);
    vivreDestin(m, a, { niveau, joue: a.moisScene > 0 || !ici, repete: repetes.includes(a.id) || (!!a.spectacle && a.moisScene > 1) }); // roder une heure fait avancer comme un mois de travail
    if (!ici) { progresser(m, a, 6, 55); a.tournees += 6; }
    if (!a.moisScene && ici) { a.sansScene++; a.moral = borne(a.moral - 0.012 * (0.5 + a.perso.ambition)); for (const k of TECH) a.attr[k] = Math.max(8, a.attr[k] - 0.12); }
    else a.moral = borne(a.moral + (0.62 - a.moral) * 0.05);
    // Sans nouvelles l’un de l’autre, il ne reste que les souvenirs.
    a.lienJoueur = borne(a.lienJoueur + (borne(attachement(m, a) + (a.contrat?.org === 'joueur' ? 0.4 : 0)) - a.lienJoueur) * MEMOIRE.inertieLien);
    changerDeStatut(m, a, n); chercherSaVoie(m, a, n, ici, culture);
    a.revenus = 0; a.moisScene = 0; a.occupe = a.datesPrises; a.datesPrises = 0; tasser(a);
  }
  accueillir(m, culture);
  // Oublier les inconnus pour que les sauvegardes restent légères. Ceux que le joueur a rencontrés restent pour toujours.
  if (m.artistes.length > 160) m.artistes = m.artistes.filter((a) => a.statut !== 'retraite' || a.rencontre || a.notoNat > 20 || m.t - a.finCarriere < 24);
}
// La fiche d’un retraité garde sa vie, pas ses décimales.
function archiverFiche(a) {
  a.archive = true; for (const o of [a.attr, a.plafond]) for (const k in o) o[k] = Math.round(o[k]);
  a.liens = Object.fromEntries(Object.entries(a.liens).filter(([, v]) => Math.abs(v) > 0.45)); a.dernieres = []; a.carriere = a.carriere.filter((c) => c.poids > 1);
  for (const k in a.perso) a.perso[k] = Math.round(a.perso[k] * 100) / 100; for (const k of ['lisse', 'epargne', 'fraicheur', 'notoLocale', 'notoNat']) a[k] = Math.round(a[k]);
}

// Une scène vivante fait naître des vocations, et attire ceux des villes voisines.
function accueillir(m, culture) {
  const jeunes = m.population.filter((s) => s.a < 2), envie = jeunes.reduce((s, x) => s + x.n * x.conn * x.int, 0) / jeunes.reduce((s, x) => s + x.n, 0), actifs = m.artistes.filter(enVille).length;
  let lambda = (A.arrivee.base + A.arrivee.culture * envie + A.arrivee.sceneOuverte * Math.min(12, m.marche.datesOuvertes) + A.arrivee.atelier * m.ecole) * Math.max(0.1, 1.15 - actifs / 60);
  while (lambda > 0 && chance(m, Math.min(1, lambda))) {
    const a = creerArtiste(m, { jeune: chance(m, 0.45) }); carriere(m, a, 'Écrit ses premières vannes, et les lit à voix haute dans sa cuisine.', 1);
    noter(m, 'artiste', `Un nouveau visage : ${a.nom}, ${age(m, a)} ans, ${a.metier}.`, 1, a.id); lambda -= 1;
  }
  if (chance(m, 0.04 * culture)) { const a = creerArtiste(m, { niveauMin: 48, potentielMin: 60, origine: choix(m, ['Strasbourg', 'Colmar', 'Belfort', 'Besançon', 'Bâle']) }); noter(m, 'artiste', `${a.nom} quitte ${a.origine} pour s’installer à Mulhouse, « là où ça se passe ».`, 2, a.id); }
}

// ---------- Contrat d’agent ----------
// Une mensualité contre une part des revenus extérieurs. On parie sur quelqu’un que la France ne connaît pas encore.
// Celui que la France connaît déjà sait ce qu’il rapporte : le bon contrat se signe avant.
const minimum = (m, a) => (CONTRATS.base + Math.max(0, niveau(a) - CONTRATS.seuil) * CONTRATS.niveau) * m.national.prix * (1.15 - a.lienJoueur * CONTRATS.lien);
export const exigence = (m, a, part = 0.15) => Math.round((minimum(m, a) + a.revenusExt * part * CONTRATS.garantie) / 10) * 10;
export function accepteContrat(m, a, org, { mensualite, part }) {
  if (a.contrat || !enVille(a)) return { ok: false, motif: 'n’est pas libre' };
  if (org.id === 'joueur' && a.lienJoueur < CONTRATS.lienMin) return { ok: false, motif: 'ne te connaît pas encore assez' };
  if (org.id === 'joueur' && seSouvient(a, 'promesse-trahie') && attachement(m, a) < -0.1) return { ok: false, motif: 'a déjà eu une promesse de toi, et s’en souvient' };
  if (part > CONTRATS.partMax) return { ok: false, motif: 'trouve ta commission trop gourmande' };
  const seuil = minimum(m, a) * (1 + (part - 0.15) * 2) * (1.2 - org.reputation / 250) + a.revenusExt * part * CONTRATS.garantie;
  return mensualite >= seuil ? { ok: true } : { ok: false, motif: `espérait plutôt ${Math.ceil(seuil / 10) * 10} € par mois` };
}
