// Le festival, vu du joueur : choisir un endroit et une date, composer l’affiche, attendre les réponses, regarder le ciel.
import * as S from '../sim/moteur.js';
import { FESTIVAL, SCENES_FESTIVAL } from '../sim/params.js';
import { dateTexte, moisCivil, MOIS } from '../sim/chronique.js';
import { annoncer, barre, barreEtat, confirmer, dire, esc, euros, formulaire, fourchette, jaugePublic, signe } from './ui.js';
import { boutonSuivre } from './suivre.js';
import { accord, contracter, de, liste, majuscule, nombre, ordinal, pluriel } from './francais.js';
import * as son from '../affichage/son.js';
const { art, festivals: F, commandes: C } = S;

export const monFestival = (m) => F.festivalDe(m, 'joueur');
const SAISONS = [2, 3, 4, 5, 6, 7, 8, 9]; // de mars à octobre ; le reste de l’année, on y pense
const defautDe = (f, scene) => (f?.derniere?.scene === scene ? f.derniere.reglages : null);

/** Pourquoi on ne peut pas encore lancer une édition, ou null. */
export function empecheFestival(m) {
  const f = monFestival(m); if (f?.projet) return 'Déjà en préparation'; if (f?.editions.length && m.t - f.editions.at(-1).t < 1) return 'L’équipe range encore'; return null;
}
function moisPossibles(m, scene) {
  const f = monFestival(m), l = []; for (let d = FESTIVAL.scenes[scene].delai; d <= FESTIVAL.avenir && l.length < 9; d++) if (SAISONS.includes(moisCivil(m.t + d)) && !(f?.editions.length && m.t + d - f.editions.at(-1).t < 8)) l.push(m.t + d); return l;
}
const etatDuCiel = (p) => (p < 0.31 ? 'Il pleut un jour sur trois.' : p < 0.41 ? 'Il pleut deux jours sur cinq.' : 'Il pleut presque un jour sur deux.');

export async function preparerFestival(J) {
  const m = J.m, f = monFestival(m), px = m.national.prix, avant = f?.derniere;
  // D’abord l’endroit, puis la date et l’affiche. Deux écrans, un seul aperçu.
  const premier = await formulaire(`<h1>${f ? `${ordinal(f.editions.length + 1)} édition ${esc(F.duFestival(f.nom))}` : 'Un festival à Mulhouse'}</h1><p>${f ? `Renommée ${Math.round(f.renommee)} sur 100. ${f.equipe < 0.5 ? 'L’équipe est encore fatiguée de la dernière fois.' : 'L’équipe est d’attaque.'}` : 'Un rendez-vous par an. La première fois, personne ne l’attend : commence à ta taille.'}</p>`, [
    ['scene', 'Où', Object.entries(FESTIVAL.scenes).map(([id, x]) => [id, x.titre, !moisPossibles(m, id).length]), avant?.scene ?? 'square'], ['jours', 'Combien de jours', FESTIVAL.jours.map((n) => [n, n]), avant?.reglages?.jours ?? 1]],
  (x) => { const s = FESTIVAL.scenes[x.scene], n = +x.jours; return `<strong>${nombre(SCENES_FESTIVAL[x.scene].places)} places par jour</strong><p>Scène, son et sécurité : ${euros((s.fixe + s.jour * n) * px)}, avant les artistes.</p><p>${s.delai} mois de préparation au moins. ${s.air > 0.8 ? 'En plein air : tout dépendra du ciel.' : s.air > 0.5 ? 'À moitié dehors : la pluie coûte cher, sans tout noyer.' : 'Surtout à l’abri.'}</p><p>${n * FESTIVAL.passages} passages à remplir, avec ${s.tetes > 1 ? `jusqu’à ${s.tetes} têtes d’affiche` : 'une tête d’affiche au plus'}.</p>`; },
  'Continuer', f ? {} : { texte: ['nom', 'Nom du festival', 'Les Éclats du Bollwerk'], bloque: (x) => !x.nom?.trim() });
  if (!premier) return; const { scene } = premier, jours = +premier.jours, s = FESTIVAL.scenes[scene], dates = moisPossibles(m, scene), d = defautDe(f, scene), quand = dates.find((t) => [5, 6].includes(moisCivil(t))) ?? dates[0], nom = premier.nom?.trim() ?? f.nom;
  const lire = (x) => ({ nom, scene, jours, t: +x.t, prix: +x.prix, tetes: (x.tetes ?? []).filter((id) => F.tetesPossibles(m, +x.t).some((y) => y.id === id)), jeunes: +x.jeunes, partenaire: x.partenaire, abri: x.abri === 'oui', com: x.com, mairie: x.mairie === 'oui' });
  // La liste réunit ceux qui sont libres au moins un des mois possibles ; l’aperçu dit qui ne l’est pas à la date choisie.
  const tetes = [...new Map(dates.flatMap((t) => F.tetesPossibles(m, t).map((y) => [y.id, y])).filter(([, y]) => y.cachet < Math.max(4000 * px, m.orgs.joueur.tresorerie * 0.8))).values()].sort((a, b) => (b.pays ? 1 : 0) - (a.pays ? 1 : 0) || b.vedette - a.vedette).slice(0, 8);
  const apercu = (x) => {
    const y = lire(x), v = F.verifierFestival(m, y); if (!v.ok) return `<strong>${esc(v.motif)}</strong>`; const p = F.previsionFestival(m, v.p), absents = (x.tetes ?? []).filter((id) => !y.tetes.includes(id)).map((id) => tetes.find((z) => z.id === id)?.nom);
    return `<strong>${signe(p.soldeBas)} à ${signe(p.soldeHaut)}</strong><p>Le plus probable : ${signe(p.solde)}.</p><h3>Public en tout</h3>${jaugePublic({ places: p.capacite, bas: p.bas, haut: p.haut })}
      ${absents.length ? `<p>${esc(liste(absents))} : pas libre ce mois-là.</p>` : ''}<p>${p.lignes.map(([n, c]) => `${n} : ${euros(c)}`).join('<br>')}<br><strong>${euros(p.acompte)} d’acomptes aujourd’hui</strong>, le reste le jour venu. Tu as ${euros(m.orgs.joueur.tresorerie)}.</p>
      <p>${etatDuCiel(p.pluie)}${p.gene.length ? ` Le même mois : ${esc(liste(p.gene.map((g) => g.ville)))}.` : ' Aucun autre grand festival d’humour ce mois-là.'}${y.mairie ? ` La mairie dira oui ${p.chanceAide > 0.7 ? 'sans doute' : p.chanceAide > 0.4 ? 'une fois sur deux' : 'si elle est de très bonne humeur'}.` : ''}</p>`;
  };
  const v = await formulaire(`<h1>${esc(nom)}</h1><p>${s.titre}, ${pluriel(jours, 'jour')}. Une tête d’affiche réservée tôt coûte moins cher.</p>`, [
    ['t', 'Quand', dates.map((t) => [t, majuscule(dateTexte(t))]), quand], ['prix', 'Entrée par jour', FESTIVAL.prix.map((p) => [Math.round(p * px), p ? euros(p * px) : 'Gratuit']), d ? Math.round(FESTIVAL.prix.reduce((b, p) => (Math.abs(p * px - d.prix) < Math.abs(b * px - d.prix) ? p : b)) * px) : 0],
    ...(tetes.length ? [['tetes', `Tête${s.tetes > 1 ? 's' : ''} d’affiche, ${s.tetes} au plus`, tetes.map((y) => [y.id, `${y.nom}, ${euros(y.cachet)}`]), [], s.tetes]] : []), ['jeunes', 'Jeunes à découvrir', FESTIVAL.jeunes.map((n) => [n, n || 'Aucun']), d?.jeunes ?? 4],
    ['partenaire', 'Partenaire', [['aucun', 'Personne'], ...Object.entries(FESTIVAL.partenaires).map(([id, y]) => [id, y.nom.split(',')[0], (f?.renommee ?? 0) < (y.seuil ?? 0) * 0.7])], d?.partenaire ?? 'commercants'], ['com', 'Faire savoir', Object.entries(FESTIVAL.com).map(([id, y]) => [id, y.nom]), d?.com ?? 'normal'],
    ...(s.air > 0.5 ? [['abri', 'Chapiteaux', [['non', 'Parier sur le ciel'], ['oui', 'En louer']], d?.abri ? 'oui' : 'non']] : []), ['mairie', 'Aide de la mairie', [['oui', 'La demander'], ['non', 'S’en passer']], 'oui']],
  apercu, 'Annoncer le festival', { bloque: (x) => { const r = F.verifierFestival(m, lire(x)); return !r.ok || F.previsionFestival(m, r.p).acompte > m.orgs.joueur.tresorerie; } });
  if (!v) return; const x = lire(v), p = F.previsionFestival(m, F.verifierFestival(m, x).p);
  if (!await confirmer(x.nom, `En ${dateTexte(x.t)}, ${SCENES_FESTIVAL[scene].ou}. Tu verses ${euros(p.acompte)} maintenant et tu t’engages sur ${euros(p.total)}.${p.soldeBas < 0 ? ` Si tout se passe mal, tu perdras ${euros(-p.soldeBas)}.` : ''}`, 'Annoncer', 'Réfléchir encore')) return;
  const r = C.annoncerFestival(m, x); if (!r.ok) { son.echec(); return void annoncer(contracter(r.motif)); }
  J.passer(60); son.succes(); await dire(x.nom, f ? 'Le même numéro de téléphone que l’an dernier. La même personne décroche. « Je me disais bien. »' : 'Tu l’as dit à voix haute, avec une date. C’est comme ça que les choses commencent à exister, et que les ennuis arrivent.', ['Sortir le grand calendrier']);
}
export async function annulerFestival(J) {
  const m = J.m, f = monFestival(m); if (!f?.projet) return; if (!await confirmer(f.nom, `Annuler l’édition ${de(dateTexte(f.projet.t))} ? Les acomptes sont perdus, les partenaires seront remboursés, et la ville s’en souviendra.`, 'Annuler le festival', 'Tenir bon')) return;
  const r = C.annulerFestival(m); annoncer(r.ok ? 'Le festival est annulé' : contracter(r.motif));
}
/** Devant le square : le lieu où l’idée vient. */
export async function auSquare(J) {
  const m = J.m, f = monFestival(m), p = f?.projet, e = f?.editions.at(-1), off = empecheFestival(m);
  const texte = p ? `${f.nom}, ${p.t === m.t ? 'c’est ce mois-ci. On installe déjà des barrières, dans un ordre mystérieux' : `c’est en ${dateTexte(p.t)}. Pour l’instant, il y a deux pigeons et une partie d’échecs`}.` : e ? `L’herbe a repoussé. En ${MOIS[moisCivil(e.t)]}, ${pluriel(e.public, 'personne')} ${e.public > 1 ? 'étaient' : 'était'} là. On retrouve encore des gobelets.` : 'Une pelouse, trois bancs, une tour. Un merle s’entraîne. Il a un vrai sens du silence.\n\nOn imagine assez bien une scène, là, entre les deux platanes.';
  const l = [[{ t: f ? 'Préparer la prochaine édition' : 'Imaginer un festival ici', note: '60 min', off }, 'preparer'], ...(p ? [[{ t: 'Annuler l’édition' }, 'annuler']] : []), [{ t: 'Écouter le merle' }, null]], [, quoi] = l[await dire('Square du Bollwerk', texte, l.map((x) => x[0]))]; if (quoi === 'preparer') await preparerFestival(J); if (quoi === 'annuler') await annulerFestival(J);
}

// ---------- Carnet ----------
export function carnetFestival(m) {
  const f = monFestival(m); if (!f) return `<h2>Un festival</h2><p>Un rendez-vous par an, préparé des mois à l’avance. Cela commence avec une scène au square et 1 500 €.</p><div class="rangee"><button class="bouton second" data-a="festival:preparer">Imaginer un festival</button></div>`;
  const p = f.projet, prev = p && F.previsionFestival(m, p), reste = p ? p.t - m.t : 0, off = empecheFestival(m);
  return `<h2>${esc(f.nom)}</h2><table><tr><td>Renommée</td><td style="width:45%">${barre(f.renommee / 100, true)}</td><td class="n">${Math.round(f.renommee)}</td></tr><tr><td>Énergie de l’équipe</td><td>${barreEtat(f.equipe)}</td><td></td></tr>${f.usure > 0.1 ? `<tr><td>Impression de déjà-vu</td><td>${barre(f.usure)}</td><td></td></tr>` : ''}</table>
    ${p ? `<p><strong>${ordinal(f.editions.length + 1)} édition en ${dateTexte(p.t)}</strong>, ${SCENES_FESTIVAL[p.scene].ou}, ${pluriel(p.jours, 'jour')}, ${p.prix ? euros(p.prix) : 'gratuit'}. ${p.tetes.length ? `Avec ${esc(liste(p.tetes.map((x) => x.nom)))}.` : 'Sans tête d’affiche.'} ${reste ? `Encore ${reste} mois.` : '<strong>C’est ce mois-ci.</strong>'}</p>
      <p>Public prévu : ${fourchette(prev.bas, prev.haut)} pour ${nombre(prev.capacite)} places. ${p.partenaire === 'aucun' ? '' : `Partenaire : ${p.sponsor === null ? 'réponse en attente' : p.sponsor ? `${euros(p.sponsor)} reçus` : 'a dit non'}. `}${p.mairie ? `Mairie : ${p.aide === null ? 'vote un mois avant' : p.aide ? `${euros(p.aide)} reçus` : 'a dit non'}.` : ''}</p>` : ''}
    <div class="rangee">${p ? '<button class="bouton second" data-a="festival:annuler">Annuler cette édition</button>' : `<button class="bouton" data-a="festival:preparer" ${off ? 'disabled' : ''}>Préparer la prochaine édition</button>${off ? `<span class="doux">${off}.</span>` : ''}`}</div>
    ${f.editions.length ? `<div class="defile"><table><tr><th>Édition</th><th>Lieu</th><th class="n">Public</th><th class="n">Note</th><th class="n">Résultat</th><th>Prix du jury</th></tr>${[...f.editions].reverse().slice(0, 12).map((e, i) => `<tr><td>${ordinal(f.editions.length - i)}, ${e.an}</td><td>${esc(FESTIVAL.scenes[e.scene].titre)}</td><td class="n">${nombre(e.public)}</td><td class="n">${e.note}</td><td class="n ${e.solde < 0 ? 'moins-v' : 'plus-v'}">${signe(e.solde)}</td><td>${esc(e.laureatNom ?? '')}</td></tr>`).join('')}</table></div>` : ''}`;
}

// ---------- Bilan ----------
const NOMS_JOURS = { 1: ['Samedi'], 2: ['Samedi', 'Dimanche'], 3: ['Vendredi', 'Samedi', 'Dimanche'], 4: ['Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] };
export function bilanFestivals(J, l, listeCauses) {
  const m = J.m; return l.map((x) => {
    const laureat = x.laureat && art.trouver(m, x.laureat), venu = x.arrive && art.trouver(m, x.arrive);
    return `<h2>${esc(x.nom)}, ${ordinal(x.edition)} édition</h2><div class="bilan-tete"><span class="note-geante">${nombre(x.public)}</span><p><strong>Personnes en ${pluriel(x.jours.length, 'jour')}</strong><br>${majuscule(SCENES_FESTIVAL[x.scene].ou)}, pour ${nombre(x.capacite)} places. Satisfaction de ${x.note} sur 100. <span class="${x.solde < 0 ? 'moins-v' : 'plus-v'}">${signe(x.solde)}</span></p></div>
      <p>${x.jours.map((j, i) => `${NOMS_JOURS[x.jours.length][i]} : ${nombre(j.n)}${j.pluie ? ', sous la pluie' : ''}`).join('<br>')}</p>${laureat ? `<p><strong>Prix du jury : ${esc(laureat.nom)}.</strong> ${boutonSuivre(J.memo, laureat)}</p>` : ''}${venu ? `<p>${esc(venu.nom)} est ${accord(venu.femme, 'venu', 'venue')} de ${esc(venu.origine)} et reste à Mulhouse. ${boutonSuivre(J.memo, venu)}</p>` : ''}
      <h3>Ce qui a rempli la place <span class="doux">(personnes par jour)</span></h3>${listeCauses(x.causes.venue)}<h3 style="margin-top:12px">Ce qui a plu ou déplu <span class="doux">(points)</span></h3>${listeCauses(x.causes.rire)}
      <p>Renommée : ${Math.round(x.renommee[0])} → <strong>${Math.round(x.renommee[1])}</strong>. ${x.equipe < 0.45 ? '<span class="moins-v">L’équipe est épuisée. Il lui faudra du temps, ou des renforts.</span>' : ''}</p><p class="doux">Le résultat compte les acomptes versés à l’avance et les aides déjà reçues.</p>`;
  }).join('');
}
