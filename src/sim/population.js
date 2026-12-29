// Les habitants, en segments quartier × âge × revenu. Chaque segment a sa propre histoire avec le stand-up.
import { POPULATION as P, AGES, REVENUS, STYLES, DIFFUSION as D, MARCHE } from './params.js';
import { entre, borne } from './alea.js';

export function creerPopulation(m) {
  const segments = [];
  for (const [q, z] of Object.entries(P.quartiers)) AGES.forEach((_, a) => REVENUS.forEach((_, r) => {
    const gouts = {}; let s = 0;
    for (const st of STYLES) s += gouts[st] = P.gouts[st][a] * entre(m, 0.7, 1.35);
    for (const st of STYLES) gouts[st] /= s;
    segments.push({
      q, a, r, n: P.habitants * z.part * z.ages[a] * z.revenus[r],
      conn: borne(P.connaissance[a] * P.effetRevenuConnaissance[r] * entre(m, 0.8, 1.1) * 0.85),
      int: borne(P.interet[a] * entre(m, 0.75, 1.25)),
      sat: 0, // saturation : l’envie déjà satisfaite
      hab: borne([0.3, 0.35, 0.3, 0.3][a] * [0.7, 1, 1.4][r] * entre(m, 0.8, 1.2)), // habitude de sortir voir un spectacle
      fid: {}, // attachement à chaque organisateur
      gouts,
    });
  }));
  return segments;
}

export const total = (m) => m.population.reduce((s, x) => s + x.n, 0);
// Popularité locale : la part de la population qui connaît le stand-up et en a envie, ramenée sur 100.
export const cultureLocale = (m) => Math.min(100, 100 * m.population.reduce((s, x) => s + x.n * x.conn * x.int, 0) / total(m) / P.cultureMax);
export const budget = (m, s) => P.budget[s.r] * P.budgetAge[s.a] * m.national.conjoncture * m.national.prix;
// Les convaincus sortent d’abord : quand l’envie double dans un quartier, les sorties ne doublent pas.
export const occasions = (s) => s.n * s.conn * Math.pow(s.int, P.sortiesPuissance) * P.sortiesEchelle * P.sorties[s.a] * (0.6 + s.hab) * (1 - s.sat);

const plafondInteret = (m, s) => borne((D.plafondBase + D.plafondNational * m.national.popularite) * [1.2, 1.12, 0.92, 0.7][s.a], 0.05, 0.92);

// Une visite laisse une trace : on en parle, on s’attache, on se lasse.
export function digererVisites(m, visites) {
  m.population.forEach((s, i) => {
    let vues = 0, contents = 0, decus = 0;
    for (const v of visites) {
      const n = v.parSegment[i]; if (!n) continue;
      const k = (v.satisfaction - 50) / 50, bonus = (v.prix === 0 ? D.bonusGratuit : 1) * (v.org === 'theatre' ? D.institution : 1);
      vues += n; if (k > 0) contents += n * k * bonus; else decus -= n * k;
      const part = n / Math.max(20, s.n * s.conn * s.int);
      s.fid[v.org] = borne((s.fid[v.org] ?? 0) + D.fideliteGain * k * Math.min(1, part * 6) * (k > 0 ? 1 - (s.fid[v.org] ?? 0) : 1));
    }
    const jeunes = [1.3, 1.1, 0.9, 0.8][s.a]; // les jeunes en parlent plus
    s.conn = borne(s.conn + (vues * D.boucheAOreille * jeunes / s.n) * (1 - s.conn));
    const place = Math.max(0, 1 - s.int / plafondInteret(m, s));
    s.int = borne(s.int + (contents * D.conversion * jeunes * 3 * place - decus * D.deception * 3 * s.int) / s.n, 0.01, 0.92);
    s.hab = borne(s.hab + (vues / s.n) * 0.5 * (1 - s.hab) - 0.0004, 0.05, 0.95);
    s.sat = borne(s.sat + (vues / Math.max(30, s.n * s.conn * s.int)) * MARCHE.saturationVisites, 0, 0.9);
  });
}

// L’air du temps : la ville suit la France, mais de loin tant qu’elle n’a pas sa propre scène.
export function deriver(m) {
  const nat = m.national, plein = borne(m.marche.spectateurs / D.scenePleine);
  m.scene += (plein - m.scene) * D.inertieScene; // une scène locale met des années à compter, et autant à s’oublier
  const retard = D.retardLocal + (1 - D.retardLocal) * m.scene;
  for (const s of m.population) {
    const age = [1.25, 1.15, 0.9, 0.6][s.a], cibleC = borne(0.25 + nat.popularite * 0.85) * Math.min(1.05, age);
    const cibleI = borne(nat.popularite * D.interetNational * age * retard);
    s.conn = borne(s.conn + (cibleC - s.conn) * (cibleC > s.conn ? D.attractionNationale : 0) - D.oubliConnaissance);
    s.int = borne(s.int + (cibleI - s.int) * (cibleI > s.int ? D.attractionNationale : D.erosionInteret), 0.01, 0.92);
    s.sat *= MARCHE.saturationOubli;
    for (const k in s.fid) { s.fid[k] *= D.fideliteOubli; if (s.fid[k] < 0.01) delete s.fid[k]; }
  }
}

// Les jeunes restent dans une ville qui bouge et quittent une ville qui s’ennuie.
export function evoluerDemographie(m) {
  const K = P.demographie, cible = borne((m.indiceVille - K.pivot) * K.pente + (m.national.conjoncture - 1) * 0.2, K.min, K.max);
  m.demographie += (cible - m.demographie) * K.inertie;
}

// Renouvellement générationnel : on vieillit, on emporte ses goûts, de nouveaux jeunes arrivent.
export function vieillir(m) {
  const idx = (q, a, r) => Object.keys(P.quartiers).indexOf(q) * 12 + a * 3 + r, nat = m.national;
  const flux = m.population.map((s) => s.n / P.largeurAge[s.a] / 12);
  m.population.forEach((s, i) => {
    const entree = s.a === 0 ? flux[i] * (1 + m.demographie) : flux[idx(s.q, s.a - 1, s.r)];
    const src = s.a === 0 ? null : m.population[idx(s.q, s.a - 1, s.r)];
    const n2 = s.n - flux[i] + entree, k = entree / n2;
    // Les nouveaux jeunes grandissent avec la culture de leur époque et les ateliers en milieu scolaire.
    const cC = src ? src.conn : borne(0.3 + nat.popularite * 0.7 + m.ecole * 0.2), cI = src ? src.int : borne(nat.popularite * 0.4 + m.ecole * 0.35 + s.int * 0.3);
    s.conn += (cC - s.conn) * k; s.int += (cI - s.int) * k; s.n = n2;
  });
  m.ecole *= 0.985;
}

export function resumeQuartiers(m) {
  return Object.entries(P.quartiers).map(([q, z]) => {
    const l = m.population.filter((s) => s.q === q), n = l.reduce((a, s) => a + s.n, 0), moy = (f) => l.reduce((a, s) => a + s.n * f(s), 0) / n;
    return { id: q, nom: z.nom, habitants: Math.round(n), connaissance: moy((s) => s.conn), interet: moy((s) => s.int), saturation: moy((s) => s.sat), fidelite: moy((s) => s.fid.joueur ?? 0), gout: STYLES.map((st) => [st, moy((s) => s.gouts[st])]).sort((a, b) => b[1] - a[1])[0][0] };
  });
}
