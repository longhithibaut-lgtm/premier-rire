// Tout ce qui se passe derrière une porte : salles, locaux, institutions, tram, maison. Chaque action passe par une commande du moteur.
import * as S from '../sim/moteur.js';
import { LIEUX, JOURS, ECONOMIE } from '../sim/params.js';
import { dateTexte } from '../sim/chronique.js';
import { peutDemander } from '../sim/institutions.js';
import { ARRETS } from '../affichage/ville.js';
import { PATRONS } from './propos.js';
import { annoncer, confirmer, dire, esc, euros, formulaire, fourchette, jaugePublic, signe } from './ui.js';
import { melanger, piocher } from './memoire.js';
import { nomLieu, plateauARefaire, reprenables, reprendre } from './acces.js';
import { raconterReprise } from './carnet.js';
import { accord, contracter, du, le, liste, majuscule, pluriel } from './francais.js';
import { aRoder, datesIci, programmerIci } from './spectacles.js';
import { auSquare, empecheFestival, monFestival, preparerFestival } from './festival.js';
import * as son from '../affichage/son.js';
const { art, eco, commandes: C } = S;

const moi = (J) => J.m.orgs.joueur;
const reussi = (r) => { if (!r.ok && r.motif) annoncer(contracter(r.motif)); return r.ok; };
const avantLe = (J) => J.jour.minute < 19 * 60;
/** Propose des actions [[choix, action, argument], …] et renvoie la ligne choisie. */
const proposer = async (nom, texte, lignes, options) => lignes[await dire(nom, texte, lignes.map((l) => l[0]), options)];

// ---------- Programmer ----------
const prixPuces = () => [0, 5, 8, 12, 16, 22].map((p) => [p, p ? `${p} €` : 'Au chapeau']);
const soirsLibres = (m, lieu, jour) => S.soirsLibres?.(m, lieu, jour, 'joueur') ?? 4;

export async function programmer(J, lieu) {
  const m = J.m, o = moi(J), L = LIEUX[lieu], ex = S.programme(m, lieu), bail = eco.estBail(o, lieu), max = S.datesMax(m, lieu), avant = ex ?? o.memoire?.[lieu];
  const libres = JOURS.filter((j) => soirsLibres(m, lieu, j) > 0); if (!libres.length) { await dire(L.patron ?? 'Agenda', 'Tous les soirs sont déjà pris ce mois-ci.'); return; }
  const dates = bail ? [4, 6, 8, 10, 12, 16, 20, 24] : [1, 2, 3, 4].filter((d) => d <= max), jour = avant && libres.includes(avant.jour) ? avant.jour : libres.includes('vendredi') ? 'vendredi' : libres[0];
  const manqueDeSoirs = (x) => soirsLibres(m, lieu, x.jour) < +x.dates;
  const apercu = (x) => {
    if (manqueDeSoirs(x)) return `<strong>Pas assez de soirs libres</strong><br>Il reste ${pluriel(soirsLibres(m, lieu, x.jour), x.jour)} ce mois-ci. Choisis moins de dates ou un autre soir.`;
    const p = { lieu, format: x.format, jour: x.jour, dates: +x.dates, prix: +x.prix, plateau: x.format === 'ouverte' ? [] : ex?.plateau ?? [], com: m.tour.com }, r = S.prevoir(m, o, p, eco.offresRivales(m));
    const solde = eco.somme(eco.chargesProgramme(m, o, p)) + eco.somme(eco.recettesProgramme(m, o, p, r, 60)), sans = [p.plateau.length || x.format === 'ouverte' ? '' : 'sans les cachets', bail ? 'sans le loyer' : ''].filter(Boolean);
    const juste = r.juste ? ` Pour une soirée comme celle-ci, le public trouverait normal de payer ${euros(r.juste)}.` : '';
    return `<strong>${fourchette(r.bas, r.haut)} ${r.haut > 1 ? 'personnes' : 'personne'} par soir</strong><br>Environ ${signe(solde)} sur le mois${sans.length ? `, ${sans.join(' et ')}` : ''}.${juste} L’affiche, la communication et les autres scènes feront bouger ce chiffre.`;
  };
  const cout = bail ? 'Tu es chez toi : chaque soir ouvert demande une équipe.' : L.cout ? `Location à partir de ${euros(L.cout * ECONOMIE.coefJour.mardi * m.national.prix)} la soirée, plus chère le week-end.` : 'La salle est gratuite et le bar te reverse une part des consommations.';
  const v = await formulaire(`<h1>${esc(majuscule(nomLieu(m, lieu)))}</h1><p>${L.places} places. ${cout}${o.statut !== 'association' && !bail ? ' Sans association, tu paies une assurance à chaque date.' : ''}</p>`,
    [['format', 'Formule', [['plateau', 'Plateau d’artistes'], ['ouverte', 'Scène ouverte, sans cachet']], avant?.format ?? 'plateau'], ['jour', 'Soir', JOURS.map((j) => [j, majuscule(j), !libres.includes(j)]), jour],
      ['dates', bail ? 'Soirs d’ouverture par mois' : 'Dates ce mois-ci', dates.map((d) => [d, d]), dates.includes(avant?.dates) ? avant.dates : dates[0]], ['prix', 'Entrée', prixPuces(), avant?.prix ?? (o.historique.length ? 5 : 0)]],
    apercu, ex ? 'Modifier la programmation' : 'Réserver', { bloque: manqueDeSoirs });
  if (!v) return;
  if (reussi(C.programmer(m, { lieu, dates: +v.dates, prix: +v.prix, jour: v.jour, format: v.format }))) { J.passer(20); son.succes(); annoncer(ex ? 'Programmation modifiée' : 'Date réservée', 'plus'); }
}
/** Tout reprendre comme la dernière fois, puis annoncer qui vient et qui ne vient pas. */
async function refaire(J, lieu, nom) {
  const neuf = !S.programme(J.m, lieu), r = reprendre(J.m, lieu); if (!r.ok) { await dire(nom, contracter(r.motif)); return; }
  J.passer(neuf ? 20 : 15); son.succes(); await dire(nom, raconterReprise(J.m, lieu, r), ['Parfait']);
}
/** « vendredi, 2 dates, 5 €, avec Inès et Théo » */
function detailReprise(m, x) {
  const noms = (x.plateau ?? []).map((id) => art.trouver(m, id)?.nom.split(' ')[0]).filter(Boolean);
  return `${x.jour}, ${pluriel(x.dates, 'date')}, ${x.prix ? euros(x.prix) : 'au chapeau'}${noms.length ? `, avec ${liste(noms)}` : ''}`;
}
const choixReprise = (m, lieu) => {
  const x = reprenables(m).find((r) => r.lieu === lieu);
  if (x) return [[{ t: 'Reprendre comme la dernière fois', note: `20 min, ${detailReprise(m, x)}` }, 'refaire']];
  return plateauARefaire(m, lieu) ? [[{ t: 'Refaire le même plateau', note: '15 min' }, 'refaire']] : [];
};
const choixSoiree = (J, p, pret) => [{ t: avantLe(J) ? 'Attendre ici jusqu’à la soirée' : 'Lancer la soirée', note: 'termine la journée', off: pret ? null : 'Personne à l’affiche' }, 'jouer'];
// Les spectacles que tu produis se rodent ici comme une soirée ordinaire.
const choixRodage = (m, lieu) => aRoder(m).map((x) => [{ t: datesIci(m, lieu)?.spectacle === x.id ? `Changer les dates de « ${x.titre} »` : `${x.phase === 'rodage' ? 'Roder' : 'Jouer'} « ${x.titre} » ici`, note: '20 min' }, 'roder', x]);
const detailRodage = (m, lieu) => { const p = datesIci(m, lieu), x = p && S.spectacles.spectacle(m, p.spectacle); return x ? `\n\n« ${x.titre} », ${du(art.trouver(m, x.artiste).nom).replace(/^du /, 'de ')} : ${pluriel(p.dates, 'date')}, le ${p.jour}.` : ''; };
const estPret = (p) => p && (p.format === 'ouverte' || p.plateau.length > 0);

export async function salle(J, lieu) {
  const m = J.m, p = S.programme(m, lieu), solo = datesIci(m, lieu), P = PATRONS[lieu], autres = Object.values(m.orgs).filter((x) => !x.ferme && x.id !== 'joueur' && x.programmes.some((q) => q.lieu === lieu && !q.invites));
  const etat = p ? `\n\nTu as ${pluriel(p.dates, 'date')}, le ${p.jour}. ${p.format === 'ouverte' ? 'Scène ouverte.' : p.plateau.length ? `À l’affiche : ${liste(p.plateau.map((id) => art.trouver(m, id)?.nom))}.` : 'Personne n’est encore à l’affiche.'}` : '';
  const texte = `${piocher(J.memo, `patron-${lieu}-${p || solo ? 'pret' : 'vide'}`, p || solo ? P.pret : P.vide)}${etat}${detailRodage(m, lieu)}${autres.length ? `\n\nAutre programmation ici : ${liste(autres.map((x) => x.nom))}.` : ''}`;
  const l = [...(p || solo ? [choixSoiree(J, p, estPret(p) || solo)] : []), ...choixRodage(m, lieu), ...choixReprise(m, lieu), [{ t: p ? 'Changer la programmation' : 'Réserver des dates', note: '20 min' }, 'prog'], ...(p ? [[{ t: 'Annuler ces dates' }, 'annuler']] : []), ...(solo ? [[{ t: 'Annuler les dates du spectacle' }, 'annuler-solo']] : []), [{ t: 'À plus tard' }, 'fin']];
  const [, act, x] = await proposer(P.nom, texte, l);
  if (act === 'roder') return programmerIci(J, lieu, x);
  if (act === 'annuler-solo' && reussi(C.annulerSpectacle(m, solo.spectacle))) return void annoncer('Dates rendues');
  if (act === 'jouer') return J.lancer(lieu);
  if (act === 'prog') return programmer(J, lieu);
  if (act === 'refaire') return refaire(J, lieu, P.nom);
  if (act === 'annuler' && await confirmer(P.nom, `« Tu annules tout ? »\n\n${p.plateau.length ? `${majuscule(liste(p.plateau.map((id) => art.trouver(m, id)?.nom)))} ${p.plateau.length > 1 ? 'seront prévenus et s’en souviendront' : 'sera au courant et s’en souviendra'}.` : 'La salle sera rendue pour ce mois-ci.'}`, 'Annuler les dates', 'Garder les dates') && reussi(C.annuler(m, lieu))) annoncer('Dates annulées');
}

// ---------- Locaux ----------
const DESCRIPTIONS = { mercerie: 'Des tiroirs à boutons du sol au plafond. Soixante places, serrées, donc chaudes.', atelier: 'Une verrière et une odeur de teinture qui ne partira jamais. Cent vingt places.', cinema: 'Deux cent cinquante fauteuils rouges sous la poussière. Magnifique plein. Terrible vide.' };
export async function local(J, lieu) {
  const m = J.m, L = LIEUX[lieu], occupant = S.locataire(m, lieu);
  if (occupant?.id === 'joueur') return monClub(J, lieu);
  if (occupant) {
    const x = (m.marche.offres ?? []).find((y) => y.org === occupant.id);
    await dire(occupant.nom, `Le club ${du(occupant.patron)}, ouvert en ${dateTexte(occupant.creation)}. ${x ? `Le mois dernier : ${pluriel(x.dates, 'date')} ${x.prix ? `à ${euros(x.prix)}` : 'en entrée libre'}, ${pluriel(x.parDate, 'personne')} par soir sur ${x.places} places.` : 'Pas encore de soirée.'}\n\nDerrière la vitre, ${occupant.patron} te fait un signe de tête. Poli. Froid.`, ['Rendre le signe de tête']); return;
  }
  J.passer(15);
  const i = await dire(majuscule(L.nom), `${DESCRIPTIONS[lieu]}\n\nTravaux : ${euros(L.travaux * m.national.prix)}. Loyer et charges : ${euros(eco.loyerReel(m, lieu))} par mois.`, [{ t: 'Étudier l’ouverture d’un club ici', note: 'sans engagement' }, { t: 'Repartir' }]);
  if (i === 0) await ouvrirClub(J, lieu);
}
async function monClub(J, lieu) {
  const m = J.m, o = moi(J), L = LIEUX[lieu], p = S.programme(m, lieu), etat = o.baux.find((b) => b.lieu === lieu)?.etat, renovation = etat < 0.85 && C.renover ? eco.coutRenovation(m, o, lieu) : 0;
  const usure = etat === undefined ? '' : etat > 0.85 ? '' : etat > 0.6 ? '\n\nLes fauteuils se fatiguent. Le public commence à le voir.' : '\n\nLa moquette colle et une ampoule sur trois a pris sa retraite. La commission de sécurité ne tardera pas.';
  const l = [choixSoiree(J, p, estPret(p) || datesIci(m, lieu)), ...choixRodage(m, lieu), ...choixReprise(m, lieu), [{ t: 'Changer la programmation', note: '20 min' }, 'prog'], ...(renovation ? [[{ t: 'Rénover la salle', note: euros(renovation), off: o.tresorerie < renovation ? 'Pas assez d’argent' : null }, 'renover']] : []), [{ t: 'Rendre les clés pour de bon' }, 'rendre'], [{ t: 'Fermer la porte' }, 'fin']];
  const [, act, x] = await proposer(nomLieu(m, lieu), `Ton club. ${L.places} places, ${p ? `${pluriel(p.dates, 'soir')} par mois` : 'aucune date prévue'}, loyer et charges de ${euros(eco.loyerReel(m, lieu))} par mois.${detailRodage(m, lieu)}${usure}`, l);
  if (act === 'roder') return programmerIci(J, lieu, x);
  if (act === 'jouer') return J.lancer(lieu);
  if (act === 'prog') return programmer(J, lieu);
  if (act === 'refaire') return refaire(J, lieu, nomLieu(m, lieu));
  if (act === 'renover' && await confirmer(nomLieu(m, lieu), `Peinture, fauteuils, sécurité : ${euros(renovation)}. Tu as ${euros(o.tresorerie)}.`, 'Lancer les travaux') && reussi(C.renover(m, lieu))) { son.succes(); annoncer('La salle est comme neuve', 'plus'); }
  if (act === 'rendre' && await confirmer(nomLieu(m, lieu), 'Le club fermera définitivement. Les travaux ne sont pas remboursés et le prêt reste dû.', 'Rendre les clés', 'Garder le club')) { C.rendreBail(m, lieu); J.vitrines(); }
}

/** Ce qui sépare le projet de l’équilibre, en une phrase. */
function versLEquilibre(prev, places) {
  const seuil = prev.seuil; if (seuil === undefined) return '';
  if (seuil === null) return '<strong>Même complet, ce projet perd de l’argent.</strong> Augmente l’entrée, ou change le nombre de soirs.';
  const milieu = (prev.bas + prev.haut) / 2, manque = Math.ceil(seuil - milieu);
  if (manque <= 0) return prev.bas >= seuil ? 'Même un mauvais soir couvre les frais.' : 'Un soir moyen couvre les frais. Un mauvais soir, non.';
  return `<strong>Il manque environ ${pluriel(manque, 'personne')} par soir pour ne pas perdre d’argent.</strong> ${manque > places * 0.3 ? 'Fais d’abord grandir ton public dans les bars, ou vise plus petit.' : 'Des affiches, la radio ou une tête d’affiche peuvent combler l’écart.'}`;
}
export async function ouvrirClub(J, lieu) {
  const m = J.m, o = moi(J), L = LIEUX[lieu], calcul = (x) => eco.avisBanque(m, o, lieu, { dates: +x.dates, prix: +x.prix }), apport = (x, a) => a.travaux - (x.pret === 'oui' ? a.montant : 0) - a.cagnotte;
  const apercu = (x) => {
    const a = calcul(x), p = a.prevision, aSortir = apport(x, a);
    const banque = x.pret !== 'oui' ? 'Aucun prêt.' : a.montant ? `La banque prête ${euros(a.montant)}, soit ${euros(a.mensualite)} par mois pendant six ans.${a.motifs.length ? ` Elle s’inquiète : ${a.motifs.join(', ')}.` : ''}` : `La banque refuse${a.motifs.length ? ` : ${a.motifs.join(', ')}` : ''}.`;
    return `<strong>Environ ${signe(p.solde)} par mois</strong><h3>Public par soir</h3>${jaugePublic({ places: L.places, bas: p.bas, haut: p.haut, seuil: p.seuil })}<p>${versLEquilibre(p, L.places)}</p><p>Travaux : ${euros(a.travaux)}. ${banque}${a.cagnotte ? ` Ton public participe pour ${euros(a.cagnotte)}.` : ''}</p><p>À sortir de ta poche : ${euros(aSortir)}. Tu as ${euros(o.tresorerie)}.${o.tresorerie < aSortir ? ` Il te manque ${euros(aSortir - o.tresorerie)}.` : ''}</p>`;
  };
  const v = await formulaire(`<h1>Ouvrir un club dans ${esc(le(L.nom))}</h1><p>${L.places} places, et personne pour t’arrêter. La prévision part de ton public actuel, pas de tes espoirs. À partir de l’ouverture, tu te verses aussi un petit salaire.</p>`,
    [['dates', 'Soirs d’ouverture par mois', [4, 6, 8, 10, 12, 16, 20, 24].map((d) => [d, d]), 8], ['prix', 'Entrée', prixPuces().slice(1), 8], ['pret', 'Financement', [['oui', 'Avec un prêt du Crédit rhénan'], ['non', 'Avec mes seuls fonds']], 'oui']],
    apercu, 'Signer le bail', { texte: ['nom', 'Nom du club', 'Le Premier Rire'], bloque: (x) => { const a = calcul(x); return !x.nom?.trim() || o.tresorerie < apport(x, a) || (x.pret === 'oui' && !a.montant); } });
  if (!v) return;
  const a = calcul(v); if (!await confirmer(v.nom.trim(), `Tu signes pour ${euros(eco.loyerReel(m, lieu))} de loyer et de charges par mois, et tu sors ${euros(apport(v, a))} de ta poche.`, 'Signer', 'Réfléchir encore')) return;
  if (!reussi(C.prendreBail(m, { lieu, emprunter: v.pret === 'oui', dates: +v.dates, prix: +v.prix, nom: v.nom.trim() }))) return;
  J.passer(60); J.vitrines(); son.applaudir(3, 0.9); son.succes();
  await dire(v.nom.trim(), 'L’enseigne s’allume. Pendant une seconde, toute la rue est rouge.\n\nMaintenant, il faut des artistes, du monde, et que ça dure.', ['Pousser la porte']);
}

// ---------- Institutions ----------
const GREFFE = 'Mme Kuntz, greffière', PROVISEURE = 'Mme Arnold, proviseure', LILA = 'Lila, Radio Klapper';
const REPLIQUES = {
  greffe: ['Tout est en règle, c’en est presque triste.', 'Votre dossier est si propre que je l’ai montré à un collègue.', 'Rien à signaler. J’ai cherché.'],
  radio: ['« On a un trou de six minutes entre la météo et la météo. Tu viens parler de tes soirées ? »', '« L’invité de midi s’est endormi dans la salle d’attente. Tu prends le micro ? »', '« J’ai le choix entre toi et un disque de cor des Alpes. Fais-moi rire. »'],
  radioFin: ['« Trois auditeurs ont appelé. Deux pour toi, un pour la météo. »', '« Le standard a sonné ! C’était ma mère, mais elle a ri. »', '« Tu as parlé onze minutes. On t’en avait donné six. Personne ne s’est plaint. »'],
  lycee: ['« Un atelier d’écriture comique ? Ils écrivent déjà des choses très drôles, mais pas exprès. »', '« La dernière fois, le CPE a pris des notes. Je crains le pire. »', '« Ils vous attendent. Ils ont même enlevé leurs écouteurs. Enfin, un. »'],
  lyceeFin: ['« Une élève a imité le proviseur adjoint. Il a demandé une copie du texte. »', '« Le fond de la classe a parlé. C’était drôle. Je suis sous le choc. »', '« Un garçon qui ne dit jamais rien a lu son texte. On a tous oublié la sonnerie. »'],
  banque: ['« L’humour, c’est un secteur… volatil. »', '« J’ai montré votre dossier à ma direction. Elle a ri. Ce n’était pas bon signe. »', '« Ici, on prête à ceux qui prouvent qu’ils n’en ont pas besoin. »'],
  maison: ['Ton canapé, tes carnets et une affiche de festival de 2009.', 'Le frigo ronronne. C’est ton public le plus fidèle.', 'Trois tasses, un carnet, une plante qui te juge.'],
};
export const LIEUX_PUBLICS = {
  async tribunal(J) {
    const m = J.m, o = moi(J), n = m.joueur.membres, noms = J.memo.fondateurs;
    if (o.statut === 'association') { await dire(GREFFE, `« ${o.nom}. Volume 74, folio 12. ${piocher(J.memo, 'greffe', REPLIQUES.greffe)} »`); return; }
    const i = await dire(GREFFE, `« En droit local, il faut sept fondateurs : vous, et six autres. Vous en avez trouvé ${n}. »${noms.length ? `\n\nSur ta feuille : ${liste(noms)}.` : ''}\n\nUne association donne droit aux subventions, à une assurance et aux bénévoles.`, [{ t: `Déposer les statuts de « ${o.nom} »`, note: '45 min', off: n < 6 ? `Encore ${6 - n} à convaincre` : null }, 'Revenir plus tard']);
    if (i === 0 && reussi(C.fonderAssociation(m))) { J.passer(45); son.succes(); await dire(GREFFE, '« Objet de l’association : “faire rire Mulhouse”. Bon courage. » Elle tamponne. Elle a presque souri.', ['Encadrer le récépissé']); }
  },
  async mairie(J) {
    const m = J.m, V = m.mairie, off = peutDemander(m, moi(J));
    const humeur = V.candidats ? `« Les élections approchent. Tout le monde aime la culture, en ce moment. »${V.soutien ? `\n\nTu soutiens ${V.soutien}.` : ''}` : V.relation > 0.5 ? '« Ah, enfin quelqu’un qui remplit des salles et pas seulement des dossiers. »' : `« ${accord(V.maire.femme, 'Le maire', 'La maire')} me demande souvent à quoi sert l’humour. Aidez-moi à lui répondre. »`;
    const l = [[{ t: 'Déposer une demande de subvention', note: '45 min', off }, 'aide'], [{ t: 'Prendre un café avec l’adjointe', note: '40 min', off: J.jour.cafe ? 'Déjà fait ce mois-ci' : null }, 'cafe'], [{ t: monFestival(m) ? 'Préparer la prochaine édition du festival' : 'Proposer un festival à la ville', note: '60 min', off: empecheFestival(m) }, 'festival'], ...(V.candidats && !V.soutien ? V.candidats.map((c) => [{ t: `Soutenir publiquement ${c.nom}`, note: `priorité ${c.priorite}` }, 'soutien', c.nom]) : []), [{ t: 'Au revoir' }, 'fin']];
    const [, act, nom] = await proposer(`${V.adjointe}, adjointe à la culture`, `${humeur}\n\nLa mairie regarde combien de monde tu touches, surtout les jeunes, les quartiers modestes et les entrées libres. Priorité ${du(V.maire.nom)} : ${V.maire.priorite}.`, l);
    if (act === 'aide' && reussi(C.demanderSubvention(m))) { J.passer(45); annoncer('Dossier déposé, réponse à la fin du mois', 'plus'); }
    if (act === 'festival') return preparerFestival(J);
    if (act === 'cafe') { J.passer(40); J.jour.cafe = true; C.recevoir(m); annoncer('L’adjointe te connaît un peu mieux', 'plus'); }
    if (act === 'soutien' && await confirmer(nom, 'Un soutien public ne se reprend pas. Si l’autre camp gagne, la mairie s’en souviendra.', `Soutenir ${nom}`) && reussi(C.soutenir(m, nom))) annoncer(`Tu soutiens ${nom}. Tout le monde le sait.`);
  },
  square: auSquare,
  async banque(J) {
    const m = J.m, o = moi(J), libres = ['mercerie', 'atelier', 'cinema'].filter((l) => !S.locataire(m, l)), dette = o.prets.reduce((t, p) => t + p.mensualite * p.reste, 0);
    const l = [...libres.map((x) => { const a = eco.avisBanque(m, o, x, { dates: 8, prix: 8 }); return [{ t: `Un club dans ${le(LIEUX[x].nom)}`, note: a.montant ? `jusqu’à ${euros(a.montant)}` : 'refus probable' }, x]; }), [{ t: 'Ressortir' }, 'fin']];
    const [, act] = await proposer('M. Zuber, conseiller', `${piocher(J.memo, 'banque', REPLIQUES.banque)}${dette ? `\n\nTu dois encore ${euros(dette)}.` : ''}\n\nIl veut un historique, des comptes sains et une salle à la taille de ton public. Quel projet lui présentes-tu ?`, l);
    if (act !== 'fin') { J.passer(30); await ouvrirClub(J, act); }
  },
  async radio(J) {
    const m = J.m, i = await dire(LILA, piocher(J.memo, 'radio', REPLIQUES.radio), [{ t: 'Passer à l’antenne', note: '40 min', off: m.tour.com.radio ? 'Déjà fait ce mois-ci' : moi(J).programmes.length ? null : 'Tu n’as aucune date à annoncer' }, 'Une autre fois']); if (i) return;
    J.passer(40); C.communiquer(m, 'radio'); son.succes(); await dire(LILA, piocher(J.memo, 'radioFin', REPLIQUES.radioFin), ['Merci, Lila']);
  },
  async lycee(J) {
    const i = await dire(PROVISEURE, `${piocher(J.memo, 'lycee', REPLIQUES.lycee)}\n\nLes élèves d’aujourd’hui sont le public, et parfois les artistes, de demain.`, [{ t: 'Animer un atelier', note: '90 min', off: J.m.tour.atelier ? 'Déjà fait ce mois-ci' : null }, 'Repasser']); if (i) return;
    J.passer(90); C.atelier(J.m); son.rire(0.6, 24); await dire(PROVISEURE, piocher(J.memo, 'lyceeFin', REPLIQUES.lyceeFin), ['Ranger les chaises']);
  },
  async maison(J) {
    const prevues = moi(J).programmes, suite = prevues.length ? 'Tes soirées peuvent se tenir sans toi : tu verras les comptes, pas la salle.' : 'Aucune soirée ce mois-ci : la ville t’oubliera un peu.';
    const i = await dire('Chez toi', `${piocher(J.memo, 'maison', REPLIQUES.maison)}\n\n${suite}`, [{ t: 'Ressortir' }, { t: 'Laisser passer le mois' }, { t: 'Laisser filer trois mois' }, { t: 'Laisser filer un an' }]); if (i === 0) return;
    const duree = [0, 1, 3, 12][i]; if (duree > 1 && !await confirmer('Chez toi', `${duree === 3 ? 'Trois mois passeront' : 'Un an passera'} sans toi. Les artistes, la concurrence et la mairie n’attendront pas.`, 'Laisser filer le temps')) return;
    return J.laisserFiler(duree);
  },
};
export async function tram(J, a) {
  const l = ARRETS.filter((x) => x.id !== a.id), i = await dire(`Arrêt ${a.nom}`, melanger(['Un tram jaune toutes les dix minutes. Où vas-tu ?', 'Le tram arrive. Quelqu’un rit au fond, sans raison apparente. Où vas-tu ?'])[0], [...l.map((x) => ({ t: x.nom, note: '10 min' })), 'Rester ici']);
  if (l[i]) await J.voyager(l[i]);
}
