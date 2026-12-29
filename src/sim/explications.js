// Pourquoi ce soir-là ? Chaque cause se mesure : on refait le calcul sans elle, et l’on compare.
import { ARTISTES, LIEUX, MARCHE, OUVERTE, PRIX } from './params.js';
import { preparer, repartir } from './marche.js';
import { trouver, vedette } from './artistes.js';
import { confortReel } from './lieux.js';
import { borne, moyenne } from './alea.js';
import { moisCivil, MOIS, enFrancais } from './chronique.js';

// parle : la même cause, dite par quelqu’un qui était dans la salle. Seules les causes qui ont joué contre toi en ont besoin.
const trier = (l) => l.filter((c) => c && c.effet !== 0 && Number.isFinite(c.effet)).sort((a, b) => Math.abs(b.effet) - Math.abs(a.effet)).slice(0, 3);
// Prise une à une, chaque cause est juste ; ensemble, elles se recoupent et dépasseraient la salle. On ramène donc
// ce qui a joué pour à ce qui est venu (obtenu), et ce qui a joué contre à ce qui a manqué (manque), en gardant les proportions.
function accorder(l, obtenu, manque) {
  const choisis = trier(l), somme = (signe) => choisis.reduce((s, c) => s + (c.effet * signe > 0 && !c.dehors ? Math.abs(c.effet) : 0), 0), pour = somme(1), contre = somme(-1);
  return trier(choisis.map((c) => { const k = c.dehors ? 1 : c.effet > 0 ? Math.min(1, obtenu / pour) : Math.min(1, manque / contre); const effet = Math.trunc(c.effet * k); return { texte: enFrancais(c.texte), effet, ...(effet < 0 && c.parle ? { parle: enFrancais(c.parle) } : {}) }; }));
}
const accord = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

const retombe = (nom, n) => [`Pendant ${nom}, j’ai beaucoup regardé mes chaussures. Elles vont bien.`, `${nom} ? C’est là que j’ai fini mon verre. Lentement.`, `${nom} a dit « et là, vous allez rire ». J’ai attendu.`, `Au moment de ${nom}, ma voisine m’a demandé l’heure. On a eu une bonne conversation.`, `${nom}, j’ai ri à la fin. À la toute fin. Quand c’était la fin.`][n % 5];

// ---------- La satisfaction ----------
const bruitStable = (m, r) => ((r.total * 7919 + m.t * 104729) % 1000) / 1000; // le même soir donne toujours la même humeur
export const tousPassages = (r) => [...r.passages, ...(r.suite ?? [])];
// Satisfaction avant arrondi. « sans » retire un élément du calcul, pour en mesurer l’effet.
function note(m, org, r, bonus, sans = {}) {
  const l = tousPassages(r), ouverte = r.prog.format === 'ouverte'; let q = l.map((p) => p.qualite); if (sans.meilleur && q.length > 1) q.splice(q.indexOf(Math.max(...q)), 1); if (sans.pire && q.length > 1) q.splice(q.indexOf(Math.min(...q)), 1);
  const salle = sans.salle ? 0 : r.remplissage - 0.5; if (sans.salle) q = q.map((x) => x - (r.remplissage - 0.5) * ARTISTES.qualite.salle);
  const c = sans.debutants ? 1 : ouverte ? Math.min(0.95, r.tenu ?? 0.6) : r.att.couverture, creux = OUVERTE.base + salle * 12 + (bruitStable(m, r) - 0.5) * 10;
  const plateau = q.length ? moyenne(q) * 0.68 + Math.max(...q) * 0.32 - (l.length < 3 && !l[0]?.invite && !r.prog.solo ? (3 - l.length) * 5 : 0) : creux;
  if (sans.rodage && r.prog.solo) q = q.map((x) => x + (r.prog.solo.repere - r.prog.solo.niveau) * ARTISTES.qualite.niveau);
  const prix = sans.prix ? 0 : r.prog.prix === 0 ? PRIX.gratuit : -Math.min(30, Math.max(0, r.prog.prix - r.juste) / m.national.prix * PRIX.deception);
  return borne(plateau * c + creux * (1 - c) + (sans.direct ? 0 : bonus) + (sans.confort ? 0 : (confortReel(org, r.prog.lieu) - 0.5) * 8) + prix - (ouverte && !sans.usure ? OUVERTE.satisfactionUsure * m.usureOuverte : 0), 3, 99);
}
export const satisfaction = (m, org, r, bonus = 0) => Math.round(note(m, org, r, bonus));

function pourquoiOnARi(m, org, r, bonus) {
  if (r.annule) return [];
  const base = note(m, org, r, bonus), ecart = (sans) => Math.round(base - note(m, org, r, bonus, sans)), l = tousPassages(r), nomDe = (p) => p.nom ?? trouver(m, p.id)?.nom ?? 'Quelqu’un', tri = [...l].sort((a, b) => b.qualite - a.qualite), trac = l.find((p) => p.trac), c = r.prog.format === 'ouverte' ? r.tenu ?? 0.6 : r.att.couverture;
  return accorder([
    tri.length > 1 && { texte: `${nomDe(tri[0])} a emporté la salle (${tri[0].qualite} sur 100).`, effet: ecart({ meilleur: true }) },
    tri.length > 1 && { texte: trac && trac === tri.at(-1) ? `${nomDe(trac)} a eu un trou, en plein milieu.` : `Le passage de ${nomDe(tri.at(-1))} est retombé (${tri.at(-1).qualite} sur 100).`, parle: trac && trac === tri.at(-1) ? `${nomDe(trac)} s’est arrêté${trouver(m, trac.id)?.femme ? 'e' : ''} en plein milieu. On a tous cessé de respirer.` : retombe(nomDe(tri.at(-1)), r.total + m.t), effet: ecart({ pire: true }) },
    r.prog.solo && { texte: r.prog.solo.niveau < r.prog.solo.repere ? 'Le spectacle est encore vert : deux longueurs, et une fin qui cherche la sortie.' : 'Une heure rodée : chaque silence est à sa place.', parle: 'Une heure, c’est long. Il y a eu deux fins, et j’ai applaudi à la première.', effet: ecart({ rodage: true }) },
    { texte: r.remplissage >= 0.5 ? 'Une salle pleine rit plus fort.' : 'Les chaises vides s’entendaient.', parle: 'On était si peu que j’entendais mon propre rire. Ça coupe l’envie.', effet: ecart({ salle: true }) },
    { texte: bonus > 0 ? 'Ce qui s’est passé en direct a retourné la soirée.' : 'Ce qui s’est passé en direct a plombé la soirée.', parle: 'Il y a eu ce moment, là… On ne savait plus où regarder.', effet: ecart({ direct: true }) },
    { texte: r.prog.prix === 0 ? 'L’entrée était libre, on pardonne beaucoup.' : `À ${r.prog.prix} €, on attendait mieux.`, parle: `Pour ${r.prog.prix} €, j’espérais au moins avoir mal aux joues.`, effet: ecart({ prix: true }) },
    c < 0.95 && { texte: r.prog.format === 'ouverte' ? 'Pas assez d’amateurs inscrits, il y a eu des blancs.' : `${Math.round((1 - c) * 100)} % des passages tenus par des débutants, faute d’artistes.`, parle: r.prog.format === 'ouverte' ? 'Il y a eu des blancs. Quelqu’un a demandé si c’était fini. Ce n’était pas fini.' : 'Certains montaient sur scène pour la première fois. Cela se voyait aux genoux.', effet: ecart({ debutants: true }) },
    r.prog.format === 'ouverte' && { texte: 'Toujours les mêmes amateurs, toujours les mêmes textes.', parle: 'La moitié des vannes, je les connaissais. J’aurais pu souffler.', effet: ecart({ usure: true }) },
    { texte: confortReel(org, r.prog.lieu) >= 0.5 ? 'La salle est agréable, et cela compte.' : 'On est mal assis, et cela compte.', parle: 'Ma chaise avait un avis sur ma colonne vertébrale.', effet: ecart({ confort: true }) },
  ], r.satisfaction, 100 - r.satisfaction);
}

// ---------- Le public ----------
function pourquoiOnEstVenu(m, org, r) {
  const prog = r.prog, dates = prog.dates, places = LIEUX[prog.lieu].places, com = m.tour.com;
  const autres = Object.values(m.orgs).filter((o) => !o.ferme).flatMap((o) => o.programmes.filter((p) => o.id !== org.id || p.lieu !== prog.lieu).map((p) => preparer(m, { org: o, prog: p })));
  const parSoir = (p = {}, { neutre = null, rivaux = autres, options = {}, monde = m } = {}) => { const x = repartir(monde, [{ org, prog: { ...prog, com, att: r.att, ...p }, neutre }, ...rivaux], { bruit: false, ...options })[0]; return Math.min(x.demande, places * dates) / dates; };
  if (m.national.fermeture > 0) { const ouvert = parSoir({}, { monde: { ...m, national: { ...m.national, fermeture: 0 } } }); return trier([{ texte: 'Toutes les salles du pays sont fermées.', effet: -Math.round(ouvert) }]); }
  const base = parSoir(), ecart = (p, o) => Math.round(base - parSoir(p, o)), tete = [...prog.plateau].map((id) => trouver(m, id)).filter(Boolean).sort((a, b) => vedette(b) - vedette(a))[0], rival = autres.length ? [...m.tour.resultats].filter((x) => x.org !== org.id).sort((a, b) => b.total - a.total)[0] : null, saison = MARCHE.saison[moisCivil(m.t)];
  const l = [
    com.nbAffiches > 0 && { texte: `${accord(com.nbAffiches, 'affiche')} : on savait que tu jouais.`, effet: ecart({ com: { ...com, affiches: {}, nbAffiches: 0 } }) },
    com.nbTracts > 0 && { texte: 'Les passants que tu as fait rire sont venus, et pas seuls.', effet: ecart({ com: { ...com, tracts: {}, nbTracts: 0 } }) },
    com.radio && { texte: 'On t’a entendu à la radio.', effet: ecart({ com: { ...com, radio: false } }) },
    com.presse > 0 && { texte: 'L’article du Petit Klapper a amené des curieux.', effet: ecart({ com: { ...com, presse: 0 } }) },
    prog.prix > 0 ? { texte: prog.prix > r.juste * 1.2 ? `${prog.prix} €, c’est cher pour cette affiche. On en attendait plutôt ${Math.max(1, Math.round(r.juste))}.` : `À ${prog.prix} € l’entrée, certains ont hésité.`, parle: prog.prix > r.juste * 1.2 ? `${prog.prix} € ! Mes amis ont regardé le prix, puis la télé.` : 'Mes amis ont hésité à cause du prix. Ils hésitent encore.', effet: ecart({ prix: 0 }) } : { texte: 'L’entrée libre a attiré des curieux.', effet: ecart({ prix: Math.max(1, Math.round(r.juste)) }) },
    prog.format !== 'ouverte' && (r.att.vedette > 0.1 && tete ? { texte: `${tete.nom} attire du monde sur son nom.`, effet: ecart({ att: { ...r.att, vedette: 0 } }) } : { texte: 'Aucun nom de l’affiche n’est encore connu en ville.', parle: 'J’ai lu l’affiche à voix haute au bureau. Personne ne connaissait un seul nom.', effet: ecart({ att: { ...r.att, vedette: 0.25 } }) }),
    { texte: org.reputation >= 50 ? 'On sait que tes soirées sont bonnes.' : 'On se méfie encore de la qualité de tes soirées.', parle: 'Mes collègues m’ont dit : « Vas-y d’abord, tu nous raconteras. »', effet: ecart({}, { neutre: { reputation: 50 } }) },
    org.notoriete < 0.15 ? { texte: 'Presque personne ne connaît encore ton nom.', parle: 'Sans ma voisine, je n’aurais jamais su que ça existait. Et ma voisine l’a su par erreur.', effet: ecart({}, { neutre: { notoriete: 0.3 } }) } : { texte: 'Ton nom circule en ville.', effet: ecart({}, { neutre: { notoriete: 0.05 } }) },
    rival && { texte: `Les autres scènes t’ont pris du public, surtout ${m.orgs[rival.org]?.nom ?? 'la plus proche'}.`, parle: `Mes amis avaient déjà des places ailleurs. ${m.orgs[rival.org]?.nom ?? 'Une autre scène'}, je crois.`, effet: ecart({}, { rivaux: [] }) },
    { texte: 'Les habitués sont déjà beaucoup sortis ces derniers mois.', parle: 'On sort beaucoup, en ce moment. Mon canapé commence à se vexer.', effet: ecart({}, { options: { reposes: true } }) },
    prog.format === 'ouverte' && { texte: 'On revoit toujours les mêmes amateurs, le public se lasse.', parle: 'Ce sont toujours les mêmes qui montent sur scène, non ? Je pourrais leur souhaiter leur anniversaire.', effet: ecart({}, { monde: { ...m, usureOuverte: 0 } }) },
    { texte: MARCHE.jour[prog.jour][1] >= 0.2 ? `Le ${prog.jour}, on sort.` : `Le ${prog.jour}, on sort moins.`, parle: `Un ${prog.jour}… Le lendemain, mon réveil n’a pas ri.`, effet: ecart({}, { neutre: { jour: true } }) },
    Math.abs(saison - 1) > 0.04 && { texte: saison < 1 ? `En ${MOIS[moisCivil(m.t)]}, la ville est ailleurs.` : `En ${MOIS[moisCivil(m.t)]}, on cherche un endroit chauffé où rire.`, parle: `En ${MOIS[moisCivil(m.t)]}, j’ai appelé six amis. J’ai eu cinq répondeurs.`, effet: ecart({}, { options: { saison: 1 } }) },
    r.refuses > dates && { texte: `La salle était trop petite : ${accord(r.refuses, 'personne')} à la porte.`, parle: 'Mon beau-frère est resté dehors : complet. Il m’en parle encore.', effet: -Math.min(places, Math.round(r.refuses / dates)), dehors: true }, // ceux-là n’ont pas manqué aux chaises
  ];
  // Un texte positif ne doit jamais accompagner un effet négatif, ni l’inverse : on écarte les effets contraires à leur phrase.
  const signe = { 'On sait que': 1, 'On se méfie': -1, 'Aucun nom': -1, 'Presque personne': -1, 'Ton nom circule': 1, 'L’entrée libre': 1, 'Les autres scènes': -1 };
  return accorder(l.map((c) => { if (!c) return null; const s = Object.entries(signe).find(([k]) => c.texte.startsWith(k))?.[1]; return s && Math.sign(c.effet) !== s ? null : c; }).map((c) => (c && /, on sort\.$/.test(c.texte) && c.effet < 0 ? { ...c, texte: c.texte.replace('on sort.', 'on sort moins.') } : c && /on sort moins\.$/.test(c.texte) && c.effet > 0 ? { ...c, texte: c.texte.replace('on sort moins.', 'on sort.') } : c)), r.parDate, places - r.parDate);
}
export const expliquer = (m, org, r, bonus) => ({ venue: pourquoiOnEstVenu(m, org, r), rire: pourquoiOnARi(m, org, r, bonus) });
