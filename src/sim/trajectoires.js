// Les destins : éclosions précoces ou tardives, feux de paille, paliers, trac, textes signature.
// Le joueur ne lit jamais le genre d’un destin. Il voit des passages, des niveaux qui stagnent, et il parie.
import { TRAJECTOIRES as T } from './params.js';
import { tire, entre, entier, chance, choix, pondere, borne } from './alea.js';
import { TEXTES } from './noms.js';
import { noter, carriere, annee } from './chronique.js';
import { souvenir } from './memoire.js';

export const TECH = ['ecriture', 'presence', 'rythme', 'impro', 'regularite'];
export const ac = (a, masculin, feminin) => (a.femme ? feminin : masculin);
const hausser = (a, v, plafond = 99) => { for (const k of TECH) a.attr[k] = borne(a.attr[k] + v, 5, Math.min(99, plafond)); };

// Donne un destin à un nouvel artiste. limite : plafond provisoire. apparent : ce que son potentiel laisse croire.
export function tirerDestin(m, a, niveau) {
  const genre = pondere(m, Object.keys(T.poids), Object.values(T.poids)), d = { genre, limite: null, elan: 1, finElan: null };
  if (genre === 'tardif') {
    const talent = Math.max(a.potentiel, Math.round(entre(m, ...T.tardif.talent))); for (const k of TECH) a.plafond[k] = Math.round(borne(a.plafond[k] + talent - a.potentiel, 25, 99));
    a.potentiel = talent; a.apparent = Math.round(entre(m, ...T.tardif.apparent)); Object.assign(d, { limite: T.tardif.palier + entre(m, -4, 3), elan: T.tardif.lenteur, passages: entier(m, ...T.tardif.passages) });
  }
  if (genre === 'precoce') { hausser(a, T.precoce.avance, a.potentiel); d.elan = T.precoce.elan; }
  if (genre === 'feu') { hausser(a, T.feu.avance, 72); a.apparent = Math.min(97, a.potentiel + T.feu.apparent); a.image = borne(a.image + 0.2); d.duree = entier(m, ...T.feu.duree); }
  if (genre === 'paliers') d.limite = niveau(a) + entre(m, ...T.paliers.hauteur);
  if (genre === 'trac') d.trac = entre(m, ...T.trac.depart);
  a.destin = d;
}
// Le plafond du moment, compétence par compétence.
export const plafondActuel = (a, k) => (a.destin.limite == null ? a.plafond[k] : Math.min(a.plafond[k], a.destin.limite + a.plafond[k] - a.potentiel));
export const elanActuel = (m, a) => (a.destin.finElan != null && m.t > a.destin.finElan ? 1 : a.destin.elan);

// Un trou de trac pendant un passage : points perdus, ou zéro.
export function prisDeTrac(m, a) { const x = a.destin.trac ?? 0; return x > 0 && chance(m, x * 0.55) ? Math.round(T.trac.effet * x) : 0; }

// Ce qu’un passage change : le trac qui recule, le texte que l’on réclame.
export function apresPassage(m, a, { qualite, lieu, dates }) {
  const d = a.destin;
  if (d.trac) {
    d.trac = borne(d.trac + (qualite >= 55 ? -T.trac.victoire : T.trac.defaite) * Math.min(2, dates), 0, 1);
    if (d.trac < T.trac.gueri) {
      d.trac = 0; d.gueri = m.t; d.elan = 1.8; d.finElan = m.t + 12; a.plafond.presence = Math.min(99, a.plafond.presence + 6); a.attr.presence = borne(a.attr.presence + T.trac.presence, 5, 99);
      carriere(m, a, `Ne vomit plus avant d’entrer en scène. ${ac(a, 'Il', 'Elle')} appelle ça « ${ac(a, 'être devenu serein', 'être devenue sereine')} ».`, 3); if (a.rencontre) noter(m, 'artiste', `${a.nom} n’a plus peur. Sur scène, ça change tout.`, 2, a.id);
    }
  }
  if (!a.signature && qualite >= T.signature.qualite && a.attr.ecriture >= T.signature.ecriture && chance(m, T.signature.chance * dates)) {
    const pris = new Set(m.artistes.flatMap((x) => x.signatures ?? [])), [sujets, suites] = TEXTES[a.style]; let titre, essais = 0; do titre = `${choix(m, sujets)} ${choix(m, suites)}`; while (pris.has(titre) && ++essais < 30);
    a.signature = { titre, t: m.t, force: Math.round(entre(m, 0.45, 1) * 100) / 100, lieu }; a.signatures = [...(a.signatures ?? []), a.signature.titre]; a.notoLocale = borne(a.notoLocale + T.signature.notoriete, 0, 100);
    carriere(m, a, `Joue « ${a.signature.titre} » pour la première fois. Ce sera son texte signature.`, 3); if (a.rencontre) noter(m, 'artiste', choix(m, [`« ${a.signature.titre} » : ${a.nom} tient son texte signature. On le lui réclame déjà.`, `Au bureau, à l’arrêt du tram, on se refait « ${a.signature.titre} ». C’est de ${a.nom}. C’est moins bien raconté.`, `${a.nom} a joué « ${a.signature.titre} ». Le barman a oublié d’encaisser.`]), 2, a.id);
  }
}
export const effetSignature = (a) => (a.signature ? a.signature.force * T.signature.effet : 0);

// Le mois passe sur un destin. repete : le joueur a travaillé avec l’artiste. entoure : il a joué avec bien meilleur que lui.
export function vivreDestin(m, a, { niveau, joue, repete }) {
  const d = a.destin, depuis = a.debut == null ? 0 : m.t - a.debut, n = niveau(a), suivi = a.rencontre;
  if (repete && d.trac) d.trac = Math.max(0.05, d.trac - T.trac.repetition);
  if (repete) d.repetitions = (d.repetitions ?? 0) + 1;
  if (a.signature) { a.signature.force *= T.signature.usure; if (a.signature.force < T.signature.fin) { carriere(m, a, `Ne joue plus « ${a.signature.titre} ». Le public, lui, le réclame encore.`, 2); a.signature = null; } }

  if (d.genre === 'tardif' && !d.declic && joue && depuis >= T.tardif.mois && a.passages >= d.passages
    && chance(m, T.tardif.chance + T.tardif.lien * a.lienJoueur + T.tardif.travail * a.perso.travail + (repete ? T.tardif.repetition : 0))) declic(m, a);
  if (d.genre === 'precoce' && a.debut != null && !d.fini && depuis >= T.precoce.duree) {
    d.fini = m.t; d.elan = T.precoce.ensuite; carriere(m, a, `Découvre la page blanche. Tout était venu très vite.`, 2); if (suivi && n > 55) noter(m, 'artiste', `${a.nom} n’écrit plus. « J’avais tout mis dans la première année. »`, 2, a.id);
  }
  if (d.genre === 'feu' && a.debut != null && !d.fini && depuis >= d.duree) {
    d.fini = m.t; a.apparent = null;
    if (chance(m, T.feu.sauvetage * Math.min(1, (d.repetitions ?? 0) / 4) + 0.12 + a.perso.travail * 0.15)) { d.elan = 1.3; d.finElan = m.t + 18; carriere(m, a, 'Jette tout son texte et recommence. Le second souffle.', 3); }
    else { d.limite = n - T.feu.chute; d.renouvellement = T.feu.renouvellement; a.moral = borne(a.moral - 0.22); carriere(m, a, 'La mode passe. On rit encore, mais par politesse.', 3); if (suivi) noter(m, 'artiste', `On s’arrachait ${a.nom} il y a un an. Hier soir, on entendait les glaçons.`, 2, a.id); }
  }
  if (d.genre === 'paliers' && joue && n > d.limite - 2.5 && d.limite < a.potentiel
    && chance(m, T.paliers.chance + (repete ? T.paliers.repetition : 0) + (a.entoure || a.mentor ? T.paliers.entourage : 0))) {
    d.limite = Math.min(a.potentiel, d.limite + entre(m, ...T.paliers.hauteur)); d.elan = 1.9; d.finElan = m.t + 9; a.moral = borne(a.moral + 0.08);
    carriere(m, a, 'Passe un cap. Le même texte, mais cette fois les gens se retournent vers leurs voisins.', 2); if (suivi && n > 45) noter(m, 'artiste', `${a.nom} a passé un cap. Tout le monde l’a vu, sauf ${ac(a, 'lui', 'elle')}.`, 1, a.id);
  }
  a.entoure = false;
}

// Le soir où tout s’aligne. Si le joueur a continué d’y croire, cela se saura.
export function declic(m, a, ailleurs = false) {
  const d = a.destin, mois = a.debut == null ? 0 : m.t - a.debut, cru = (a.croyance ?? 0) >= 8;
  Object.assign(d, { declic: m.t, limite: null, elan: T.tardif.elan, finElan: m.t + T.tardif.dureeElan }); hausser(a, entre(m, ...T.tardif.bond)); a.apparent = null; a.moral = borne(a.moral + 0.25); a.fraicheur = 100;
  if (ailleurs) return;
  carriere(m, a, `Le déclic. Après ${mois} mois de scènes tièdes, une salle entière se lève.`, 3);
  if (cru) souvenir(m, a, 'cru');
  if (a.rencontre) noter(m, 'artiste', choix(m, cru ? [`${mois} mois que tu programmes ${a.nom} et qu’on te demande pourquoi. Hier, la salle s’est levée. Plus personne ne demande.`, `« Depuis quand ${ac(a, 'il', 'elle')} est drôle ? » Depuis hier soir. Toi, tu attendais ${a.nom} depuis ${mois} mois.`, `${a.nom} a retourné la salle. Le barman t’a payé les dix euros d’un pari qui datait de ${annee(m.t - mois)}.`]
    : [`Personne n’attendait plus rien de ${a.nom}. Hier, la salle s’est levée.`, `${mois} mois que ${a.nom} jouait dans l’indifférence. Hier, on a refusé de ${ac(a, 'le', 'la')} laisser partir.`]), 3, a.id);
}
export { tire };
