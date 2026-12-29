// Les rencontres dans la rue : passants et artistes. Personne ne dit oui d’office, et chacun laisse voir pourquoi.
import * as S from '../sim/moteur.js';
import { STYLES, MARCHE } from '../sim/params.js';
import { ECHECS, GOUTS, REUSSITES } from './textes.js';
import * as T from './propos.js';
import { annoncer, dire, esc, euros, formulaire } from './ui.js';
import { aRefuse, melanger, piocher, promettre, refuser, refusDefinitif } from './memoire.js';
import { nomLieu, promettreLaFin, rapprocher } from './acces.js';
import { accord, au, contracter, minuscule, pluriel } from './francais.js';
import { parlerDuSpectacle, proposerSpectacle } from './spectacles.js';
import * as son from '../affichage/son.js';
const { art, pop, commandes: C } = S;

const moi = (J) => J.m.orgs.joueur;
const enFondation = (J) => moi(J).statut !== 'association' && J.m.joueur.membres < 6;
const QUARTIERS = { centre: 'du centre', fonderie: 'de la Fonderie', coteaux: 'des Coteaux', dornach: 'de Dornach', rebberg: 'du Rebberg', bourtzwiller: 'de Bourtzwiller' };

// ---------- Passants ----------
/** Qui croise-t-on ce mois-ci ? Surtout des gens ordinaires, et quelques rencontres qui se jouent autrement. */
export function distribuerPassants(J, n) {
  const venus = (J.memo.dernier?.soirees ?? []).some((x) => x.total > 0), inconnus = J.m.artistes.some((a) => !a.rencontre && art.joignable(a, moi(J)));
  const l = ['defi', 'commercant', 'commercant', 'presse', 'presse', 'presse', ...(inconnus ? ['indic', 'indic'] : []), ...(venus ? ['spectateur', 'spectateur', 'spectateur'] : [])];
  while (l.length < n) l.push('ordinaire');
  return melanger(l.slice(0, n));
}
const portrait = (p, signe) => `${p.a === 3 ? 'L’âge de la retraite' : T.AGE_PASSANT[p.a].replace('la ', 'La ')}, vient ${QUARTIERS[p.q]}. ${signe}`;
function choisirVannes(J, bon, combien) {
  const styles = melanger([bon, ...melanger(STYLES.filter((x) => x !== bon)).slice(0, combien - 1)]);
  return styles.map((style) => ({ style, t: piocher(J.memo, `vanne-${style}`, GOUTS[style].vannes) }));
}
/** On parlera de toi dans son quartier et parmi les gens de son âge. */
const faireParler = (J, p, fois = 1) => { for (let i = 0; i < fois; i++) C.communiquer(J.m, 'tract', { q: p.q, a: p.a }); };
function echec(J, p) { son.echec(); return dire(p.prenom, `« ${piocher(J.memo, 'echec', ECHECS)} »\n\nCette personne aime plutôt ${GOUTS[p.gout].nom}.`, ['Encaisser']); }
function rejoindre(J, prenom, id = null) {
  C.rallier(J.m); J.memo.fondateurs = [...J.memo.fondateurs, prenom]; if (id) J.memo.membres = [...J.memo.membres, id];
  son.succes(); annoncer(`${prenom} rejoint l’aventure (${J.m.joueur.membres} sur 6)`, 'plus'); if (J.m.joueur.membres === 6) annoncer('Vous êtes sept. Direction le tribunal !', 'plus');
}
async function apresLeRire(J, p) {
  son.rire(0.5, 6); p.rit = 1.6; faireParler(J, p); const rire = `« ${piocher(J.memo, 'reussite', REUSSITES)} »`;
  if (!enFondation(J)) { await dire(p.prenom, rire, [moi(J).programmes.length ? 'Lui donner la date' : 'Lui dire que ça arrive bientôt']); annoncer(`On parlera de toi du côté ${QUARTIERS[p.q]}`, 'plus'); return; }
  const k = await dire(p.prenom, `${rire}\n\nLe rire est là. Tu pourrais lui parler de ton association.`, [{ t: 'Lui proposer de la fonder avec toi', note: `${J.m.joueur.membres + 1} sur 6` }, { t: 'Lui parler seulement des soirées' }], { indice: p.signe });
  if (k === 1) return void annoncer(`On parlera de toi du côté ${QUARTIERS[p.q]}`, 'plus');
  if (!p.engage) return void await dire(p.prenom, piocher(J.memo, 'fondation-non', T.FONDATION.non), ['Tant pis, merci quand même']);
  rejoindre(J, p.prenom); await dire(p.prenom, piocher(J.memo, 'fondation-oui', T.FONDATION.oui), ['Bienvenue']);
}
/** Ce que pense vraiment son groupe d’habitants : prix, soir, curiosité. Chaque réponse sort du moteur. */
function opinion(J, p) {
  const h = J.m.population.find((x) => x.q === p.q && x.a === p.a && x.r === p.r) ?? J.m.population[0], prix = Math.max(3, Math.round(pop.budget(J.m, h) * 0.3)), jour = Object.keys(MARCHE.jour).sort((x, y) => MARCHE.jour[y][p.a] - MARCHE.jour[x][p.a])[0];
  const savoir = h.conn < 0.3 ? 'Le stand-up ? On reste debout, c’est ça ?' : h.int < 0.18 ? 'Je vois ce que c’est. Je n’ai jamais pensé à y aller.' : 'J’irais bien, oui.';
  return `« ${savoir} Le ${jour}, à la rigueur, si c’est moins de ${euros(prix)}. Et ce qui me fait rire, moi, c’est ${GOUTS[p.gout].nom}. »`;
}
const RENCONTRES = {
  async ordinaire(J, p) {
    p.signe = portrait(p, piocher(J.memo, p.engage ? 'engage' : 'reserve', p.engage ? T.ENGAGE : T.RESERVE));
    const vannes = choisirVannes(J, p.gout, 3); let texte = `« ${piocher(J.memo, `accroche-${p.gout}`, GOUTS[p.gout].accroches)} »\n\nQuelle vanne tentes-tu ?`, demande = false;
    for (;;) {
      const i = await dire(p.prenom, texte, [...vannes.map((v) => ({ t: v.t, note: '10 min' })), { t: 'Demander ce qui donne envie de sortir', note: '5 min', off: demande ? 'Déjà demandé' : null }, 'Souhaiter une bonne journée'], { indice: p.signe });
      if (i === 4) return; if (i === 3) { demande = true; J.passer(5); texte = `${opinion(J, p)}\n\nTu peux encore tenter une vanne.`; continue; }
      J.passer(10); return vannes[i].style === p.gout ? apresLeRire(J, p) : echec(J, p);
    }
  },
  async presse(J, p) {
    p.signe = portrait(p, piocher(J.memo, 'presse', T.PRESSE)); const vannes = choisirVannes(J, p.gout, 2);
    const i = await dire(p.prenom, `« ${piocher(J.memo, `accroche-${p.gout}`, GOUTS[p.gout].accroches)} »\n\nTu as le temps d’une seule phrase.`, [...vannes.map((v) => ({ t: v.t, note: '5 min' })), 'S’écarter'], { indice: p.signe });
    if (i === 2) return; J.passer(5); return vannes[i].style === p.gout ? apresLeRire(J, p) : echec(J, p);
  },
  async defi(J, p) {
    p.signe = portrait(p, 'Les bras croisés, le menton haut.');
    if ((await dire(p.prenom, piocher(J.memo, 'defi', T.DEFI), [{ t: 'Relever le défi', note: '15 min' }, 'Passer son chemin'], { indice: p.signe })) === 1) return;
    J.passer(15);
    for (let essai = 1; essai <= 2; essai++) {
      const vannes = choisirVannes(J, p.gout, 3), i = await dire(p.prenom, `« ${piocher(J.memo, `accroche-${p.gout}`, GOUTS[p.gout].accroches)} »\n\n${essai === 1 ? 'Premier essai.' : 'Dernier essai. Toute la rue regarde.'}`, vannes.map((v) => v.t), { indice: p.signe });
      if (vannes[i].style !== p.gout) { son.echec(); if (essai === 1) await dire(p.prenom, 'Rien. Un sourcil, peut-être.', ['Se reprendre']); continue; }
      son.rire(0.9, 20); p.rit = 2.5; faireParler(J, p, 3); await dire(p.prenom, piocher(J.memo, 'defi-gagne', T.DEFI_GAGNE), ['Saluer la foule']); annoncer(`Toute la rue a vu ça. On en parle du côté ${QUARTIERS[p.q]}.`, 'plus');
      if (enFondation(J)) rejoindre(J, p.prenom); return;
    }
    await dire(p.prenom, `${piocher(J.memo, 'defi-perdu', T.DEFI_PERDU)}\n\nC’était ${GOUTS[p.gout].nom} qu’il fallait tenter.`, ['S’incliner']);
  },
  async indic(J, p) {
    const inconnus = J.artistesDuJour().filter((x) => !x.a.rencontre); if (!inconnus.length) return RENCONTRES.ordinaire(J, p);
    if ((await dire(p.prenom, piocher(J.memo, 'indic', T.INDIC), [{ t: 'Demander où trouver cette personne', note: '5 min' }, 'Souhaiter une bonne journée'], { indice: portrait(p, 'Parle bas, comme pour un secret.') })) === 1) return;
    const { a, ou } = melanger(inconnus)[0]; J.passer(5); J.jour.piste = { id: a.id, de: p.prenom };
    await dire(p.prenom, `« ${accord(a.femme, 'Un', 'Une')} ${a.metier}, ${art.age(J.m, a)} ans. Aujourd’hui, c’est ${ou}. Dites que vous venez de ma part. Non, ne le dites pas. »`, ['Suivre la piste']); annoncer('Une piste est marquée sur ton plan', 'plus');
  },
  async commercant(J, p) {
    const pret = moi(J).programmes.length > 0, i = await dire(p.prenom, piocher(J.memo, 'commercant', T.COMMERCANT), [{ t: 'Lui laisser une affiche', note: 'gratuit, 5 min', off: pret ? null : 'Tu n’as aucune date à annoncer' }, pret ? 'Garder tes affiches' : 'Promettre de repasser'], { indice: portrait(p, 'Un tablier, un trousseau de clés, tout son temps.') });
    if (i === 1) { p.vu = pret; return; }
    J.passer(5); C.communiquer(J.m, 'affiche', p.q); son.colle(); annoncer(`Ton affiche est en vitrine du côté ${QUARTIERS[p.q]}`, 'plus');
  },
  async spectateur(J, p) {
    const x = melanger((J.memo.dernier?.soirees ?? []).filter((y) => y.total > 0))[0]; if (!x) return RENCONTRES.ordinaire(J, p);
    const avis = x.satisfaction >= 62 ? 'bon' : x.satisfaction >= 45 ? 'moyen' : 'rate', pret = moi(J).programmes.length > 0; let texte = piocher(J.memo, `spectateur-${avis}`, T.SPECTATEUR[avis]), demande = false;
    for (;;) {
      const i = await dire(p.prenom, texte, [{ t: 'Demander ce qui a manqué', note: '5 min', off: demande ? 'Déjà demandé' : null }, { t: 'Demander de revenir avec des amis', note: '5 min', off: pret ? null : 'Tu n’as aucune date à annoncer' }, 'Remercier'], { indice: portrait(p, `Est ${accord(p.femme, 'venu')} te voir ${au(nomLieu(J.m, x.lieu))} le mois dernier.`) });
      if (i === 2) return; J.passer(5);
      if (i === 1) { faireParler(J, p, x.satisfaction >= 45 ? 2 : 1); annoncer('Des amis viendront, c’est promis', 'plus'); return; }
      demande = true; const pire = [...(x.causes?.venue ?? []), ...(x.causes?.rire ?? [])].filter((c) => c.effet < 0).sort((a, b) => a.effet - b.effet)[0];
      texte = pire ? `« Franchement ? ${pire.parle ?? contracter(pire.texte)} »` : piocher(J.memo, 'spectateur-rien', T.SPECTATEUR.rien);
    }
  },
};
export async function passant(J, p) { p.vu = true; await (RENCONTRES[p.genre] ?? RENCONTRES.ordinaire)(J, p); }

// ---------- Artistes ----------
/** Ce que l’on remarque chez les artistes concernés par une décision : leur humeur et leur caractère. */
export const humeurs = (J, ids = []) => ids.map((id) => humeurDe(J, art.trouver(J.m, id))).filter(Boolean).join('\n') || null;
function humeurDe(J, a) {
  if (!a) return null;
  const moral = a.moral < 0.35 ? 'Le moral est au plus bas.' : a.moral > 0.75 ? 'En pleine forme.' : '', lien = a.lienJoueur > 0.6 ? 'Tu comptes beaucoup pour cette personne.' : a.lienJoueur < 0.2 ? 'Vous vous connaissez encore peu.' : '';
  return [`${a.nom} : ${minuscule(T.CARACTERES[T.caractere(a)].indices[(J.m.t + parseInt(a.id.slice(1), 10)) % 3])}`, moral, lien].filter(Boolean).join(' ');
}
// Un hasard qui reste le même toute la journée : recharger la partie ne change pas la réponse.
const sort = (a, t) => { const x = Math.sin(parseInt(a.id.slice(1), 10) * 127.1 + t * 311.7) * 43758.5453; return x - Math.floor(x); };
function conversation(J, a) {
  const C1 = T.CONVERSATION, rayon = a.moral < 0.35 ? 'moralBas' : a.fraicheur < 40 ? 'texteUse' : a.sansScene >= 3 && a.passages ? 'sansScene' : a.notoNat > 40 ? 'connu' : a.lienJoueur > 0.55 && Math.random() < 0.6 ? 'complice' : 'ordinaire';
  return piocher(J.memo, `conversation-${rayon}`, C1[rayon]);
}
const indiceDe = (J, a) => piocher(J.memo, `indice-${a.id}`, T.CARACTERES[T.caractere(a)].indices);

export async function artiste(J, a) {
  const m = J.m, indice = indiceDe(J, a); let texte = a.rencontre ? conversation(J, a) : `« ${a.bio} »`;
  if (!a.rencontre) { C.rencontrer(m, a.id); J.passer(10); annoncer(`${a.nom} est dans ton carnet`, 'plus'); if (J.jour.piste?.id === a.id) { J.jour.piste = null; rapprocher(m, a, 0.04); } }
  for (;;) {
    const choix = propositions(J, a), [bas, haut] = art.potentielEstime(a);
    const portraitArtiste = `${art.age(m, a)} ans, ${a.metier}. Humour ${a.style}. Niveau ${Math.round(art.niveau(a))}, potentiel estimé entre ${bas} et ${haut}.`;
    const [, act, lieu] = choix[await dire(a.nom, `${portraitArtiste}\n\n${texte}`, choix.map((x) => x[0]), { indice })];
    if (act === 'fonder') texte = await proposerAssociation(J, a, indice) ?? texte;
    else if (act === 'inviter') { texte = (await negocier(J, a, lieu, indice)).texte; }
    else if (act === 'repeter') { const r = travailler(J, a); texte = r ?? texte; }
    else if (act === 'spectacle') texte = await proposerSpectacle(J, a) ?? texte; else if (act === 'leur-spectacle') await parlerDuSpectacle(J, a);
    else if (act === 'contrat') texte = await contrat(J, a) ?? texte; else return;
  }
}
function propositions(J, a) {
  const m = J.m, o = moi(J), l = [], programmes = o.programmes.filter((p) => p.format !== 'ouverte' && !p.spectacle), libres = programmes.filter((p) => !p.plateau.includes(a.id));
  if (enFondation(J) && !J.memo.membres.includes(a.id)) l.push([{ t: 'Proposer de fonder l’association avec toi', note: `${m.joueur.membres + 1} sur 6`, off: refusDefinitif(J.memo, 'asso', a.id) ? 'Ne changera pas d’avis' : aRefuse(J.memo, 'asso', a.id, m.t) ? 'A dit non pour ce mois-ci' : null }, 'fonder']);
  for (const p of libres.slice(0, 2)) l.push([{ t: `Inviter à jouer ${au(nomLieu(m, p.lieu))}`, note: `${euros(art.cachet(m, a, o))} par date`, off: aRefuse(J.memo, 'jouer', a.id, m.t) ? 'A dit non pour ce mois-ci' : null }, 'inviter', p.lieu]);
  if (!programmes.length) l.push([{ t: 'Proposer une date', off: 'Réserve d’abord une salle' }]); else if (!libres.length) l.push([{ t: 'Proposer une date', off: 'Déjà à l’affiche' }]);
  l.push([{ t: 'Travailler son texte ensemble', note: '60 min', off: m.tour.repetitions?.includes(a.id) ? 'Déjà fait ce mois-ci' : null }, 'repeter']);
  const x = S.spectacles.spectacleDe(m, a); if (x?.org === 'joueur') l.push([{ t: `Parler de « ${x.titre} »` }, 'leur-spectacle']);
  else if (!x && a.passages && a.vu >= 1) l.push([{ t: 'Lui proposer un spectacle d’une heure', note: 'tu produis, 30 min' }, 'spectacle']);
  if (!a.contrat && a.vu >= 2) l.push([{ t: 'Proposer un contrat d’agent', note: `environ ${euros(art.exigence(m, a))} par mois` }, 'contrat']);
  l.push([{ t: 'À bientôt' }, 'fin']); return l;
}
function travailler(J, a) {
  const avant = a.attr.ecriture, r = C.repeter(J.m, a.id); if (!r.ok) { if (r.motif) annoncer(r.motif); return null; }
  J.passer(60); annoncer(`Écriture +${(a.attr.ecriture - avant).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}, texte plus frais`, 'plus');
  return piocher(J.memo, 'repetition', T.REPETITION);
}

/** Rejoindre l’association : il faut l’argument qui convient au caractère, et parfois un geste en plus. */
async function proposerAssociation(J, a, indice) {
  const m = J.m, trait = T.caractere(a);
  if (trait === 'solitude' && a.perso.sociabilite < 0.16) { refuser(J.memo, 'asso', a.id, 'jamais'); son.echec(); return piocher(J.memo, 'asso-jamais', T.ADHESION.jamais); }
  const traits = melanger([trait, ...melanger(Object.keys(T.CARACTERES).filter((x) => x !== trait)).slice(0, 2)]);
  const i = await dire(a.nom, `« Une association ? Et pourquoi moi ? »\n\nQue lui réponds-tu ?`, [...traits.map((x) => T.CARACTERES[x].argument), 'Laisser tomber pour l’instant'], { indice });
  if (i === 3) return null; J.passer(5);
  if (traits[i] !== trait) { refuser(J.memo, 'asso', a.id, m.t); son.echec(); return piocher(J.memo, 'asso-hesite', T.ADHESION.hesite); }
  // Le bon argument ouvre la porte. Certains demandent encore quelque chose.
  if (trait === 'ambition') {
    if ((await dire(a.nom, '« D’accord. Mais tu me trouves une date dans les trois mois. Une vraie. »', [{ t: 'Promettre une date', note: 'à tenir' }, '« Je ne promets rien. »'], { indice })) === 1) { refuser(J.memo, 'asso', a.id, m.t); return '« Alors on en reparlera quand tu promettras quelque chose. »'; }
    promettre(J.memo, { type: 'date', id: a.id, lieu: null, avant: m.t + 2 });
  }
  if (trait === 'mefiance') {
    const cafe = Math.round(4 * m.national.prix), k = await dire(a.nom, '« Je lis d’abord. Tout. Même les annexes. Tu m’offres un café pendant ce temps ? »', [{ t: 'Offrir le café et attendre', note: `${euros(cafe)}, 20 min`, off: moi(J).tresorerie < cafe ? 'Pas assez d’argent' : null }, '« Tu peux me faire confiance. »'], { indice });
    if (k === 1) { refuser(J.memo, 'asso', a.id, m.t); son.echec(); return '« C’est exactement ce que disait le dernier. »'; }
    C.payer(m, 'Cafés et bretzels', cafe); J.passer(20);
  }
  rapprocher(m, a, 0.06, 0.03); rejoindre(J, a.nom.split(' ')[0], a.id); return piocher(J.memo, 'asso-oui', T.ADHESION.oui);
}

/** Ce que l’artiste demande avant d’accepter une date. null : un oui franc. Plus le lien est fort, moins on négocie. */
function demandeDe(J, a, p) {
  if (a.contrat?.org === 'joueur') return null; if (a.moral < 0.35) return 'moral';
  const trait = T.caractere(a); if (trait === 'solitude' || sort(a, J.m.t) > 0.7 - a.lienJoueur * 1.1) return null;
  if (trait === 'travail' && (a.fraicheur > 85 || J.m.tour.repetitions?.includes(a.id))) return null;
  if (trait === 'bande' && p.plateau.length >= 2) return null;
  if (trait === 'ambition' && a.promesse) return null;
  return trait;
}
function empechement(m, p, a) { // ce que le moteur refusera de toute façon : on le dit avant de négocier
  const max = art.placesAffiche?.(p) ?? 5; if (p.plateau.length >= max) return `L’affiche est complète avec ${pluriel(max, 'artiste')}.`;
  if (art.datesLibres(a) <= 0) return 'N’a plus une date de libre ce mois-ci.'; if (!art.joignable(a, m.orgs.joueur)) return 'N’est pas libre.';
  return null;
}
/** Invite un artiste. { ok, texte }. */
async function negocier(J, a, lieu, indice) {
  const m = J.m, p = S.programme(m, lieu), non = empechement(m, p, a); if (non) return { ok: false, texte: `« Ce ne sera pas possible. » ${non}` };
  const demande = demandeDe(J, a, p); let froid = false;
  if (demande) {
    const D = T.DEMANDES[demande], refus = () => { refuser(J.memo, 'jouer', a.id, m.t); son.echec(); return { ok: false, texte: piocher(J.memo, 'refus-date', T.REFUS_DATE) }; };
    if (demande === 'trac') {
      const reponses = melanger([{ t: melanger(D.bon)[0], bon: true }, ...melanger(D.faux).slice(0, 2).map((t) => ({ t }))]), i = await dire(a.nom, D.texte, [...reponses.map((x) => x.t), 'Ne pas insister'], { indice });
      if (i === 3) return { ok: false, texte: '« Merci de ne pas insister. Redemande-moi, hein. »' }; if (!reponses[i].bon) return refus(); rapprocher(m, a, 0.04, 0.05);
    } else {
      const avance = Math.max(10, Math.round(art.cachet(m, a, moi(J)) / 2 / 5) * 5);
      const notes = { ambition: { note: 'promesse à tenir' }, bande: { note: 'promesse à tenir' }, travail: { note: '60 min' }, moral: { note: '30 min' }, mefiance: { note: euros(avance), off: moi(J).tresorerie < avance ? 'Pas assez d’argent' : null } };
      const i = await dire(a.nom, D.texte, [{ t: D.oui, ...notes[demande] }, { t: D.non }, 'Ne pas insister'], { indice });
      if (i === 2) return { ok: false, texte: '« Pas de souci. On se croisera. »' };
      if (i === 0) {
        if (demande === 'ambition') { const r = promettreLaFin(m, a); if (!r.ok) { refuser(J.memo, 'jouer', a.id, m.t); return { ok: false, texte: r.motif }; } }
        if (demande === 'bande') promettre(J.memo, { type: 'troupe', id: a.id, lieu, avant: m.t });
        if (demande === 'travail') travailler(J, a);
        if (demande === 'moral') { J.passer(30); rapprocher(m, a, 0.08, 0.12); }
        if (demande === 'mefiance') { C.payer(m, `Avance à ${a.nom}`, avance); rapprocher(m, a, 0.05); }
      } else { // le joueur tient bon : ceux qui tiennent le plus à leur demande s’en vont
        const attachement = { ambition: a.perso.ambition, bande: a.perso.sociabilite, travail: a.perso.travail, moral: 0.75, mefiance: 1 - a.perso.loyaute }[demande];
        if (attachement - a.lienJoueur > 0.72) return refus(); froid = true; rapprocher(m, a, -0.03);
      }
    }
  }
  const r = C.inviter(m, lieu, a.id); if (!r.ok) return { ok: false, texte: `« Ce ne sera pas possible. » ${contracter(r.motif)}`.replace('« Ce ne sera pas possible. » «', '«') };
  J.passer(10); son.succes(); const plateau = S.programme(m, lieu); annoncer(`${pluriel(plateau.plateau.length, 'artiste')} à l’affiche`, 'plus');
  const dates = r.dates < plateau.dates ? `\n« Par contre, je ne peux faire que ${pluriel(r.dates, 'date')}. »` : '';
  return { ok: true, texte: piocher(J.memo, froid ? 'accord-froid' : 'accord', froid ? T.ACCORD_FROID : T.ACCORD) + dates };
}
/** Une invitation par téléphone, depuis le carnet. */
export async function inviter(J, a, lieu, { telephone = false } = {}) {
  if (telephone) J.passer(5);
  const r = await negocier(J, a, lieu, telephone ? 'Au téléphone. On entend une cuillère dans une tasse.' : null); await dire(a.nom, r.texte, [telephone ? 'Raccrocher' : 'À bientôt']); return r.ok;
}

async function contrat(J, a) {
  const m = J.m, ex = art.exigence(m, a);
  const v = await formulaire(`<h1>Signer ${esc(a.nom)}</h1><p>Tu deviens son agent pour deux ans. Tu verses une mensualité et tu touches une part de ses revenus hors de tes scènes. Ses dates chez toi te coûtent beaucoup moins cher, et personne ne peut l’enrôler.</p>`,
    [['mensualite', 'Mensualité', [0.8, 1, 1.25, 1.6].map((k) => { const x = Math.round(ex * k / 10) * 10; return [x, euros(x)]; }), Math.round(ex / 10) * 10], ['part', 'Ta part de ses revenus extérieurs', [[0.1, '10 %'], [0.15, '15 %'], [0.2, '20 %'], [0.3, '30 %']], 0.15]],
    (x) => `<strong>${euros(x.mensualite * 24)}</strong> d’engagement sur deux ans. Ses revenus extérieurs aujourd’hui : ${euros(a.revenusExt ?? 0)} par mois.`, 'Proposer le contrat');
  if (!v) return null; J.passer(30);
  const r = C.signer(m, a.id, { mensualite: +v.mensualite, part: +v.part }); if (r.ok) { son.succes(); annoncer(`${a.nom} signe avec toi`, 'plus'); return '« Bon. On fait ça sérieusement, alors. »'; }
  son.echec(); return `« Hmm. » ${contracter(r.motif)}`;
}
