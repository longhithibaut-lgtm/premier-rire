// Sauvegarder, restaurer, faire suivre les anciennes parties.
// Les nombres sont écrits tels quels : arrondir ici ferait diverger la partie rechargée de la partie continuée.
import { VERSION } from './params.js';
import { DEVISES } from './noms.js';

export const serialiser = (m) => JSON.stringify(m);

// migrations[n] fait passer un monde de la version n à la version n + 1.
const migrations = {
  // 2 → 3 : destins et souvenirs des artistes, comptes mensuels, état des lieux, habitudes de prix, annales.
  2(m) {
    Object.assign(m, { version: 3, scene: Math.min(0.5, (m.marche?.spectateurs ?? 0) / 6000), habitudePrix: 1, usureOuverte: 0, duos: [], suites: [], annales: {}, dernierBide: null, evenementsVus: {}, demographie: 0 });
    Object.assign(m.tour, { evenement: null, resultats: null, repetitions: m.tour.repetitions ?? [] });
    for (const o of Object.values(m.orgs)) {
      o.historique = (o.historique ?? []).filter((h) => h.lieu);
      const parMois = new Map(); for (const h of o.historique) parMois.set(h.t, h.solde); // l’ancien format gardait déjà le solde du mois dans la dernière ligne
      Object.assign(o, { comptes: [...parMois].map(([t, solde]) => ({ t, solde })), moisJoues: parMois.size, memoire: {}, salaires: 1, ardoise: 0, serre: false, ateliers: Array.from({ length: Math.min(6, o.ateliers ?? 0) }, (_, i) => m.t - 11 + i * 2) });
      for (const b of o.baux) b.etat = Math.max(0.6, 1 - (m.t - b.depuis) * 0.006);
      for (const p of o.programmes) { p.com = o.id === 'joueur' ? null : p.com ?? {}; p.reserve ??= {}; }
      if (o.id[0] === 'o' && o.caractere) { o.profil = o.caractere.prudence > 0.7 ? 'comptable' : o.caractere.agressivite > 0.7 ? 'requin' : o.caractere.exigence > 0.7 ? 'puriste' : 'reveur'; o.devise = DEVISES[o.profil]; }
    }
    for (const a of m.artistes) {
      const debut = a.carriere.find((c) => c.texte.startsWith('Première scène'))?.t ?? null;
      Object.assign(a, { destin: { genre: 'regulier', limite: null, elan: 1, finElan: null }, apparent: null, signature: null, memoire: [], promesse: null, mentor: null, eleves: [], croyance: 0, tournees: 0, occupe: 0, debut, premiere: null, moisScene: a.moisScene ?? 0, revenusExt: a.revenusExt ?? 0, lisse: a.lisse ?? 0 });
    }
    return m;
  },
  // 3 → 4 : les métiers. Personne n’en exerçait encore : on ouvre des registres vides.
  3(m) {
    Object.assign(m, { version: 4, spectacles: [], festivals: [], deplaces: {}, des: { rng: (m.graine ^ 0x5bd1e995) >>> 0 } });
    for (const a of m.artistes) a.spectacle ??= null;
    return m;
  },
};

export function restaurer(texte) {
  let m; try { m = JSON.parse(texte); } catch { throw new Error('Sauvegarde illisible.'); }
  if (!Number.isInteger(m?.version)) throw new Error('Sauvegarde illisible.');
  if (m.version > VERSION) throw new Error(`Sauvegarde plus récente que le jeu (version ${m.version}).`);
  while (m.version < VERSION) { const f = migrations[m.version]; if (!f) throw new Error(`Sauvegarde trop ancienne (version ${m.version}).`); m = f(m); }
  return m;
}
