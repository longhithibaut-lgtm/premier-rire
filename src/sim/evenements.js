// Les décisions que la vie impose. Le moteur est ici, avec les affaires de la ville ; les histoires d’artistes sont dans dilemmes.js.
// Un événement : { id, si(m) → contexte ou null, titre, texte, choix }. Un choix : { t, r, cout?, p?, e?, effet? }.
//   p : chance que cela tourne bien. r : la suite, ou [si cela marche, sinon]. e : effets simples. effet(c, ok) : le reste.
// Le dernier choix est toujours gratuit et prudent : c’est celui que l’on retient quand le joueur laisse filer.
import { chance, choix, borne } from './alea.js';
import { EVENEMENT as K, ECONOMIE as E } from './params.js';
import { niveau, enVille, trouver } from './artistes.js';
import { actifs } from './acteurs.js';
import { coutRenovation, auPrixDuJour, eur } from './economie.js';
import { auNom, majuscule } from './lieux.js';
import { enFrancais } from './chronique.js';
import { DILEMMES } from './dilemmes.js';
import { HISTOIRES } from './histoires-metiers.js';

const rival = (m) => actifs(m).sort((a, b) => b.notoriete - a.notoriete)[0];
const joue = (n) => (m) => (m.orgs.joueur.historique.length > n ? {} : null);

const VILLE = [
  { id: 'terrasses', titre: 'Terrasses fermées à 22 h', texte: 'La mairie veut fermer les terrasses à 22 h. Les bars te demandent de prendre position.', choix: [
    { t: 'Signer la pétition des bars', r: 'Les patrons te remercient. L’adjointe, elle, a lu ton nom.', e: { notoriete: 0.03, relation: -0.07 } },
    { t: 'Proposer une médiation', r: 'Compromis à 23 h. Tout le monde râle un peu, donc c’est équilibré.', e: { relation: 0.08 } },
    { t: 'Ne pas t’en mêler', r: 'Personne ne t’en veut. Personne ne te remarque.', e: {} }] },
  { id: 'fete', titre: 'La fête des Coteaux', texte: (c) => `Le quartier cherche une animation gratuite. Il faut avancer ${eur(auPrixDuJour(c.m, 120))}.`, choix: [
    { t: (c) => `Monter une scène ouverte (${eur(auPrixDuJour(c.m, 120))})`, cout: 120, r: 'Une gamine de douze ans vole la vedette à tout le monde. Le quartier en parle encore.', e: { culture: 0.022, quartier: 'coteaux', relation: 0.05 } },
    { t: 'Décliner poliment', r: 'Ils prendront un clown. Il paraît qu’il est triste.', e: {} }] },
  { id: 'polemique', si: joue(3), titre: 'Une vanne qui passe mal', texte: 'Une vidéo de ta dernière soirée tourne. Un élu s’indigne d’une blague sur le stationnement.', choix: [
    { t: 'Défendre la liberté de l’artiste', r: 'Le débat enfle. Tout le monde connaît maintenant ton nom.', e: { notoriete: 0.06, relation: -0.08, moral: 0.06 } },
    { t: 'Inviter l’élu à la prochaine', r: 'Il viendra. Il a même demandé à être « un peu chambré ».', e: { notoriete: 0.02, relation: 0.05 } },
    { t: 'Présenter des excuses', r: 'L’affaire est close. Tes artistes te trouvent un peu mou.', e: { relation: 0.03, moral: -0.08 } }] },
  { id: 'mecene', titre: 'Une brasserie veut te sponsoriser', texte: (c) => `${eur(auPrixDuJour(c.m, 600))}, en échange de son logo sur l’affiche. Et sur la scène. Et sur ton pull.`, choix: [
    { t: (c) => `Accepter les ${eur(auPrixDuJour(c.m, 600))}`, cout: -600, r: 'Le pull gratte. Le compte en banque respire. Le public, lui, a remarqué.', e: { reputation: -3 } },
    { t: 'Refuser', r: 'Tes artistes apprécient. Ton banquier, moins.', e: { moral: 0.04, reputation: 1 } }] },
  { id: 'budget', titre: 'Vote du budget culture', texte: 'Le conseil municipal hésite entre un rond-point et une ligne pour les arts vivants.', choix: [
    { t: 'Prendre la parole au conseil', r: 'Tu fais rire l’opposition et la majorité. Le rond-point attendra.', e: { relation: 0.1, budget: 0.12 } },
    { t: 'Mobiliser ton public', r: 'Ils sont venus. L’escalier de la mairie s’en souvient.', e: { notoriete: 0.03, budget: 0.18, relation: -0.05 } },
    { t: 'Laisser faire', r: 'Le rond-point aura une sculpture. C’est déjà ça.', e: { budget: -0.08 } }] },
  { id: 'lyceens', titre: 'Un club d’impro au lycée', texte: 'Des lycéens veulent monter un club d’impro et te demandent d’être leur parrain.', choix: [
    { t: 'Accepter, une heure par semaine prise sur la troupe', r: 'Ils jouent faux, fort et heureux. Le mercredi soir, tes artistes répètent devant une chaise vide. C’est la tienne.', e: { ecole: 0.18, relation: 0.03, moral: -0.06 }, effet: (c) => { c.m.tour.atelier = true; } },
    { t: (c) => `Leur payer un intervenant (${eur(auPrixDuJour(c.m, 150))})`, cout: 150, r: 'Il revient en disant que c’est lui qui a pris la leçon.', e: { ecole: 0.14 } },
    { t: 'Refuser, faute de temps', r: 'Ils ont dit qu’ils comprenaient. C’est ce qui fait mal.', e: {} }] },
  { id: 'voisins', si: (m) => (m.orgs.joueur.baux.length ? {} : null), titre: 'Les voisins du dessus', texte: 'Ils disent que ton public rit « jusqu’à des heures impossibles ». Une pétition circule dans l’escalier.', choix: [
    { t: (c) => `Isoler la salle (${eur(auPrixDuJour(c.m, 2000))})`, cout: 2000, r: 'Le calme revient. L’acoustique est même meilleure.', e: { reputation: 3, relation: 0.03 } },
    { t: (c) => `Les inviter à vie, douze places par soirée (${eur(auPrixDuJour(c.m, E.voisins))} par mois)`, r: 'Ils viennent tous les vendredis. Ce sont eux qui rient le plus fort. Ils ont aussi des cousins.', e: { notoriete: 0.015 }, effet: (c) => { c.o.voisins = true; } },
    { t: 'Ignorer la pétition', r: 'La mairie, elle, ne l’ignore pas.', e: { relation: -0.1 } }] },
  { id: 'pacte', si: (m) => (rival(m) ? { r: rival(m) } : null), titre: (c) => `Un café avec ${c.r.nom}`, texte: (c) => `${c.r.patron} propose de ne plus jouer les mêmes soirs. « On se partage la ville, pas le public. »`, choix: [
    { t: 'Accepter le partage', r: 'Vos publics se mélangent. Vous y gagnez tous les deux, mais surtout l’autre.', e: { culture: 0.006, rival: 0.05, notoriete: 0.02 } },
    { t: (c) => `Refuser et tapisser sa rue d’affiches (${eur(auPrixDuJour(c.m, 300))})`, cout: 300, r: (c) => `${c.r.patron} serre les dents. Toi aussi.`, e: { rival: -0.07, notoriete: 0.03 } },
    { t: 'Finir ton café et changer de sujet', r: 'Vous avez parlé du temps. Il va pleuvoir, vous êtes d’accord là-dessus.', e: {} }] },
  { id: 'captation', si: (m) => (m.national.numerique > 0.35 && m.orgs.joueur.historique.length > 5 ? {} : null), titre: 'Tout filmer ?', texte: (c) => `Une vidéaste propose de filmer chaque soirée et de publier les meilleurs extraits. ${eur(auPrixDuJour(c.m, 350))}.`, choix: [
    { t: (c) => `Accepter (${eur(auPrixDuJour(c.m, 350))})`, cout: 350, r: 'Trois extraits passent les 50 000 vues. Certains viennent de loin. Certains restent chez eux, du coup.', e: { notoriete: 0.05, visibilite: 5 } },
    { t: '« Le stand-up, ça se vit. »', r: 'Tes artistes testent leurs textes sans pression. Ils t’en remercient.', e: { moral: 0.06 } }] },
  { id: 'equipe', poids: 2, si: (m) => { const o = m.orgs.joueur; return o.baux.length && m.t - o.baux[0].depuis > 14 && (o.salaires ?? 1) < 1.9 ? {} : null; }, titre: 'Un gâteau, et des visages graves',
    texte: 'Ton équipe t’attend après la fermeture, avec un gâteau. C’est mauvais signe. « On a fait les comptes. Les tiens vont mieux que les nôtres. »', choix: [
      { t: 'Augmenter tout le monde de 12 %', r: 'La régisseuse a pleuré. Le barman a dit « enfin ». Le gâteau était bon.', e: { reputation: 2.5 }, effet: (c) => { c.o.salaires = Math.min(2, (c.o.salaires ?? 1) * 1.12); } },
      { t: (c) => `Une prime, tout de suite (${eur(auPrixDuJour(c.m, 1200))})`, cout: 1200, r: 'Ils acceptent. Ils ont aussi noté la date, pour l’an prochain.', e: { reputation: 0.5 } },
      { t: '« Pas cette année. »', p: (c) => 0.25 + c.o.reputation / 250, r: ['« Au moins, c’est clair. » On a mangé le gâteau debout. Personne n’est parti. Personne n’en a repris.', 'Le lendemain, la régisseuse a donné sa démission au dos d’un set de table. Le son grésille depuis.'], effet: (c, ok) => { if (!ok) appliquer(c.m, { reputation: -4, notoriete: -0.01 }, c); } },
      { t: 'Demander trois mois pour refaire les comptes', r: 'Ils acceptent, et entourent la date sur le calendrier. En rouge. Le gâteau repart dans sa boîte.', e: { reputation: -1 }, effet: (c) => { c.m.evenementsVus.equipe = c.m.t - K.repos + 3; } }] },
  { id: 'travaux', poids: 3, repos: 10, si: (m) => { const b = m.orgs.joueur.baux.find((x) => x.etat < 0.62); return b ? { x: { lieu: b.lieu, nom: b.nom ?? null, plein: coutRenovation(m, m.orgs.joueur, b.lieu) } } : null; }, titre: 'Le plafond a goutté sur la chute',
    texte: (c) => `${c.x.nom ? majuscule(auNom(c.x.nom)) : 'Au club'}, un fauteuil sur cinq grince, et il pleut un peu sur la troisième rangée. Un spectateur a ouvert son parapluie. On a cru à un numéro.`, choix: [
      { t: (c) => `Tout refaire (${eur(c.x.plein)})`, prix: (c) => c.x.plein, r: 'Trois semaines de poussière. La salle sent le neuf et le café. Les habitués font semblant de ne pas aimer.', e: { reputation: 2 }, effet: (c) => { const b = c.o.baux.find((x) => x.lieu === c.x.lieu); if (b) b.etat = 1; } },
      { t: (c) => `Un coup de peinture (${eur(c.x.plein * 0.3)})`, prix: (c) => Math.round(c.x.plein * 0.3), r: 'De loin et dans le noir, c’est impeccable.', e: {}, effet: (c) => { const b = c.o.baux.find((x) => x.lieu === c.x.lieu); if (b) b.etat = Math.min(1, b.etat + 0.15); } },
      { t: 'Tamiser la lumière', r: 'On ne voit plus les taches. On ne voit plus les marches non plus.', e: { reputation: -1 } }] },
];
export const EVENEMENTS = [...VILLE.map((e) => ({ ...e, genre: 'ville' })), ...DILEMMES.map((e) => ({ ...e, genre: 'artiste' })), ...HISTOIRES.map((e) => ({ genre: 'artiste', ...e }))];

// ---------- Contexte ----------
const pronoms = (a) => (a ? { il: a.femme ? 'elle' : 'il', Il: a.femme ? 'Elle' : 'Il', le: a.femme ? 'la' : 'le', lui: a.femme ? 'elle' : 'lui', un: a.femme ? 'une' : 'un', e: a.femme ? 'e' : '', prenom: a.nom.split(' ')[0] } : {});
function contexte(m, ev) {
  const a = trouver(m, ev.a) ?? null, b = trouver(m, ev.b) ?? null;
  return { m, o: m.orgs.joueur, a, b, A: pronoms(a), B: pronoms(b), r: m.orgs[ev.r] ?? null, x: ev.x ?? {} };
}
const lire = (t, c, ok) => (Array.isArray(t) ? lire(ok ? t[0] : t[1], c, ok) : typeof t === 'function' ? t(c, ok) : t), dit = (t, c, ok) => enFrancais(lire(t, c, ok));
const coutDe = (x, c) => (x.prix ? x.prix(c) : x.cout ? auPrixDuJour(c.m, x.cout) : 0);
const definition = (id) => EVENEMENTS.find((e) => e.id === id);

// ---------- Déroulement ----------
function poser(m, e, c) { m.evenementsVus[e.id] = m.t; m.tour.evenement = { id: e.id, a: c.a?.id ?? null, b: c.b?.id ?? null, r: c.r?.id ?? null, x: c.x ?? {} }; if (c.a) c.a.dernierDilemme = m.t; if (c.b) c.b.dernierDilemme = m.t; }
const possible = (m, e, suite = null) => (e.si ? e.si(m, suite) : {});

// Force un événement s’il est possible aujourd’hui. Sert aux suites, aux essais et à l’interface de mise au point.
export function declencher(m, id, suite = null) { const e = definition(id), c = e && possible(m, e, suite); if (!c) return false; poser(m, e, c); return true; }

export function tirerEvenement(m) {
  if (!m.orgs.joueur.historique.length && !m.spectacles.some((s) => s.org === 'joueur') && !m.festivals.some((f) => f.org === 'joueur')) return;
  // Ce qui était prévu passe avant ce qui arrive.
  const dues = m.suites.filter((s) => s.t <= m.t); m.suites = m.suites.filter((s) => s.t > m.t);
  for (const s of dues) if (!m.tour.evenement) declencher(m, s.id, s);
  if (m.tour.evenement || !chance(m, K.chance)) return;
  const pret = (e) => !e.suite && m.t - (m.evenementsVus[e.id] ?? -99) > (e.repos ?? (e.genre === 'ville' ? K.repos : K.reposDilemme));
  const tirer = (genre) => { const l = []; for (const e of EVENEMENTS) if (e.genre === genre && pret(e)) { const c = possible(m, e); if (c) for (let k = 0; k < (e.poids ?? 1); k++) l.push([e, c]); } return l.length ? choix(m, l) : null; };
  const premier = chance(m, K.partArtistes) ? 'artiste' : 'ville', t = tirer(premier) ?? tirer(premier === 'ville' ? 'artiste' : 'ville'); if (t) poser(m, ...t);
}
export const choixPrudent = (m) => definition(m.tour.evenement.id).choix.length - 1; // le dernier, toujours gratuit
export function evenementCourant(m) {
  const ev = m.tour.evenement; if (!ev) return null; const e = definition(ev.id), c = contexte(m, ev);
  return { id: ev.id, genre: e.genre, artistes: [ev.a, ev.b].filter(Boolean), titre: dit(e.titre, c), texte: dit(e.texte, c), choix: e.choix.map((x) => ({ t: dit(x.t, c), cout: coutDe(x, c) })) };
}
export function trancher(m, i) {
  const ev = m.tour.evenement; if (!ev) return { ok: false, motif: 'Rien à décider.' };
  const e = definition(ev.id), x = e.choix[i], c = contexte(m, ev); if (!x) return { ok: false, motif: 'Ce choix n’existe pas.' };
  const prix = coutDe(x, c); if (prix > 0 && c.o.tresorerie < prix) return { ok: false, motif: 'Pas assez d’argent.' };
  const reussi = x.p == null ? true : chance(m, borne(lire(x.p, c), 0.05, 0.95)), titre = dit(e.titre, c), texte = dit(x.r, c, reussi);
  if (prix) { c.o.tresorerie -= prix; m.tour.extras.push([titre, -prix]); }
  if (x.e) appliquer(m, x.e, c); x.effet?.(c, reussi);
  m.tour.evenement = null; return { ok: true, texte, reussi };
}
function appliquer(m, e, c) {
  const o = c.o, V = m.mairie;
  if (e.notoriete) o.notoriete = borne(o.notoriete + e.notoriete); if (e.reputation) o.reputation = borne(o.reputation + e.reputation, 0, 100);
  if (e.relation) V.relation = borne(V.relation + e.relation); if (e.budget) V.budget = borne(V.budget + e.budget, 0.5, 1.4); if (e.ecole) m.ecole = borne(m.ecole + e.ecole);
  if (e.culture) for (const s of m.population) if (!e.quartier || s.q === e.quartier) { s.conn = borne(s.conn + e.culture * 2 * (1 - s.conn)); s.int = borne(s.int + e.culture * (1 - s.int)); }
  if (e.moral || e.visibilite) for (const a of m.artistes) if (a.vu > 0 && enVille(a)) { a.moral = borne(a.moral + (e.moral ?? 0)); if (e.visibilite) a.notoNat = borne(a.notoNat + e.visibilite * a.image * (niveau(a) / 70), 0, 100); }
  if (e.rival && c.r) c.r.notoriete = borne(c.r.notoriete + e.rival);
}
