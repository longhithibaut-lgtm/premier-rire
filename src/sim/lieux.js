// Les salles : qui les occupe, quels soirs restent libres, dans quel état elles sont.
import { LIEUX, JOURS, SOIRS_PAR_JOUR, DATES_CLUB, ECONOMIE } from './params.js';

export const estBail = (org, lieu) => org.baux.some((b) => b.lieu === lieu);
export const locataire = (m, lieu) => Object.values(m.orgs).find((o) => !o.ferme && estBail(o, lieu)) ?? null;
// Les noms dans une phrase : « au Triangle », « à la salle des Tisserands », « dans l’ancien cinéma », « à Trop Tôt ».
export const auNom = (nom) => (/^Le /.test(nom) ? `au ${nom.slice(3)}` : /^La /.test(nom) ? `à la ${nom.slice(3)}` : /^Les /.test(nom) ? `aux ${nom.slice(4)}` : /^L’/.test(nom) ? `à l’${nom.slice(2)}` : /^Chez /.test(nom) ? `chez ${nom.slice(5)}` : `à ${nom}`);
export const duNom = (nom) => (/^Le /.test(nom) ? `du ${nom.slice(3)}` : /^La /.test(nom) ? `de la ${nom.slice(3)}` : /^Les /.test(nom) ? `des ${nom.slice(4)}` : /^L’/.test(nom) ? `de l’${nom.slice(2)}` : `de ${nom}`);
export const dansLieu = (lieu) => LIEUX[lieu].ou ?? (LIEUX[lieu].type === 'local' ? `dans ${LIEUX[lieu].nom.replace(/^L’/, 'l’')}` : LIEUX[lieu].nom.startsWith('Café') ? `au ${LIEUX[lieu].nom}` : auNom(LIEUX[lieu].nom));
export const duLieu = (lieu) => duNom(LIEUX[lieu].nom);
export const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Une salle louée se partage : quatre mardis, quatre jeudis… Un locataire, lui, est chez lui tous les soirs.
export function soirsLibres(m, lieu, jour, saufOrg = null) {
  if (LIEUX[lieu].type === 'local') return DATES_CLUB;
  let pris = 0;
  for (const o of Object.values(m.orgs)) if (!o.ferme && o.id !== saufOrg) for (const p of o.programmes) if (p.lieu === lieu && p.jour === jour) pris += p.dates;
  return Math.max(0, SOIRS_PAR_JOUR - pris);
}
export const joursLibres = (m, lieu, dates = 1, saufOrg = 'joueur') => JOURS.filter((j) => soirsLibres(m, lieu, j, saufOrg) >= dates);

// État d’un lieu tenu par un organisateur : 1 au sortir des travaux, puis l’usure.
export const etatLieu = (org, lieu) => org.baux.find((b) => b.lieu === lieu)?.etat ?? 1;
export const confortReel = (org, lieu) => LIEUX[lieu].confort * (1 - ECONOMIE.usure.effetConfort * (1 - etatLieu(org, lieu)));
