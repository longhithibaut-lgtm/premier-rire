// La mémoire du jeu, à côté du monde : textes déjà lus, artistes suivis, promesses, refus. Elle part dans la sauvegarde.
import { de } from './francais.js';

const vierge = () => ({
  dejaVu: {}, // { rayon: [empreintes des textes déjà lus] }
  salle: [], // ce que la salle a déjà joué (répliques, incidents), complété par affichage/salle.js
  favoris: [], suivis: {}, // artistes suivis, et leur dernière situation connue
  promesses: [], // { type, id, lieu, avant }
  refus: {}, // { 'jouer:a4': mois du refus }
  fondateurs: [], membres: [], // prénoms de ceux qui ont rejoint l’association, et numéros des artistes parmi eux
  dernier: null, // les soirées du mois passé, pour que les passants en parlent
});
/** Une sauvegarde plus ancienne n’a pas tous les champs : on complète. */
export const completer = (memoire) => ({ ...vierge(), ...(memoire ?? {}) });

// ---------- Déjà vu ----------
const empreinte = (texte) => String(texte).slice(0, 28);
export const melanger = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
/** Tire un texte jamais lu. Quand tout a servi, on oublie la moitié la plus ancienne. */
export function piocher(memoire, rayon, liste) {
  let vus = memoire.dejaVu[rayon] ?? [];
  let libres = liste.filter((t) => !vus.includes(empreinte(t)));
  if (!libres.length) {
    vus = vus.slice(Math.ceil(vus.length / 2));
    libres = liste.filter((t) => !vus.includes(empreinte(t)));
  }
  const texte = melanger(libres.length ? libres : liste)[0];
  memoire.dejaVu[rayon] = [...vus, empreinte(texte)];
  return texte;
}

// ---------- Refus ----------
export const refuser = (memoire, quoi, id, t) => { memoire.refus[`${quoi}:${id}`] = t; };
export const aRefuse = (memoire, quoi, id, t) => memoire.refus[`${quoi}:${id}`] === t;
export const refusDefinitif = (memoire, quoi, id) => memoire.refus[`${quoi}:${id}`] === 'jamais';

// ---------- Promesses ----------
// Celles qui se font au détour d’une conversation. La dernière place d’une affiche, elle, est suivie par le moteur.
const PROMESSES = {
  troupe: { rappel: (a) => `Réunir au moins trois artistes autour ${de(a.nom)}`, tenue: (a) => `${a.nom} voulait une vraie troupe. C’est fait.`, trahie: (a) => `Tu avais promis une vraie troupe à ${a.nom}. L’affiche était bien vide.` },
  date: { rappel: (a) => `Trouver une date à ${a.nom}`, tenue: (a) => `${a.nom} a eu la date que tu avais promise.`, trahie: (a) => `${a.nom} attend toujours la date que tu avais promise.` },
};
export const rappelPromesse = (p, a) => PROMESSES[p.type].rappel(a);
export function promettre(memoire, promesse) {
  memoire.promesses = [...memoire.promesses.filter((p) => p.type !== promesse.type || p.id !== promesse.id), promesse];
}
/**
 * À la fin du mois, chaque promesse est tenue, trahie, ou encore en attente.
 * affiches : [{ lieu, plateau }] telles qu’elles ont été jouées. trouver : (id) => artiste.
 * Renvoie [{ artiste, tenue, texte }].
 */
export function solderPromesses(memoire, affiches, t, trouver) {
  const verdicts = [];
  memoire.promesses = memoire.promesses.filter((p) => {
    const a = trouver(p.id); if (!a) return false;
    const affiche = affiches.find((x) => x.lieu === p.lieu);
    let tenue;
    if (p.type === 'troupe') tenue = (affiche?.plateau.length ?? 0) >= 3 && affiche.plateau.includes(p.id);
    else tenue = affiches.some((x) => x.plateau.includes(p.id));
    if (!tenue && t < p.avant) return true;
    verdicts.push({ artiste: a, tenue, texte: PROMESSES[p.type][tenue ? 'tenue' : 'trahie'](a) });
    return false;
  });
  return verdicts;
}

// ---------- Artistes suivis ----------
const situation = (a) => ({ ville: a.ville, statut: a.statut, contrat: a.contrat?.org ?? null, moral: a.moral, sansScene: a.sansScene });
export const estSuivi = (memoire, id) => memoire.favoris.includes(id);
export function basculerSuivi(memoire, a) {
  if (estSuivi(memoire, a.id)) { memoire.favoris = memoire.favoris.filter((x) => x !== a.id); delete memoire.suivis[a.id]; return false; }
  memoire.favoris = [...memoire.favoris, a.id]; memoire.suivis[a.id] = situation(a); return true;
}
/** Ce qui est arrivé ce mois-ci (t) aux artistes suivis : leur carrière, puis les signes qui annoncent un départ. */
export function nouvellesDesSuivis(memoire, t, trouver) {
  const nouvelles = [];
  for (const id of memoire.favoris) {
    const a = trouver(id); if (!a) continue;
    const avant = memoire.suivis[id] ?? situation(a);
    for (const x of a.carriere) if (x.t === t) nouvelles.push({ id, nom: a.nom, texte: x.texte, fort: x.poids > 2 });
    if (a.moral < 0.35 && avant.moral >= 0.35) nouvelles.push({ id, nom: a.nom, texte: 'Le moral est au plus bas. Une heure de travail ensemble ou une bonne date y changerait quelque chose.', fort: true });
    if (a.sansScene === 3) nouvelles.push({ id, nom: a.nom, texte: 'Trois mois sans monter sur scène.', fort: false });
    if (a.contrat?.org === 'joueur' && a.contrat.fin - t === 3) nouvelles.push({ id, nom: a.nom, texte: 'Le contrat avec toi se termine dans trois mois.', fort: true });
    memoire.suivis[id] = situation(a);
  }
  return nouvelles;
}
