// Le bilan du mois : ce qui s’est passé, pourquoi, et ce que cela change. Après plusieurs mois d’absence, il les résume.
import * as S from '../sim/moteur.js';
import { bilanAnnuel, dateTexte, MOIS, moisCivil } from '../sim/chronique.js';
import { $, annoncer, esc, euros, panneau, signe } from './ui.js';
import { basculerSuivi } from './memoire.js';
import { boutonSuivre } from './suivre.js';
import { bilanFestivals } from './festival.js';
import { nomLieu } from './acces.js';
import { bilanSpectacles } from './spectacles.js';
import { au, contracter, de, le, libellePoste, liste, majuscule, nombre, ordinal, pluriel, s } from './francais.js';
const { art } = S;

const arrondi = (v, facteur = 1) => Math.round(v * facteur * 10) / 10;
const variation = (v, facteur = 1) => { const x = arrondi(v, facteur); return x === 0 ? '<span class="doux">stable</span>' : `<span class="${x < 0 ? 'moins-v' : 'plus-v'}">${x > 0 ? '+' : '−'}${nombre(Math.abs(x), 1)}</span>`; };

/** Les causes d’un résultat, de la plus forte à la plus faible. */
export function listeCauses(causes, combien = 5) {
  const l = (causes ?? []).filter((c) => Math.round(c.effet) !== 0).sort((x, y) => Math.abs(y.effet) - Math.abs(x.effet)).slice(0, combien);
  return `<ul class="causes">${l.map((c) => `<li><b class="${c.effet < 0 ? 'moins-v' : 'plus-v'}">${c.effet > 0 ? '+' : '−'}${nombre(Math.abs(Math.round(c.effet)))}</b><span>${esc(contracter(c.texte))}</span></li>`).join('')}</ul>`;
}
const aDesCauses = (l) => l?.some((c) => Math.round(c.effet) !== 0);

function soiree(m, x, b) {
  const gain = arrondi(b.apres.culture - b.avant.culture), complet = x.parDate >= x.places;
  const suite = x.solde < 0 && gain > 0 ? ' Tu as perdu de l’argent, mais la ville y a gagné.' : '';
  const solo = x.spectacle && S.spectacles.spectacle(m, x.spectacle);
  return `<h2>${esc(majuscule(nomLieu(m, x.lieu)))}${solo ? `, « ${esc(solo.titre)} »` : ''}</h2>
    <div class="bilan-tete"><span class="note-geante">${x.satisfaction}</span><p><strong>Satisfaction sur 100.</strong><br>${complet ? 'Complet : ' : ''}${pluriel(x.parDate, 'personne')} par soir pour ${nombre(x.places)} places${x.dates > 1 ? `, ${x.dates} dates` : ''}.${x.refuses ? ` ${pluriel(x.refuses, 'personne')} n’${x.refuses > 1 ? 'ont' : 'a'} pas pu entrer.` : ''}${suite}</p></div>
    ${aDesCauses(x.causes?.venue) ? `<h3>Ce qui a fait venir <span class="doux">(personnes par soir)</span></h3>${listeCauses(x.causes.venue)}` : ''}
    ${aDesCauses(x.causes?.rire) ? `<h3 style="margin-top:12px">Ce qui a fait rire <span class="doux">(points)</span></h3>${listeCauses(x.causes.rire)}` : ''}`;
}
const artistes = (m, b) => (b.progres.length ? `<h2>Tes artistes</h2><table>${b.progres.map((p) => { const a = art.trouver(m, p.id); return a ? `<tr><td>${esc(a.nom)}</td><td class="n">passage à ${p.qualite}</td><td class="n">niveau ${variation(p.gain)}</td></tr>` : ''; }).join('')}</table>` : '');

function moisProchain(m, clotures) {
  const oui = clotures.at(-1).b.reconduits ?? [], perdus = new Map(clotures.flatMap((c) => c.b.nonReconduits ?? []).map((x) => [x.lieu, x])), non = [...perdus.values()].filter((x) => !oui.includes(x.lieu));
  if (!oui.length && !non.length) return '';
  return `<h2>Le mois prochain</h2>
    ${oui.length ? `<p><strong>Reconduit${s(oui.length)} : ${esc(liste(oui.map((l) => le(nomLieu(m, l)))))}.</strong> Mêmes soirs, même prix, et les artistes encore libres.</p>` : ''}
    ${non.map((x) => `<p><strong>${esc(majuscule(au(nomLieu(m, x.lieu))))}, rien n’est réservé.</strong> ${esc(majuscule(contracter(x.motif ?? '')))}${/[.!?»]$/.test(x.motif ?? '.') ? '' : '.'} Tu peux tout reprendre en un geste depuis le carnet.</p>`).join('')}`;
}
const promesses = (l) => (l.length ? `<h2>Tes promesses</h2>${l.map((p) => `<p><span class="${p.tenue ? 'plus-v' : 'moins-v'}">${p.tenue ? 'Tenue.' : 'Oubliée.'}</span> ${esc(p.texte)}</p>`).join('')}` : '');
const suivis = (l) => (l.length ? `<h2>Des nouvelles de tes favoris</h2><ul class="causes">${l.map((n) => `<li style="grid-template-columns:auto 1fr"><strong>${esc(n.nom)}</strong><span>${esc(contracter(n.texte))}</span></li>`).join('')}</ul>` : '');

/** Le récit de l’année, une page à part à la fin de décembre. annee : { an, lignes: [{ t, texte, poids }] }. */
export function afficherAnnee(J, { an, lignes }) {
  const m = J.m, x = bilanAnnuel(m).find((y) => y.annee === an) ?? { miens: 0, spectateurs: 0, solde: 0, rang: m.rang }, avant = bilanAnnuel(m).find((y) => y.annee === an - 1);
  const evolution = avant && avant.rang !== x.rang ? ` Mulhouse ${x.rang < avant.rang ? 'monte' : 'descend'} de la ${ordinal(avant.rang)} à la ${ordinal(x.rang)} place des villes de l’humour.` : ` Mulhouse est la ${ordinal(x.rang)} ville de l’humour.`;
  return panneau(`<h1>${an}, ${lignes.length > 1 ? `l’année en ${lignes.length} moments` : 'une année calme'}</h1>
    <p style="margin:8px 0 18px">${x.miens ? `${pluriel(x.miens, 'spectateur')} chez toi, sur ${nombre(x.spectateurs)} en ville.` : 'Aucun spectateur chez toi cette année.'} Résultat : ${signe(x.solde)}.${evolution}</p>
    ${lignes.length ? `<ul class="recit annee">${lignes.map((l) => `<li>${l.t === null ? '' : `<time>${majuscule(MOIS[moisCivil(l.t)])}</time>`}<span class="${l.poids > 2 ? 'fort' : ''}">${esc(l.texte)}</span></li>`).join('')}</ul>` : '<p>Il ne s’est rien passé que l’on puisse raconter. C’est une information.</p>'}
    <div class="actions"><button class="bouton" data-v="ok">Commencer ${an + 1}</button></div>`, { etroit: true, echap: 'ok', entree: 'ok' });
}

function comptes(b, clotures) {
  const parPoste = new Map(); for (const c of clotures) for (const [n, v] of c.b.lignes) parPoste.set(n, (parPoste.get(n) ?? 0) + v);
  const total = clotures.reduce((t, c) => t + c.b.solde, 0);
  return `<h2>Les comptes</h2><table>${[...parPoste].map(([n, v]) => `<tr><td>${esc(libellePoste(n))}</td><td class="n">${signe(v)}</td></tr>`).join('')}<tr><td><strong>Résultat ${clotures.length > 1 ? 'de la période' : 'du mois'}</strong></td><td class="n"><strong>${signe(total)}</strong></td></tr><tr><td>En caisse</td><td class="n">${euros(b.tresorerie)}</td></tr></table>`;
}
function mouvements(avant, apres) {
  return `<h2>Ce qui a bougé</h2><table><tr><td>Ta réputation (qualité perçue)</td><td class="n">${variation(apres.reputation - avant.reputation)}</td></tr><tr><td>Ta notoriété (qui te connaît)</td><td class="n">${variation(apres.notoriete - avant.notoriete, 100)}</td></tr><tr><td>Culture stand-up de la ville</td><td class="n">${variation(apres.culture - avant.culture)}</td></tr><tr><td>Relation avec la mairie</td><td class="n">${variation(apres.relation - avant.relation, 100)}</td></tr>${apres.rang !== avant.rang ? `<tr><td>Mulhouse, ville de l’humour</td><td class="n">${ordinal(avant.rang)} → <strong>${ordinal(apres.rang)}</strong></td></tr>` : ''}</table>`;
}
const resumePeriode = (clotures) => {
  const soirees = clotures.flatMap((c) => c.b.soirees), publicTotal = soirees.reduce((t, x) => t + x.total, 0);
  return `<h2>Pendant ton absence</h2><p>${soirees.length ? `${pluriel(soirees.reduce((t, x) => t + x.dates, 0), 'soir')} joué${s(soirees.reduce((t, x) => t + x.dates, 0))}, ${pluriel(publicTotal, 'spectateur')}, satisfaction moyenne de ${nombre(soirees.reduce((t, x) => t + x.satisfaction, 0) / soirees.length)} sur 100.` : 'Aucune soirée. Le micro est resté dans son étui.'}</p>`;
};

/** clotures : [{ b, promesses, suivis, annee }], un élément par mois écoulé. */
export function afficherBilan(J, clotures) {
  const m = J.m, { b } = clotures.at(-1), plusieurs = clotures.length > 1, avant = clotures[0].b.avant;
  const nouvelles = clotures.flatMap((c) => c.b.nouvelles).sort((x, y) => y.poids - x.poids).slice(0, plusieurs ? 10 : 6);
  return panneau(`<h1>${b.faillite ? 'Faillite' : plusieurs ? `${majuscule(de(clotures[0].b.date))} à ${b.date}` : `Bilan ${de(b.date)}`}</h1>
    ${b.faillite ? '<p>Les comptes sont vides et les créanciers sont passés. Tu perds tes locaux, pas ton carnet d’adresses. Beaucoup d’histoires commencent ici.</p>' : ''}
    <div class="deux"><div>
      ${plusieurs ? resumePeriode(clotures) : ''}
      ${b.soirees.length ? b.soirees.map((x) => soiree(m, x, b)).join('') : plusieurs || b.spectacles?.some((x) => x.dates) || b.festivals?.length ? '' : '<h2>Pas de soirée ce mois-ci</h2><p>Le micro est resté dans son étui.</p>'}
      ${bilanFestivals(J, clotures.flatMap((c) => c.b.festivals ?? []), listeCauses)}
      ${bilanSpectacles(m, b.spectacles ?? [], listeCauses)}
      ${artistes(m, b)}
    </div><div>${suivis(clotures.flatMap((c) => c.suivis))}${promesses(clotures.flatMap((c) => c.promesses))}${moisProchain(m, clotures)}${comptes(b, clotures)}${mouvements(avant, b.apres)}</div></div>
    ${nouvelles.length ? `<h2>On en parle en ville</h2><ul class="recit">${nouvelles.map((n) => { const a = n.ref && art.trouver(m, n.ref); return `<li style="grid-template-columns:1fr auto"><span class="${n.poids > 2 ? 'fort' : ''}">${esc(contracter(n.texte))}</span>${a && a.statut !== 'retraite' ? boutonSuivre(J.memo, a) : ''}</li>`; }).join('')}</ul>` : ''}
    <div class="actions"><button class="bouton" data-v="ok">Passer à ${dateTexte(m.t)}</button></div>`, {
    echap: 'ok', entree: 'ok',
    surClic: (action, bouton) => { // suivre un artiste directement depuis une nouvelle
      const a = art.trouver(m, action.split(':')[1]); if (!a) return;
      const suivi = basculerSuivi(J.memo, a); for (const x of document.querySelectorAll(`#panneau [data-a="${action}"]`)) x.outerHTML = boutonSuivre(J.memo, a);
      annoncer(suivi ? `Tu suis ${a.nom}` : `Tu ne suis plus ${a.nom}`, suivi ? 'plus' : ''); $(`#panneau [data-a="${action}"]`)?.focus();
    },
  });
}
