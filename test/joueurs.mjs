// Les joueurs automatiques des métiers. Chacun vit d’abord comme une petite association, puis exerce vraiment son métier.
// Ils ne voient que ce que l’interface montre : fourchettes, aperçus et prévisions.
import * as S from '../src/sim/moteur.js';
import { FESTIVAL } from '../src/sim/params.js';
import { com, PROFILS } from './decennies.mjs';
const { art, eco, spectacles: P, commandes: C } = S;

// ---------- Producteur ----------
// Il parie sur un artiste à la fois, le rode dans les bars, le fait tourner, et recommence. audace : 0 prudent, 1 flambeur.
export const producteur = (audace = 0.5, enParallele = 1) => (m) => {
  const o = m.orgs.joueur, px = m.national.prix; m.artistes.forEach((a) => { if (art.enVille(a)) a.rencontre = true; });
  const miens = P.enProduction(m, 'joueur');
  for (const s of miens) {
    const a = art.trouver(m, s.artiste);
    if (s.phase === 'rodage') {
      if (s.qualite / s.sommet > 0.93 - audace * 0.13 || s.rodees >= 20) { const { plan, p } = P.meilleurPlan(m, s, P.rythmes(a).at(-1) > 7 ? 7 : P.rythmes(a).at(-1)); if (p.solde > -900 * px || s.rodees >= 12) { C.tourner(m, s.id, plan); continue; } }
      if (!P.datesLocales(m, s.id)) for (const lieu of ['hangar', 'potiers', 'triangle', 'bretzel']) { const jour = S.joursLibres(m, lieu, 2).at(-1); if (S.programme(m, lieu) || !jour) continue; if (C.programmerSpectacle(m, { id: s.id, lieu, dates: lieu === 'hangar' ? 2 : 4, prix: Math.round(6 * px), jour }).ok || C.programmerSpectacle(m, { id: s.id, lieu, dates: 2, prix: Math.round(6 * px), jour }).ok) break; }
    } else if (s.phase === 'tournee' && s.tournee.depuis <= m.t) {
      const mois = m.t - s.tournee.depuis, r = P.rythmes(a), dates = r[Math.min(r.length - 1, s.fatigue > 0.4 ? 0 : 1 + Math.round(audace))];
      if (mois > 2 && !s.capte) { const c = P.offreCaptation(m, s); if (c.prix > c.cout * (1.5 - audace * 0.3) && mois > 9) C.capter(m, s.id); }
      const { plan, p } = P.meilleurPlan(m, s, dates); if (mois > 2 + audace * 4 && p.solde < -200 * px * (1 + audace * 2)) C.arreterSpectacle(m, s.id); else if (mois % 3 === 1) C.tourner(m, s.id, plan);
    }
  }
  PROFILS.gratuit(m); // la vie de l’association continue : c’est là que l’on rencontre les artistes
  if (miens.length < enParallele && o.tresorerie > (audace > 0.7 ? 2500 : 5000) * px) {
    const creation = o.tresorerie > 30000 * px && audace > 0.4 ? 'ambitieux' : o.tresorerie > 9000 * px ? 'soigne' : 'modeste', metteurs = P.metteursLibres(m).filter((x) => x.cout < o.tresorerie * 0.25);
    const l = m.artistes.filter((a) => art.joignable(a, o) && a.passages > 12 && !a.spectacle && a.vu > 1).map((a) => { const part = Math.min(0.7, Math.ceil((P.devis(m, a, { ecriture: 4, creation, metteur: metteurs[0] ?? null }).partVoulue + 0.06) * 20) / 20), d = P.devis(m, a, { ecriture: 4, creation, metteur: metteurs[0] ?? null }); return { a, part, v: (d.qualite[0] + d.qualite[1]) / 2 + a.notoNat * 0.6, d }; }).sort((x, y) => y.v - x.v).slice(0, 5);
    for (const { a, part, v, d } of l) if (v > 58 - audace * 14 && d.total < o.tresorerie * (0.6 + audace * 0.3) && C.monterSpectacle(m, a.id, { titre: P.titresPossibles(m, a)[0], ecriture: 4, creation, metteur: metteurs[0]?.profil ?? null, part }).ok) break;
  }
};
// ---------- Organisateur de festival ----------
// Commence au square, grandit quand la prévision est bonne, garde une réserve. ambition : jusqu’où il ose aller dans le rouge.
export const festivalier = (ambition = 0.5) => (m) => {
  const o = m.orgs.joueur, px = m.national.prix, F = S.festivals; m.artistes.forEach((a) => { if (art.enVille(a)) a.rencontre = true; }); PROFILS.gratuit(m);
  const f = F.festivalDe(m, 'joueur'); if (f?.projet || (f?.editions.length && m.t - f.editions.at(-1).t < 4) || m.t < 4) return;
  let b = null; const mois = [];
  for (const scene of ['square', 'rues', 'place', 'parvis']) for (let dans = FESTIVAL.scenes[scene].delai; dans <= 14; dans++) if (![5, 6, 7, 8, 9].includes((8 + m.t + dans) % 12 + 1) || (f?.editions.length && m.t + dans - f.editions.at(-1).t < 10)) continue; else mois.push([scene, dans]);
  for (const [scene, dans] of mois) for (const jours of [1, 2, 3]) for (const prix of [0, 10, 15, 25].map((x) => Math.round(x * px))) for (const nb of [0, 1, 2]) {
    if (nb > FESTIVAL.scenes[scene].tetes) continue; const tetes = nb ? F.tetesPossibles(m, m.t + dans).filter((x) => x.cachet < o.tresorerie * 0.35).slice(0, nb).map((x) => x.id) : []; if (tetes.length < nb) continue;
    const x = { t: m.t + dans, scene, jours, prix, tetes, jeunes: scene === 'square' ? 4 : 8, partenaire: (f?.renommee ?? 0) > 34 ? 'banque' : 'commercants', abri: scene === 'place' && o.tresorerie > 40000, com: scene === 'square' ? 'normal' : 'large', mairie: true }, v = F.verifierFestival(m, x); if (!v.ok) continue;
    const p = F.previsionFestival(m, v.p); if (o.tresorerie + p.soldeBas < -500 + (1 - ambition) * 3000 || p.solde < -1500 * px * (1 + ambition * 2)) continue;
    const valeur = p.solde + p.public * (0.8 + ambition * 1.6); if (!b || valeur > b.valeur) b = { valeur, x };
  }
  if (b) C.annoncerFestival(m, { ...b.x, nom: f?.nom ?? 'Les Éclats du Bollwerk' });
};
export const METIERS = { festivalier: festivalier(0.5), demesure: festivalier(1),  producteur: producteur(0.5), flambeur: producteur(1, 2) };
