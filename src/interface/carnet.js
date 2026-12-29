// Le carnet : tout ce que le joueur sait du monde. Les boutons passent par les commandes du moteur.
import * as S from '../sim/moteur.js';
import { LIEUX } from '../sim/params.js';
import { dateTexte, bilanAnnuel } from '../sim/chronique.js';
import { annoncer, barre, barreEtat, esc, euros, fourchette, panneau, quitterPanneau, signe } from './ui.js';
import { basculerSuivi, estSuivi, rappelPromesse } from './memoire.js';
import { boutonSuivre } from './suivre.js';
import { annulerFestival, carnetFestival, preparerFestival } from './festival.js';
import { biographieDe, nomLieu, pct, plateauARefaire, reprenables, reprendre } from './acces.js';
import { accord, au, contracter, de, le, libellePoste, liste, majuscule, nombre, ordinal, pluriel, s, typographier } from './francais.js';
import { inviter } from './rencontres.js';
import { agir, carnetSpectacles } from './spectacles.js';
const { art, eco, pop, commandes: C } = S;

const statut = (a) => ({ amateur: accord(a.femme, 'amateur', 'amatrice'), semi: 'semi-pro', pro: accord(a.femme, 'professionnel', 'professionnelle'), star: 'tête d’affiche', retraite: accord(a.femme, 'retiré', 'retirée') + ' de la scène' })[a.statut];
const mot = (v) => (v < 0.25 ? 'très faible' : v < 0.45 ? 'faible' : v < 0.6 ? 'moyenne' : v < 0.8 ? 'forte' : 'très forte');
const situation = (m, a) => (a.statut === 'retraite' ? 'a arrêté' : a.ville !== 'Mulhouse' ? `à ${a.ville}` : a.contrat && a.contrat.org !== 'joueur' ? `sous contrat avec ${le(m.orgs[a.contrat.org]?.nom ?? 'un rival')}` : a.contrat ? 'sous contrat avec toi' : 'libre');
const entree = (prix) => (prix ? `${euros(prix)} l’entrée` : 'entrée au chapeau');

// ---------- Ce mois-ci ----------
function programme(m, p) {
  if (p.spectacle) return spectacleIci(m, p);
  const o = m.orgs.joueur, prevision = S.prevoir(m, o, p, eco.offresRivales(m)), couverture = art.couverture(m, p);
  const solde = eco.somme(eco.chargesProgramme(m, o, p)) + eco.somme(eco.recettesProgramme(m, o, p, prevision, 60));
  let h = `<h2>${esc(majuscule(nomLieu(m, p.lieu)))}</h2><p>${pluriel(p.dates, 'date')}, le ${p.jour}, ${entree(p.prix)}. Prévision : ${fourchette(prevision.bas, prevision.haut)} ${prevision.haut > 1 ? 'personnes' : 'personne'} par soir pour ${LIEUX[p.lieu].places} places, soit environ <span class="${solde < 0 ? 'moins-v' : 'plus-v'}">${signe(solde)}</span> avant charges fixes.</p>`;
  if (p.format === 'ouverte') h += '<p class="doux">Scène ouverte : les amateurs du coin s’inscrivent d’eux-mêmes. Tu découvriras peut-être quelqu’un.</p>';
  else if (!p.plateau.length) h += '<p class="moins-v">Personne à l’affiche. Il te faut au moins trois artistes pour tenir la soirée.</p>';
  else h += `<div class="defile"><table><tr><th>Ordre de passage</th><th>Dates</th><th class="n">Cachet par date</th><th></th></tr>${p.plateau.map((id, i) => {
    const a = art.trouver(m, id);
    return `<tr><td>${i + 1}. ${esc(a.nom)}${i === p.plateau.length - 1 && i ? ' <span class="doux">(final)</span>' : ''}</td><td>${p.reserve[id] ?? 0} sur ${p.dates}</td><td class="n">${euros(art.cachet(m, a, o))}</td><td class="n"><button class="petit" data-a="monter:${p.lieu}:${id}" ${i ? '' : 'disabled'} aria-label="Faire passer ${esc(a.nom)} plus tôt">Plus tôt</button> <button class="petit" data-a="retirer:${p.lieu}:${id}">Retirer</button></td></tr>`;
  }).join('')}</table></div>`;
  if (p.format !== 'ouverte' && couverture < 0.99 && p.plateau.length) h += `<p class="moins-v">Tes artistes couvrent ${pct(couverture)} des passages. Des débutants assureront le reste : la qualité en souffrira.</p>`;
  if (plateauARefaire(m, p.lieu)) h += `<div class="rangee"><button class="bouton second" data-a="reprendre:${p.lieu}">Refaire le même plateau (15 min)</button></div>`;
  return h;
}
function spectacleIci(m, p) {
  const o = m.orgs.joueur, x = S.spectacles.spectacle(m, p.spectacle), r = S.prevoir(m, o, p, eco.offresRivales(m)), solde = eco.somme(eco.chargesProgramme(m, o, p)) + eco.somme(eco.recettesProgramme(m, o, p, r, 55));
  return `<h2>« ${esc(x.titre)} », ${esc(au(nomLieu(m, p.lieu)))}</h2><p>Une heure avec ${esc(art.trouver(m, x.artiste).nom)}. ${pluriel(p.dates, 'date')}, le ${p.jour}, ${entree(p.prix)}. Prévision : ${fourchette(r.bas, r.haut)} ${r.haut > 1 ? 'personnes' : 'personne'} par soir pour ${LIEUX[p.lieu].places} places, soit environ <span class="${solde < 0 ? 'moins-v' : 'plus-v'}">${signe(solde)}</span>.</p>`;
}
function aReprendre(m) {
  const l = reprenables(m); if (!l.length) return '';
  return `<h2>À reprendre en un geste</h2>${l.map((x) => { const noms = (x.plateau ?? []).map((id) => art.trouver(m, id)?.nom).filter(Boolean); return `<div class="rangee"><button class="bouton" data-a="reprendre:${x.lieu}">Reprendre ${esc(le(nomLieu(m, x.lieu)))} (20 min)</button><span>${pluriel(x.dates, 'date')}, le ${x.jour}, ${entree(x.prix)}${x.format === 'ouverte' ? ', scène ouverte' : noms.length ? `, avec ${esc(liste(noms))}` : ''}</span></div>`; }).join('')}`;
}
function ceQuiAManque(J) { // la leçon du mois passé, là où l’on prépare le suivant
  const l = (J.memo.dernier?.soirees ?? []).map((x) => ({ x, pire: [...(x.causes?.venue ?? []).map((c) => ({ ...c, unite: 'personne' })), ...(x.causes?.rire ?? []).map((c) => ({ ...c, unite: 'point' }))].filter((c) => c.effet <= -1).sort((a, b) => a.effet - b.effet).slice(0, 2) })).filter(({ pire }) => pire.length);
  return l.length ? `<h2>Ce qui a coûté le mois dernier</h2>${l.map(({ x, pire }) => `<p><strong>${esc(majuscule(nomLieu(J.m, x.lieu)))}.</strong><br>${pire.map((c) => `${esc(contracter(c.texte))} <span class="moins-v">−${pluriel(Math.round(-c.effet), c.unite)}${c.unite === 'personne' ? ' par soir' : ''}</span>`).join('<br>')}</p>`).join('')}` : '';
}
function ongletMois(J) {
  const m = J.m, o = m.orgs.joueur, c = m.tour.com, promesses = [...(S.promesses?.(m) ?? []).map((p) => [`Laisser ${p.nom} ${p.quoi}`, p.avant]), ...J.memo.promesses.filter((p) => art.trouver(m, p.id)).map((p) => [rappelPromesse(p, art.trouver(m, p.id)), p.avant])];
  return `${aReprendre(m)}${o.programmes.length ? '' : `<p style="margin-top:14px">Aucune soirée ce mois-ci. ${reprenables(m).length ? 'Reprends-en une, ou va' : 'Va'} voir le patron d’un bar ou d’une salle pour réserver une date.</p>`}
    ${o.programmes.map((p) => programme(m, p)).join('')}
    ${promesses.length ? `<h2>Tes promesses</h2>${promesses.map(([quoi, avant]) => `<p>${esc(quoi)}, avant la fin ${de(dateTexte(avant))}.</p>`).join('')}` : ''}
    ${ceQuiAManque(J)}
    <h2>Communication du mois</h2><p>${pluriel(c.nbAffiches, 'affiche')} collée${s(c.nbAffiches)}, ${pluriel(c.nbTracts, 'passant')} convaincu${s(c.nbTracts)}, ${c.radio ? 'passage à la radio fait' : 'pas encore de passage à la radio'}. ${m.mairie.demande != null ? 'Ta demande de subvention est à l’étude.' : ''}</p>
    ${J.memo.fondateurs.length ? `<p class="doux">Avec toi depuis le début : ${esc(liste(J.memo.fondateurs))}.</p>` : ''}`;
}

// ---------- Artistes ----------
function ongletArtistes(J) {
  const m = J.m, o = m.orgs.joueur, rang = (a) => (a.statut === 'retraite' ? -1000 : 0) + (estSuivi(J.memo, a.id) ? 500 : 0) + (a.contrat?.org === 'joueur' ? 200 : 0) + art.niveau(a);
  const l = m.artistes.filter((a) => a.rencontre).sort((x, y) => rang(y) - rang(x));
  if (!l.length) return '<p>Tu ne connais encore personne. Les artistes traînent en ville : leur place est marquée d’un rond jaune sur le plan. Une scène ouverte en fait aussi sortir du bois.</p>';
  return `<p class="doux">L’étoile te permet de suivre un artiste : chaque mois, le bilan te dira ce qui lui arrive.</p><div class="defile"><table><tr><th></th><th>Artiste</th><th>Âge</th><th>Humour</th><th class="n">Niveau</th><th class="n">Potentiel estimé</th><th class="n">Cachet</th><th>Situation</th></tr>${l.map((a) => {
    const [bas, haut] = art.potentielEstime(a), ici = J.ouEst?.(a.id);
    return `<tr class="clic" data-a="artiste:${a.id}"><td>${boutonSuivre(J.memo, a)}</td><td><button class="petit" data-a="artiste:${a.id}">${esc(a.nom)}</button></td><td>${art.age(m, a)}</td><td>${a.style}</td><td class="n">${Math.round(art.niveau(a))}</td><td class="n">${bas} à ${haut}</td><td class="n">${euros(art.cachet(m, a, o))}</td><td>${esc(situation(m, a))}${ici ? `, ${ici}` : ''}</td></tr>`;
  }).join('')}</table></div>`;
}
const TECHNIQUES = [['ecriture', 'Écriture'], ['presence', 'Présence'], ['rythme', 'Rythme'], ['impro', 'Improvisation'], ['regularite', 'Régularité']];
function ficheArtiste(J, a) {
  const m = J.m, o = m.orgs.joueur, [bas, haut] = art.potentielEstime(a), bio = biographieDe(m, a), ici = J.ouEst?.(a.id), refus = J.memo.refus[`jouer:${a.id}`] === m.t;
  const liens = Object.entries(a.liens).filter(([, v]) => Math.abs(v) > 0.3).map(([id, v]) => [art.trouver(m, id), v]).filter(([x]) => x?.rencontre).slice(0, 4);
  const caractere = a.vu >= 2 ? `Ambition ${mot(a.perso.ambition)}, puissance de travail ${mot(a.perso.travail)}, loyauté ${mot(a.perso.loyaute)}.` : `Tu ne sais pas encore vraiment qui c’est. Fais-${accord(a.femme, 'le', 'la')} jouer deux fois.`;
  const contrat = a.contrat?.org === 'joueur' ? `Contrat jusqu’en ${dateTexte(a.contrat.fin)} : ${euros(a.contrat.mensualite)} par mois contre ${pct(a.contrat.part)} de ses revenus extérieurs (${euros(a.revenusExt ?? 0)} ce mois).` : '';
  const appels = o.programmes.filter((p) => p.format !== 'ouverte' && !p.spectacle && !p.plateau.includes(a.id)), heure = S.spectacles.spectacleDe(m, a);
  return `<button class="petit" data-a="onglet:artistes">Retour aux artistes</button>
    <div class="titre-fiche"><h1>${esc(a.nom)}</h1>${boutonSuivre(J.memo, a, true)}</div>
    <p>${art.age(m, a)} ans, ${esc(a.metier)}, humour ${a.style}, ${statut(a)}. ${esc(majuscule(situation(m, a)))}${ici ? `, aujourd’hui ${ici}` : ''}.${heure ? ` Son spectacle, « ${esc(heure.titre)} », est ${{ ecriture: 'en écriture', rodage: 'en rodage', tournee: 'en tournée' }[heure.phase]}${heure.org === 'joueur' ? '' : `, produit par ${esc(le(m.orgs[heure.org]?.nom ?? 'un concurrent'))}`}.` : ''}</p>
    <p class="doux">« ${esc(a.bio)} »</p>
    ${bio.length ? `<h2>Son histoire</h2><div class="bio">${bio.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : ''}
    <div class="deux"><div><h2>Sur scène</h2><table>${TECHNIQUES.map(([k, n]) => `<tr><td>${n}</td><td style="width:45%">${barre(a.attr[k] / 100, true)}</td><td class="n">${Math.round(a.attr[k])}</td></tr>`).join('')}<tr><td>Potentiel estimé</td><td></td><td class="n">${bas} à ${haut}</td></tr></table>${art.impression && a.vu >= 2 ? `<p style="margin-top:10px">${esc(art.impression(m, a))}</p>` : ''}${a.signature ? `<p>Son texte signature : <strong>« ${esc(a.signature.titre)} »</strong>.</p>` : ''}</div>
    <div><h2>En ce moment</h2><table><tr><td>Fraîcheur du texte</td><td style="width:40%">${barreEtat(a.fraicheur / 100)}</td></tr><tr><td>Moral</td><td>${barreEtat(a.moral)}</td></tr><tr><td>Lien avec toi</td><td>${barre(a.lienJoueur, true)}</td></tr><tr><td>${accord(a.femme, 'Connu')} à Mulhouse</td><td>${barre(a.notoLocale / 100, true)}</td></tr><tr><td>${accord(a.femme, 'Connu')} en France</td><td>${barre(a.notoNat / 100, true)}</td></tr></table>
      <p style="margin-top:10px">${caractere}</p>${liens.length ? `<p>${liens.map(([x, v]) => `${v > 0 ? 'S’entend bien avec' : 'Ne supporte pas'} ${esc(x.nom)}.`).join(' ')}</p>` : ''}</div></div>
    <h2>Sa carrière</h2><p>${pluriel(a.passages, 'date')} sur scène${a.meilleure ? `, meilleur passage noté ${a.meilleure}` : ''}. ${contrat}</p>
    <ul class="recit">${[...a.carriere].reverse().slice(0, 14).map((x) => `<li><time>${dateTexte(x.t)}</time><span class="${x.poids > 2 ? 'fort' : ''}">${esc(contracter(x.texte))}</span></li>`).join('')}</ul>
    ${appels.length ? `<div class="rangee">${appels.map((p) => `<button class="bouton" data-a="appeler:${p.lieu}:${a.id}" ${art.joignable(a, o) && !refus ? '' : 'disabled'}>Appeler pour jouer ${esc(au(nomLieu(m, p.lieu)))} (15 min)</button>`).join('')}${refus ? '<span class="doux">A dit non pour ce mois-ci.</span>' : ''}</div>` : ''}`;
}

// ---------- La ville, les comptes, la chronique ----------
function ongletVille({ m }) {
  const q = pop.resumeQuartiers(m), villes = [...m.villes, { nom: 'Mulhouse', indice: m.indiceVille }].sort((a, b) => b.indice - a.indice), offres = m.marche.offres ?? [], V = m.mairie;
  return `<p>Aujourd’hui, le stand-up est à <strong>${Math.round(m.national.popularite * 100)} sur 100</strong> de popularité en France et à <strong>${Math.round(pop.cultureLocale(m))} sur 100</strong> à Mulhouse. Le mois dernier, ${pluriel(m.marche.spectateurs, 'personne')} ${m.marche.spectateurs > 1 ? 'ont' : 'a'} vu un spectacle d’humour en ville${m.marche.refuses ? `, et ${nombre(m.marche.refuses)} n’${m.marche.refuses > 1 ? 'ont' : 'a'} pas trouvé de place` : ''}.</p>
  <h2>Les quartiers</h2><div class="defile"><table><tr><th>Quartier</th><th class="n">Habitants</th><th>Connaît le stand-up</th><th>A envie d’y aller</th><th>Lassitude</th><th>Humour préféré</th></tr>${q.map((x) => `<tr><td>${x.nom}</td><td class="n">${nombre(x.habitants)}</td><td>${barre(x.connaissance, true)}</td><td>${barre(x.interet, true)}</td><td>${barre(x.saturation)}</td><td>${x.gout}</td></tr>`).join('')}</table></div>
  <h2>Les scènes de la ville, le mois dernier</h2>${offres.length ? `<div class="defile"><table><tr><th>Organisateur</th><th>Lieu</th><th class="n">Dates</th><th class="n">Prix</th><th class="n">Public par soir</th><th class="n">Satisfaction</th></tr>${offres.map((x) => `<tr><td>${esc(m.orgs[x.org]?.nom ?? 'Disparu')}</td><td>${esc(majuscule(nomLieu(m, x.lieu)))}</td><td class="n">${x.dates}</td><td class="n">${x.prix ? euros(x.prix) : 'libre'}</td><td class="n">${x.parDate} sur ${x.places}</td><td class="n">${x.satisfaction}</td></tr>`).join('')}</table></div>` : '<p class="doux">Rien. Pas une seule soirée d’humour en ville.</p>'}
  <div class="deux"><div><h2>La mairie</h2><p>${esc(V.maire.nom)}, priorité ${V.maire.priorite}. Prochaine élection en ${dateTexte(V.prochaine)}.${V.tramNuit ? ' Le tram roule la nuit.' : ''}</p><table><tr><td>Relation avec la culture</td><td style="width:45%">${barreEtat(V.relation)}</td></tr></table></div><div><h2>Les villes de l’humour</h2><table>${villes.map((x, i) => [x, i]).filter(([, i]) => i < 3 || Math.abs(i + 1 - m.rang) < 2).map(([x, i]) => `<tr><td>${i + 1}. ${x.nom === 'Mulhouse' ? '<strong>Mulhouse</strong>' : x.nom}</td><td class="n">${nombre(x.indice, 1)}</td></tr>`).join('')}</table></div></div>`;
}
function ongletHistoire({ m }) {
  const l = m.chronique.filter((c) => c.poids >= 2).reverse();
  return `<ul class="recit">${l.slice(0, 160).map((c) => `<li><time>${dateTexte(c.t)}</time><span class="${c.poids > 2 ? 'fort' : ''}">${esc(contracter(c.texte))}</span></li>`).join('')}</ul>`;
}
function ongletComptes({ m }) {
  const o = m.orgs.joueur, annees = bilanAnnuel(m).reverse(), fixes = eco.chargesFixes(m, o);
  return `<div class="deux"><div><h2>Charges fixes du mois</h2>${fixes.length ? `<table>${fixes.map(([n, v]) => `<tr><td>${esc(libellePoste(n))}</td><td class="n">${signe(v)}</td></tr>`).join('')}</table>` : '<p class="doux">Aucune. Profites-en.</p>'}</div><div><h2>Tes dernières soirées</h2>${o.historique.length ? `<table><tr><th>Mois</th><th class="n">Public</th><th class="n">Satisfaction</th><th class="n">Solde</th></tr>${[...o.historique].reverse().slice(0, 8).map((h) => `<tr><td>${dateTexte(h.t)}</td><td class="n">${nombre(h.public)}</td><td class="n">${h.satisfaction}</td><td class="n ${h.solde < 0 ? 'moins-v' : 'plus-v'}">${signe(h.solde)}</td></tr>`).join('')}</table>` : '<p class="doux">Rien à compter pour l’instant.</p>'}</div></div>
  <h2>Année par année</h2>${annees.length ? `<div class="defile"><table><tr><th>Année</th><th class="n">Ton public</th><th class="n">Public de la ville</th><th class="n">Ton solde</th><th class="n">Culture locale</th><th class="n">Culture nationale</th><th class="n">Artistes</th><th class="n">Rang</th></tr>${annees.map((x) => `<tr><td>${x.annee}</td><td class="n">${nombre(x.miens)}</td><td class="n">${nombre(x.spectateurs)}</td><td class="n">${signe(x.solde)}</td><td class="n">${Math.round(x.culture)}</td><td class="n">${Math.round(x.national)}</td><td class="n">${x.artistes}</td><td class="n">${ordinal(x.rang)}</td></tr>`).join('')}</table></div>` : '<p class="doux">La première année commence.</p>'}`;
}

// ---------- Actions ----------
/** Reprend une salle et son affiche, et dit clairement qui vient et qui ne vient pas. */
export function raconterReprise(m, lieu, r) {
  const nom = (id) => art.trouver(m, id)?.nom ?? 'Quelqu’un', viennent = r.invites.map(nom);
  const presents = viennent.length ? `${liste(viennent)} ${viennent.length > 1 ? 'sont' : 'est'} de la partie.` : 'La salle est réservée.';
  const motif = (t) => (/^«/.test(t) ? t : `${t.charAt(0).toLowerCase()}${t.slice(1).replace(/\.$/, '')}.`);
  return [presents, ...r.absents.map((x) => `${nom(x.id)} ne vient pas : ${motif(contracter(x.motif))}`)].join(' ');
}
// ---------- Projets ----------
function ongletProjets({ m }) {
  return `${carnetSpectacles(m) || '<h2>Un spectacle</h2><p>Une heure pour un seul artiste, écrite, rodée ici, puis jouée ailleurs. Cela se propose de vive voix, en le croisant en ville.</p>'}${carnetFestival(m)}`;
}
const ONGLETS = [['mois', 'Ce mois-ci', ongletMois], ['projets', 'Projets', ongletProjets], ['artistes', 'Artistes', ongletArtistes], ['ville', 'La ville', ongletVille], ['comptes', 'Comptes', ongletComptes], ['histoire', 'Chronique', ongletHistoire]];

/** Ouvre le carnet à une page { onglet, fiche }. Renvoie la page à rouvrir après une conversation, ou null si le joueur le ferme. */
export async function ouvrirCarnet(J, { onglet = 'mois', fiche = null } = {}) {
  const m = J.m; let message = '';
  const rendu = () => {
    const a = fiche && art.trouver(m, fiche);
    return `${a ? '' : `<h1>${esc(m.orgs.joueur.nomClub ?? m.orgs.joueur.nom)}</h1>`}<div class="onglets" role="tablist">${ONGLETS.map(([id, n]) => `<button role="tab" aria-selected="${id === onglet}" data-a="onglet:${id}">${n}</button>`).join('')}</div>${message ? `<p class="alerte" role="status">${esc(message)}</p>` : ''}${a ? ficheArtiste(J, a) : ONGLETS.find(([id]) => id === onglet)[2](J)}<div class="actions"><button class="bouton second" data-v="ok">Fermer le carnet</button></div>`;
  };
  const actions = {
    onglet: (id) => { onglet = id; fiche = null; },
    artiste: (id) => { onglet = 'artistes'; fiche = id; },
    suivre: (id) => { const a = art.trouver(m, id), suivi = basculerSuivi(J.memo, a); annoncer(suivi ? `Tu suis ${a.nom}` : `Tu ne suis plus ${a.nom}`, suivi ? 'plus' : ''); },
    monter: (lieu, id) => C.ordonner(m, lieu, id, -1),
    retirer: (lieu, id) => C.retirer(m, lieu, id),
    reprendre: (lieu) => {
      const neuf = !S.programme(m, lieu), r = reprendre(m, lieu); if (!r.ok) { message = r.motif; return; }
      J.passer(neuf ? 20 : 15); message = raconterReprise(m, lieu, r);
    },
  };
  const reponse = await panneau(rendu(), {
    echap: 'ok',
    surClic: (a, bouton, p) => {
      const [nom, x, y] = a.split(':'); if (['appeler', 'spectacle', 'festival'].includes(nom)) return void quitterPanneau(a);
      const haut = nom === 'onglet' || nom === 'artiste' || nom === 'reprendre', defile = p.scrollTop; message = ''; actions[nom](x, y); p.innerHTML = typographier(rendu());
      p.scrollTop = haut ? 0 : defile; (p.querySelector(`[data-a="${a}"]`) ?? p).focus({ preventScroll: true, focusVisible: false });
    },
  });
  if (reponse.startsWith('spectacle:')) { const [, quoi, id] = reponse.split(':'); await agir(J, quoi, S.spectacles.spectacle(m, id)); return { onglet: 'projets' }; }
  if (reponse.startsWith('festival:')) { await (reponse.endsWith('annuler') ? annulerFestival : preparerFestival)(J); return { onglet: 'projets' }; }
  if (!reponse.startsWith('appeler')) return null;
  const [, lieu, id] = reponse.split(':'); await inviter(J, art.trouver(m, id), lieu, { telephone: true });
  return { onglet: 'artistes', fiche: id };
}
