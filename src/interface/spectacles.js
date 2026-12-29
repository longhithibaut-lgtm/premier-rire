// Produire : proposer une heure à un artiste, roder dans les salles, partir en tournée, savoir s’arrêter.
// L’aperçu vient toujours du moteur, avec la même marge d’erreur que le vrai mois.
import * as S from '../sim/moteur.js';
import { LIEUX, JOURS, SPECTACLE } from '../sim/params.js';
import { dateTexte } from '../sim/chronique.js';
import { annoncer, barre, barreEtat, confirmer, dire, esc, euros, formulaire, fourchette, jaugePublic, signe } from './ui.js';
import { piocher } from './memoire.js';
import { nomLieu, pct } from './acces.js';
import { accord, au, contracter, de, liste, majuscule, nombre, pluriel } from './francais.js';
import * as son from '../affichage/son.js';
const { art, eco, spectacles: P, commandes: C } = S;

const moi = (J) => J.m.orgs.joueur, artisteDe = (m, x) => art.trouver(m, x.artiste);
export const mesSpectacles = (m) => P.enProduction(m, 'joueur');
const reussi = (r) => { if (!r.ok) { son.echec(); annoncer(contracter(r.motif)); } return r.ok; };

const TEXTES = {
  oui: ['« Une heure ? À moi ? » Long silence. « J’ai déjà la fin. Il me manque tout le reste. »', '« J’attendais que quelqu’un le propose. J’avais aussi prévu de refuser, une fois, pour la forme. »', '« Soixante minutes. Ma mère n’a jamais tenu soixante minutes. » Une poignée de main. Elle tremble un peu.'],
  depart: ['Trois valises, un tabouret, et une liste de villes que personne ne sait placer sur une carte.', 'Le régisseur a collé un sourire sur la vitre arrière du camion. À l’envers.', 'On répète la fin sur le quai. Un contrôleur applaudit. Il composte quand même.'],
};

// ---------- Proposer ----------
export async function proposerSpectacle(J, a) {
  const m = J.m, metteurs = P.metteursLibres(m), titres = P.titresPossibles(m, a), Il = accord(a.femme, 'Il', 'Elle'), voulue = P.devis(m, a, { ecriture: 3, creation: 'modeste', metteur: null }).partVoulue, parts = [0.3, 0.4, 0.5, 0.6, 0.7], plancher = parts.find((x) => x >= voulue - 0.001) ?? 0.7;
  const reglages = (x) => ({ ecriture: +x.ecriture, creation: x.creation, metteur: metteurs.find((y) => y.profil === x.metteur) ?? null, part: +x.part });
  const apercu = (x) => {
    const r = reglages(x), d = P.devis(m, a, r);
    return `<strong>Un spectacle entre ${d.qualite[0]} et ${d.qualite[1]}, une fois rodé</strong><p>Aujourd’hui, ${esc(a.nom)} joue à ${Math.round(art.niveau(a))}. ${a.passages < SPECTACLE.plafond.matiere ? `Avec ${pluriel(a.passages, 'date')} de scène seulement, une heure sera difficile à remplir.` : 'La matière est là.'}</p>
      <p>${d.lignes.map(([n, v]) => `${n} : ${euros(v)}`).join('<br>')}<br><strong>${euros(d.total)} avant la première.</strong> Tu as ${euros(moi(J).tresorerie)}.</p>
      ${r.metteur ? `<p>${esc(r.metteur.nom)}. ${r.metteur.devise} ${r.metteur.convient}</p>` : ''}
      <p>${r.part < voulue - 0.03 ? `${Il} n’acceptera pas moins de ${pct(plancher)}.` : 'Sa part grandira si la France se met à connaître son nom.'} Ensuite viendront une douzaine de dates de rodage ici, puis la route. La plupart des spectacles perdent de l’argent.</p>`;
  };
  const v = await formulaire(`<h1>Une heure ${de(a.nom)}</h1><p>Tu produis, ${accord(a.femme, 'il', 'elle')} écrit. Pendant l’écriture, tu verses une avance chaque mois.</p>`, [
    ['ecriture', 'Temps d’écriture', [2, 3, 4, 6].map((n) => [n, `${n} mois`]), 3], ['metteur', 'Mise en scène', [['aucun', 'Personne'], ...metteurs.map((x) => [x.profil, `${x.nom}, ${euros(x.cout)}`])], 'aucun'],
    ['creation', 'Création', Object.entries(SPECTACLE.creation).map(([id, x]) => [id, x.nom]), 'modeste'], ['part', 'Sa part de la recette', parts.map((x) => [x, pct(x)]), plancher]],
  apercu, 'Lui proposer', { texte: ['titre', 'Titre du spectacle', titres[0].slice(0, 26)], bloque: (x) => !x.titre?.trim() || P.devis(m, a, reglages(x)).total > moi(J).tresorerie * 1.5 });
  if (!v) return null; J.passer(30);
  const r = C.monterSpectacle(m, a.id, { titre: titres.find((t) => t.slice(0, 26) === v.titre) ?? v.titre, ecriture: +v.ecriture, creation: v.creation, metteur: v.metteur === 'aucun' ? null : v.metteur, part: +v.part });
  if (!r.ok) { son.echec(); return `« Une heure… » ${contracter(r.motif)}`; }
  son.succes(); annoncer(`« ${v.titre} » est en écriture`, 'plus'); return piocher(J.memo, 'spectacle-oui', TEXTES.oui);
}

// ---------- Roder dans une salle ----------
export const datesIci = (m, lieu) => moi({ m }).programmes.find((p) => p.lieu === lieu && p.spectacle) ?? null;
export const aRoder = (m) => mesSpectacles(m).filter((x) => x.phase !== 'ecriture' && artisteDe(m, x)?.ville === 'Mulhouse');
const prixIci = [0, 5, 8, 12, 16, 22];
export async function programmerIci(J, lieu, x) {
  const m = J.m, o = moi(J), a = artisteDe(m, x), avant = P.datesLocales(m, x.id), libres = JOURS.filter((j) => S.joursLibres(m, lieu).includes(j)); if (!libres.length) { await dire(LIEUX[lieu].patron ?? 'Agenda', 'Tous les soirs sont déjà pris ce mois-ci.'); return; }
  const max = Math.min(S.datesMax(m, lieu), 8) - (S.programme(m, lieu) && !eco.estBail(o, lieu) ? S.programme(m, lieu).dates : 0), dates = [1, 2, 3, 4, 6, 8].filter((d) => d <= Math.max(1, max));
  const apercu = (v) => {
    const p = P.programmeSpectacle(m, x, { lieu, dates: +v.dates, prix: +v.prix, jour: v.jour }), r = S.prevoir(m, o, { ...p, com: m.tour.com }, eco.offresRivales(m)), solde = eco.somme(eco.chargesProgramme(m, o, p)) + eco.somme(eco.recettesProgramme(m, o, p, r, 55));
    return `<strong>${fourchette(r.bas, r.haut)} ${r.haut > 1 ? 'personnes' : 'personne'} par soir</strong><p>Environ ${signe(solde)} sur le mois.</p><p>${x.phase === 'rodage' ? `Le spectacle est à ${Math.round(x.qualite)} et peut monter vers ${Math.round(x.sommet)}. Il mûrit à chaque date, surtout devant du monde : une salle vide n’apprend presque rien.` : 'Le spectacle est déjà sur les routes. Ici, on vient voir l’enfant du pays.'}</p>`;
  };
  const v = await formulaire(`<h1>« ${esc(x.titre)} » ${esc(au(nomLieu(m, lieu)))}</h1><p>Une heure ${de(a.nom)}, ${accord(a.femme, 'seul', 'seule')} en scène. ${LIEUX[lieu].places} places.</p>`, [['jour', 'Soir', JOURS.map((j) => [j, majuscule(j), !libres.includes(j)]), avant?.jour && libres.includes(avant.jour) ? avant.jour : libres.includes('jeudi') ? 'jeudi' : libres[0]], ['dates', 'Dates ce mois-ci', dates.map((d) => [d, d]), dates.includes(2) ? 2 : 1], ['prix', 'Entrée', prixIci.map((p) => [p, p ? euros(p) : 'Au chapeau']), 5]], apercu, 'Réserver');
  if (!v) return; const r = C.programmerSpectacle(m, { id: x.id, lieu, dates: +v.dates, prix: +v.prix, jour: v.jour }); if (!reussi(r)) return;
  J.passer(20); son.succes(); annoncer(r.dates < +v.dates ? `${pluriel(r.dates, 'date')} seulement : ${a.nom} n’a pas plus de soirs libres` : `« ${x.titre} » est programmé`, 'plus');
}

// ---------- La route ----------
export async function reglerTournee(J, x) {
  const m = J.m, a = artisteDe(m, x), px = m.national.prix, J0 = SPECTACLE.jauges, avant = x.prochaine ?? x.tournee, part = !x.tournee, sage = P.meilleurPlan(m, x, P.rythmes(a)[Math.min(1, P.rythmes(a).length - 1)]).plan;
  const prix = [8, 12, 16, 20, 26, 34, 44].map((p) => Math.round(p * px)), proche = (p) => prix.reduce((b, y) => (Math.abs(y - p) < Math.abs(b - p) ? y : b));
  const plan = (v) => ({ jauge: v.jauge, dates: +v.dates, prix: +v.prix });
  const apercu = (v) => {
    const p = P.previsionTournee(m, x, plan(v)), y = plan(v), confort = SPECTACLE.fatigue.confort + a.perso.travail * SPECTACLE.fatigue.travail;
    return `<strong>${signe(p.soldeBas)} à ${signe(p.soldeHaut)} par mois</strong><h3>Public par date</h3>${jaugePublic({ places: p.places, bas: p.bas, haut: p.haut, seuil: p.seuil })}
      <p>${p.seuil === null ? '<strong>Même complet, ce format perd de l’argent.</strong>' : p.haut < p.seuil ? '<strong>Personne ne connaît encore assez ce nom pour remplir ces salles.</strong> Un texte vraiment rodé peut changer cela. Un texte vert, non.' : p.bas >= p.seuil ? 'Même un mauvais mois couvre les frais.' : 'Un bon mois couvre les frais. Un mauvais, non.'}</p>
      <p>Premières villes : ${esc(liste(p.villes.slice(0, 4)))}.</p>${y.dates > confort + 2 ? `<p>${y.dates} dates par mois, c’est beaucoup pour ${esc(a.nom)}. La fatigue s’accumulera.</p>` : ''}${y.jauge === 'zenith' ? `<p>Un producteur national avance les frais. Il garde ${pct(1 - J0.zenith.tienne)} des gains, et des pertes.</p>` : ''}
      ${part && x.rodees < 10 ? `<p>${x.rodees ? `Seulement ${pluriel(x.rodees, 'date')}` : 'Aucune date'} de rodage : la presse vient le premier mois, et elle n’attend pas.</p>` : ''}<p>Arrêter en cours de route coûterait environ ${euros(J0[y.jauge].frais * y.dates * SPECTACLE.arret * px)}.</p>`;
  };
  const v = await formulaire(`<h1>${part ? 'Partir avec' : 'La tournée de'} « ${esc(x.titre)} »</h1><p>${part ? 'Premières dates le mois prochain. Une fois parti, le rodage est terminé.' : `Les salles se réservent deux mois à l’avance : le changement prendra effet en ${dateTexte(m.t + SPECTACLE.delai)}.`}</p>`,
    [['jauge', 'Salles', Object.entries(J0).map(([id, y]) => [id, y.nom]), avant?.jauge ?? sage.jauge], ['dates', 'Dates par mois', P.rythmes(a).map((d) => [d, d]), avant && P.rythmes(a).includes(avant.dates) ? avant.dates : sage.dates], ['prix', 'Prix de la place', prix.map((p) => [p, euros(p)]), proche(avant?.prix ?? sage.prix)]], apercu, part ? 'Signer les dates' : 'Changer les prochaines dates');
  if (!v || !reussi(C.tourner(m, x.id, plan(v)))) return; J.passer(45); son.succes();
  if (part) await dire(a.nom, `${piocher(J.memo, 'spectacle-depart', TEXTES.depart)}\n\nPremières dates en ${dateTexte(m.t + 1)}.`, ['Agiter la main']); else annoncer('Les prochaines dates sont signées', 'plus');
}
export async function agir(J, quoi, x) {
  const m = J.m, a = artisteDe(m, x); if (quoi === 'tournee') return reglerTournee(J, x);
  if (quoi === 'ecrans') {
    const c = P.offreCaptation(m, x); if (!await confirmer('Les écrans', `Une chaîne et une plateforme proposent ${euros(c.prix)} pour filmer « ${x.titre} ». Le tournage te coûte ${euros(c.cout)}, et ${a.nom} touche ${euros(c.artiste)} de son côté.\n\nToute la France pourra le voir. Une bonne moitié du public estimera que c’est fait.`, 'Filmer et vendre')) return;
    if (reussi(C.capter(m, x.id))) { son.succes(); annoncer(`« ${x.titre} » est vendu aux écrans`, 'plus'); } return;
  }
  if (quoi === 'arreter') {
    const frais = P.fraisArret(m, x); if (!await confirmer(a.nom, x.phase === 'tournee' ? `Arrêter « ${x.titre} » après ${pluriel(x.dates, 'date')} ? ${frais ? `Les dates déjà signées coûteront ${euros(frais)}.` : 'Rien n’est encore signé.'}` : `Abandonner « ${x.titre} » avant qu’il ait vraiment vécu ? ${a.nom} ne l’oubliera pas. Ce qui est dépensé est dépensé.`, x.phase === 'tournee' ? 'Jouer la dernière' : 'Tout arrêter', 'Continuer')) return;
    if (!reussi(C.arreterSpectacle(m, x.id))) return; const l = P.raisons(m, x); await dire(`« ${x.titre} »`, `${pluriel(x.dates, 'date')}, ${pluriel(x.public, 'spectateur')}. Pour toi : ${signe(x.solde)}. Pour ${a.nom} : ${euros(x.gagne)}.${l.length ? `\n\n${l.join('\n')}` : ''}`, ['Ranger le tabouret']);
  }
}
export async function parlerDuSpectacle(J, a) {
  const m = J.m, x = P.spectacleDe(m, a); if (!x) return; const etat = x.phase === 'ecriture' ? `« J’en suis à la page neuf. Il y en a onze de trop. » Encore ${pluriel(Math.max(1, x.t + x.reglages.ecriture - m.t), 'mois', 'mois')} d’écriture.` : x.phase === 'rodage' ? `« ${x.qualite / x.sommet < 0.85 ? 'Il y a une très bonne demi-heure. Je cherche où.' : 'C’est prêt. Ne me demande pas si c’est prêt.'} » ${pluriel(x.rodees, 'date')} de rodage.` : `« ${x.fatigue > 0.5 ? 'Hier, j’ai dit bonsoir à un distributeur de billets.' : 'Je commence à aimer les gares.'} »`;
  const l = [...(x.phase !== 'ecriture' ? [[{ t: x.phase === 'rodage' ? 'Partir en tournée' : 'Changer les prochaines dates', note: '45 min' }, 'tournee']] : []), [{ t: 'Arrêter ce spectacle' }, 'arreter'], [{ t: 'Rien, continue' }, null]], [, quoi] = l[await dire(a.nom, `« ${x.titre} ».\n\n${etat}`, l.map((y) => y[0]))]; if (quoi) await agir(J, quoi, x);
}

// ---------- Carnet ----------
const mot = (v) => (v > 0.75 ? 'On en parle partout.' : v > 0.55 ? 'On en dit du bien.' : v > 0.38 ? 'On en parle un peu.' : 'On n’en dit pas grand bien.');
const etoiles = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const critiques = (l) => l.map((c) => `<p><span class="etoiles" aria-label="${c.etoiles} sur 5">${etoiles(c.etoiles)}</span> « ${esc(c.texte)} » <span class="doux">${esc(c.media)}</span></p>`).join('');
const bouton = (quoi, x, texte, second = true) => `<button class="bouton${second ? ' second' : ''}" data-a="spectacle:${quoi}:${x.id}">${esc(texte)}</button>`;
function fiche(m, x) {
  const a = artisteDe(m, x), h = x.comptes.at(-1), p = P.datesLocales(m, x.id), reste = Math.max(1, x.t + x.reglages.ecriture - m.t); let corps = '', gestes = [];
  if (x.phase === 'ecriture') { corps = `<p>En écriture, encore ${pluriel(reste, 'mois', 'mois')}${x.reglages.metteur ? `, avec ${esc(x.reglages.metteur.nom)}` : ''}. Avance : ${euros(P.avance(m, a))} par mois.</p>`; }
  if (x.phase === 'rodage') { corps = `<table><tr><td>Niveau du spectacle</td><td style="width:45%">${barre(x.qualite / 100, true)}</td><td class="n">${Math.round(x.qualite)}</td></tr><tr><td>Maturité</td><td>${barreEtat((x.qualite / x.sommet - 0.6) / 0.4)}</td><td class="n">${pct(x.qualite / x.sommet)}</td></tr></table><p>${pluriel(x.rodees, 'date')} de rodage. ${p ? `Ce mois-ci : ${pluriel(p.dates, 'date')} ${esc(au(nomLieu(m, p.lieu)))}, le ${p.jour}.` : `<span class="moins-v">Aucune date ce mois-ci.</span> Va voir un patron de salle.${x.attente > 1 ? ` ${esc(a.nom)} attend depuis ${x.attente} mois.` : ''}`}</p>`; gestes = [bouton('tournee', x, 'Partir en tournée', false)]; }
  if (x.phase === 'tournee') {
    const c = P.offreCaptation(m, x), T = x.tournee; corps = `<p>${T.depuis > m.t ? `Départ en ${dateTexte(T.depuis)}.` : `Sur les routes depuis ${dateTexte(T.depuis)}.`} ${SPECTACLE.jauges[T.jauge].nom}, ${pluriel(T.dates, 'date')} par mois, ${euros(T.prix)} la place.${x.prochaine ? ` À partir ${de(dateTexte(x.prochaine.t))} : ${SPECTACLE.jauges[x.prochaine.jauge].nom.toLowerCase()}, ${pluriel(x.prochaine.dates, 'date')}, ${euros(x.prochaine.prix)}.` : ''}</p>
      <table><tr><td>Niveau du spectacle</td><td style="width:45%">${barre(x.qualite / 100, true)}</td><td class="n">${Math.round(x.qualite)}</td></tr><tr><td>Bouche-à-oreille</td><td>${barreEtat(x.renommee)}</td><td>${mot(x.renommee)}</td></tr><tr><td>Énergie ${esc(de(a.nom.split(' ')[0]))}</td><td>${barreEtat(1 - x.fatigue)}</td><td></td></tr></table>${h ? `<p>Le mois dernier : ${nombre(Math.round(h.public / h.dates))} personnes par date, ${signe(h.solde)}. Depuis le début : ${pluriel(x.dates, 'date')}, ${pluriel(x.public, 'spectateur')}, <span class="${x.solde < 0 ? 'moins-v' : 'plus-v'}">${signe(x.solde)}</span>.</p>` : ''}`;
    gestes = [bouton('tournee', x, 'Changer les prochaines dates'), ...(!x.capte && T.depuis <= m.t && c.prix > c.cout * 0.5 ? [bouton('ecrans', x, `Vendre aux écrans (${euros(c.prix)})`)] : []), bouton('arreter', x, 'Jouer la dernière')];
  }
  return `<h2>« ${esc(x.titre)} », ${esc(a.nom)}</h2>${corps}${critiques(x.critiques.slice(-3))}<div class="rangee">${gestes.join('')}</div>`;
}
export function carnetSpectacles(m) {
  const vifs = mesSpectacles(m), finis = m.spectacles.filter((x) => x.org === 'joueur' && x.phase === 'fini').reverse();
  return `${vifs.map((x) => fiche(m, x)).join('')}${finis.length ? `<h2>Tes anciens spectacles</h2>${finis.map((x) => `<details><summary><strong>« ${esc(x.titre)} »</strong>, ${esc(artisteDe(m, x)?.nom ?? '')} <span class="${x.solde < 0 ? 'moins-v' : 'plus-v'}">${signe(x.solde)}</span></summary><p>${dateTexte(x.t)} à ${dateTexte(x.fin)}, ${pluriel(x.dates, 'date')}, ${pluriel(x.public, 'spectateur')}.</p>${P.raisons(m, x).map((t) => `<p>${esc(t)}</p>`).join('')}${critiques(x.critiques.slice(0, 2))}<ul class="recit">${x.etapes.slice(-8).map((e) => `<li><time>${dateTexte(e.t)}</time><span>${esc(e.texte)}</span></li>`).join('')}</ul></details>`).join('')}` : ''}`;
}

// ---------- Bilan ----------
export function bilanSpectacles(m, l, listeCauses) {
  return l.map((x) => {
    const sp = P.spectacle(m, x.id), a = sp && artisteDe(m, sp); if (!sp) return ''; const titre = `« ${esc(x.titre)} »`;
    if (x.phase === 'ecriture') return ''; if (x.ecrit) return `<h2>${titre} est écrit</h2><p>${esc(a.nom)} cherche une salle pour le roder. Réserve des dates chez un patron.</p>`; if (x.phase === 'repos') return `<h2>${titre} fait une pause</h2><p>Un mois de sommeil. Les salles sont prévenues.</p>`;
    if (x.phase === 'rodage') return x.attente ? `<h2>${titre} attend</h2><p>${x.attente > 1 ? `${x.attente} mois sans date de rodage.` : 'Aucune date de rodage ce mois-ci.'} ${esc(a.nom)} joue le spectacle à son frigo.</p>` : '';
    return `<h2>${titre} en tournée</h2><div class="bilan-tete"><span class="note-geante">${nombre(x.parDate)}</span><p><strong>Personnes par date</strong><br>pour ${nombre(x.places)} places, ${pluriel(x.dates, 'date')}. ${x.mieux.ville === x.pire.ville ? '' : `${x.mieux.n} à ${esc(x.mieux.ville)}, ${x.pire.n} à ${esc(x.pire.ville)}. `}<span class="${x.solde < 0 ? 'moins-v' : 'plus-v'}">${signe(x.solde)}</span></p></div>${x.critiques.map((c) => `<p><span class="etoiles">${etoiles(c.etoiles)}</span> « ${esc(c.texte)} » <span class="doux">${esc(c.media)}</span></p>`).join('')}
      <h3>Pourquoi ce public <span class="doux">(personnes par date)</span></h3>${listeCauses(x.causes)}${x.fatigue > 0.5 ? `<p class="moins-v">${esc(a.nom)} s’épuise : trop de dates par mois.</p>` : ''}${sp.phase === 'fini' ? `<p><strong>C’était la dernière.</strong> ${P.raisons(m, sp).map(esc).join(' ')}</p>` : ''}`;
  }).join('');
}
