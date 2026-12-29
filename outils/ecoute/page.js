import * as son from 'RACINE/src/affichage/son.js';
import * as amb from 'RACINE/src/affichage/ambiance.js';
const $ = (s, r = document) => r.querySelector(s);
let minuteurs = [], enCours = null;
const plus = (s, f) => minuteurs.push(setTimeout(f, s * 1000)), souvent = (f, ms = 250) => { f(); minuteurs.push(setInterval(f, ms)); };
const salle = (places, public_, scene = true) => { son.entrerSalle(places, public_); if (scene) son.enScene(true); };
const rue = () => { son.sortirSalle(); son.forcerMusique(null); };
const ville = (f) => () => { rue(); const t0 = performance.now(); souvent(() => amb.ambiance(f((performance.now() - t0) / 1000))); };
const trio = (c) => () => { if (c === 'salle') son.entrerSalle(90, 60); else son.sortirSalle(); son.forcerMusique(c); son.volumeMusique(c === 'salle' ? 0.05 : 0.16); };
const marche = (sol, course) => () => { rue(); souvent(() => amb.pas(sol, course), course ? 230 : 330); };
const essai = (tampon, gain) => { const M = son.sortie(); if (M) son.jouer(M, tampon, { gain, reverb: 0.25 }); };
const isole = (nom) => () => { rue(); essai(son.tirer(amb.atelierAmbiance.bruits[nom]), 0.8); };
// Une vanne : on laisse le temps de l’écouter, puis la salle répond.
const soiree = (places, gens, suite) => () => {
  son.entrerSalle(places, gens); son.volumeMusique(0.05); souvent(() => amb.ambiance({ dansUneSalle: true }));
  plus(5, () => son.applaudir(1.5, 0.45)); plus(7.5, () => son.enScene(true)); let t = 10;
  for (const f of suite) { plus(t, () => (f < 0 ? son.oooh(-f, gens) : f < 0.16 ? son.bide(f, gens) : son.rire(f, gens))); t += f < 0.16 && f >= 0 ? 4.5 : 4.2 + f * 1.5; }
  const fin = Math.max(...suite); plus(t, () => { son.enScene(false); son.applaudir(1.8, 0.25 + fin * 0.7); son.batterie(); }); plus(t + 12, () => { son.sortirSalle(); });
};
const PLAN = [
  ['Une soirée entière', 'Le meilleur test : le public papote, la musique joue, quelqu’un monte sur scène, et la salle répond après chaque vanne.', [
    ['Une soirée qui marche', '60 personnes dans un club, de mieux en mieux', soiree(90, 60, [0.3, 0.55, 0.75, 1])],
    ['Une soirée qui rate', '30 personnes, le silence, une vanne limite', soiree(90, 30, [0.2, 0.05, -0.7, 0.08])],
    ['Première soirée au bar', '8 personnes au Bretzel penché', soiree(35, 8, [0.2, 0.5, 0.1, 0.9])],
    ['Le Grand Théâtre', '700 personnes, un triomphe', soiree(800, 700, [0.5, 0.8, 1])],
  ]],
  ['Les rires', 'Du sourire à la salle pliée en deux, selon le nombre de personnes.', [[8, 35, 'au bar'], [60, 90, 'au club'], [200, 250, 'à l’ancien cinéma'], [700, 800, 'au Grand Théâtre']].flatMap(([n, p, ou]) => [[0.24, 'Quelques sourires'], [0.55, 'La salle rit'], [1, 'Pliés en deux']].map(([f, nom]) => [`${nom}, ${n} personnes`, ou, () => { salle(p, n); son.rire(f, n); }]))
    .concat([['Un passant rit', 'dehors, deux ou trois personnes', () => { rue(); son.rire(0.5, 6); }], ['Toute la rue rit', 'dehors, une vingtaine de personnes', () => { rue(); son.rire(0.9, 20); }]])],
  ['Les voix une par une', 'Chaque écoute fabrique un rire neuf. Dis surtout lesquelles sonnent faux.', son.atelier.VOIX.map((v, i) => [v.nom[0].toUpperCase() + v.nom.slice(1), 'gloussement, rire franc, fou rire', () => { rue(); [0.2, 0.6, 1].forEach((f, k) => plus([0, 1.6, 4.6][k], () => essai(son.tampon(son.atelier.toutDeSuite(son.atelier.rireDe(v, f))), 0.7))); }])],
  ['Quand ça ne rit pas', 'Ce que le silence laisse entendre.', [
    ['Un bide complet', '60 personnes, silence, toux, chaise', () => { salle(90, 60); son.bide(0.05, 60); }], ['Un bide au bar', '8 personnes, un verre, une chaise', () => { salle(35, 8); son.bide(0.05, 8); }], ['« Oooh », vanne limite', '60 personnes', () => { salle(90, 60); son.oooh(0.8, 60); }], ['« Oooh » au théâtre', '700 personnes', () => { salle(800, 700); son.oooh(1, 700); }],
    ...[['toux', 'Une toux'], ['chaise', 'Une chaise'], ['verre', 'Un verre'], ['murmure', 'Un murmure'], ['gene', 'Un rire gêné, tout seul']].map(([k, n]) => [n, 'dans un club', () => { salle(90, 60); son.reaction(k, 0.4); }]),
  ]],
  ['Les applaudissements', '', [['Quelques mains', '6 personnes au bar', () => { salle(35, 6); son.applaudir(2, 0.4); }], ['Un club content', '60 personnes', () => { salle(90, 60); son.applaudir(2.6, 0.6); }], ['Un théâtre debout', '700 personnes', () => { salle(800, 700); son.applaudir(4, 1); }]]],
  ['La musique', 'Le trio joue, puis laisse un vrai silence avant le morceau suivant. Écoute une bonne minute.', [
    ['Générique de l’écran titre', 'quinze secondes, puis un premier rire', trio('titre')], ['Le matin en ville', 'guitare, contrebasse, balais', trio('matin')], ['La journée', 'piano, contrebasse, balais', trio('jour')], ['Le soir', 'piano et guitare, plus lent', trio('soir')], ['L’hiver', 'vibraphone et piano', trio('hiver')], ['Dans la salle, avant le spectacle', 'plus étouffée, comme par des enceintes', trio('salle')],
  ]],
  ['La ville', 'Ces ambiances durent tant que tu ne les arrêtes pas.', [
    ['La place au printemps', 'fontaine, passants, oiseaux, puis midi au temple', ville((t) => ({ minute: 695 + t, mois: 4, quartier: 'centre', foule: 9, culture: 10, eau: { fontaine: 9 } }))], ['Le bord du canal en été', 'clapotis, merle, cigogne', ville(() => ({ minute: 640, mois: 5, quartier: 'fonderie', foule: 1, eau: { canal: 4 } }))],
    ['Le tram démarre et passe', 'la cloche, puis le roulement', ville((t) => { const v = t < 2 ? 0 : Math.min(9, (t - 2) * 1.6), x = t < 2 ? 0 : t < 7.6 ? 0.8 * (t - 2) ** 2 : 25 + 9 * (t - 7.6); return { minute: 900, mois: 9, quartier: 'fonderie', tram: { distance: Math.hypot(22 - x, 5), vitesse: v, cote: Math.sign(x - 22) * 0.6 * Math.min(1, Math.abs(x - 22) / 10) } }; })],
    ['Le marché de Noël', 'foule, grelots, un air au loin', ville(() => ({ minute: 1050, mois: 11, quartier: 'centre', foule: 12, culture: 10, eau: { fontaine: 25 } }))], ['Novembre sous la pluie', 'vent et pluie aux Coteaux', ville(() => ({ minute: 1000, mois: 10, quartier: 'coteaux', pluie: 0.8 }))],
    ['La nuit, une ville qui rit', 'huit coups à 20 heures, des salles au loin', ville((t) => ({ minute: 1195 + t, mois: 8, quartier: 'centre', culture: 95, foule: 5 }))], ['La salle avant le spectacle', 'le public s’installe', () => { son.entrerSalle(90, 60); son.volumeMusique(0.05); souvent(() => amb.ambiance({ dansUneSalle: true })); }],
    ...[['moineau', 'Moineaux'], ['merle', 'Merle'], ['mesange', 'Mésange'], ['pigeon', 'Pigeon'], ['corneille', 'Corneille'], ['cigogne', 'Cigogne qui claquette'], ['temple', 'Cloche du temple'], ['sapin', 'L’air du marché de Noël']].map(([k, n]) => [n, 'seul', isole(k)]),
  ]],
  ['Les pas', '', [['pave', 'Pavés'], ['herbe', 'Herbe'], ['sable', 'Sable'], ['bois', 'Plancher'], ['neige', 'Neige']].flatMap(([k, n]) => [[`${n}, en marchant`, '', marche(k, false)], ...(k === 'pave' ? [[`${n}, en courant`, '', marche(k, true)]] : [])])],
  ['L’interface', 'Des petits bruits de bois, accordés entre eux.', [['Clic', 'choisir une réponse', son.clic], ['Réussite', 'une date réservée, une alliance', son.succes], ['Échec', 'un refus', son.echec], ['Argent', 'une recette', son.argent], ['Coller une affiche', 'trois coups de brosse, une tape', son.colle], ['Cloche du tram', 'quand on voyage', son.cloche], ['« Ba-dum tss »', 'la fin de soirée', son.batterie]].map(([n, d, f]) => [n, d, () => { rue(); f(); }])],
];
function arreter() { minuteurs.forEach((m) => { clearTimeout(m); clearInterval(m); }); minuteurs = []; $('li.joue')?.classList.remove('joue'); enCours = null; son.taire(); amb.silence(); son.sortirSalle(); son.forcerMusique(null); }
const avis = JSON.parse((() => { try { return localStorage.getItem('premier-rire-ecoute'); } catch { return null; } })() ?? '{}');
const garder = () => { try { localStorage.setItem('premier-rire-ecoute', JSON.stringify(avis)); } catch { /* page privée */ } };
$('#liste').innerHTML = PLAN.map(([t, p, l], i) => `<section><h2>${t}</h2>${p ? `<p>${p}</p>` : ''}<ul>${l.map(([n, d], k) => `<li data-i="${i}" data-k="${k}"><button class="jouer"><strong>${n}</strong><small>${d}</small></button><button class="avis" aria-pressed="${avis[n] === 'oui'}" data-r="oui" aria-label="J’aime : ${n}">J’aime</button><button class="avis non" aria-pressed="${avis[n] === 'non'}" data-r="non" aria-label="À revoir : ${n}">À revoir</button></li>`).join('')}</ul></section>`).join('');
$('#liste').onclick = (e) => {
  const li = e.target.closest('li'), b = e.target.closest('button'); if (!li || !b) return; const [nom, , f] = PLAN[li.dataset.i][2][li.dataset.k];
  if (b.dataset.r) { avis[nom] = avis[nom] === b.dataset.r ? undefined : b.dataset.r; for (const x of li.querySelectorAll('.avis')) x.setAttribute('aria-pressed', avis[nom] === x.dataset.r); garder(); return; }
  const meme = enCours === li; son.demarrer(); amb.preparerAmbiance(); arreter(); if (meme && li.dataset.long) return; enCours = li; li.classList.add('joue'); li.dataset.long = ['0', '5', '6', '7'].includes(li.dataset.i) ? '1' : ''; son.volumeMusique(0.16);
  // Au tout premier clic, les sons se préparent encore : on attend qu’ils soient tous là.
  const lancer = () => { if (enCours !== li) return; if (son.diagnostic().recettes) { $('#dit').textContent = `Préparation des sons, encore ${son.diagnostic().recettes} sons…`; minuteurs.push(setTimeout(lancer, 150)); return; } $('#dit').textContent = ''; f(); if (!li.dataset.long) plus(6, () => li.classList.remove('joue')); }; lancer();
};
$('#stop').onclick = arreter;
$('#volumes').innerHTML = [['general', 'Volume général'], ['musique', 'Musique'], ['ambiance', 'Ville et salle'], ['effets', 'Rires et effets']].map(([k, n]) => `<label>${n}<input type="range" name="${k}" min="0" max="1" step="0.05" value="0.7"></label>`).join('');
$('#volumes').oninput = (e) => son.reglerVolumes({ [e.target.name]: +e.target.value });
$('#copier').onclick = async () => {
  const l = (r) => Object.entries(avis).filter(([, v]) => v === r).map(([k]) => `- ${k}`).join('\n') || '- rien pour l’instant', v = son.reglerVolumes(), t = `J’aime :\n${l('oui')}\n\nÀ revoir :\n${l('non')}\n\nVolumes : général ${v.general}, musique ${v.musique}, ville et salle ${v.ambiance}, rires et effets ${v.effets}`;
  try { await navigator.clipboard.writeText(t); $('#dit').textContent = 'Avis copié : colle-le dans la conversation.'; } catch { const z = document.createElement('textarea'); z.value = t; document.body.append(z); z.select(); document.execCommand('copy'); z.remove(); $('#dit').textContent = 'Avis copié : colle-le dans la conversation.'; }
};
if (location.hash === '#test') Object.assign(window, { son, amb, PLAN });
