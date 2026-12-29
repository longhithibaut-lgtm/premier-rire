// Mettre des vies et des années en phrases. Fonctions pures : elles lisent le monde et n’y touchent pas.
import { CHRONIQUE as K } from './params.js';
import { annee, dateTexte, enFrancais } from './chronique.js';
import { age, niveau, ac, trouver } from './artistes.js';
import { dansLieu, majuscule } from './lieux.js';
import { seSouvient } from './memoire.js';

const minuscule = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const enMois = (t) => `en ${dateTexte(t)}`;
// Les entrées du journal commencent souvent par un verbe : « Remplit les Zénith. » devient « En mai 2024, elle remplit les Zénith. »
const VERBES = /^(Part|Rentre|Remplit|Quitte|Signe|Range|Arrête|Assure|Joue|Passe|Lâche|Reprend|Refuse|Revient|Démissionne|Dépasse|Forme|Impose|Remonte|Jette|Découvre|Attend|Choisit|Entre|Prend|Commence|Écrit|S’arrête|Ouvre|Dirige|Remplace|Vient) /;
const phrase = (a, e) => (VERBES.test(e.texte) ? `${majuscule(enMois(e.t))}, ${ac(a, 'il', 'elle')} ${minuscule(e.texte)}` : `${majuscule(enMois(e.t))} : ${minuscule(e.texte)}`);

// ---------- Une vie ----------
// Le récit d’une carrière, en deux à neuf phrases, dans l’ordre où un ami la raconterait.
export function biographie(m, a) {
  const il = ac(a, 'il', 'elle'), Il = majuscule(il), l = [], ans = (t) => Math.floor((t - a.naissance) / 12), dites = new Set();
  const cite = (re) => { const e = a.carriere.find((x) => re.test(x.texte)); if (e) dites.add(e); return e; };
  l.push(a.origine === 'Mulhouse' ? `${a.nom}, ${a.metier}, écrit ses premières vannes ${enMois(a.arrivee)}, à ${ans(a.arrivee)} ans.` : `${a.nom} arrive de ${a.origine} ${enMois(a.arrivee)}, à ${ans(a.arrivee)} ans, « là où ça se passe ».`);

  cite(/^Première scène/);
  if (a.premiere) { const p = a.premiere, chez = p.org === 'joueur' ? ', chez toi' : p.chez ? `, pour ${p.chez}` : ''; l.push(`Première scène ${dansLieu(p.lieu)}${chez}, ${enMois(p.t)}, devant ${pluriel(p.public, 'personne')}.`); }
  else l.push(a.passages ? `${Il} a joué ${pluriel(a.passages, 'date')} avant que quelqu’un pense à noter lesquelles.` : `Personne n’a encore vu ${ac(a, 'cet homme', 'cette femme')} sur scène.`);

  const d = a.destin;
  if (d.declic) { cite(/^Le déclic/); const mois = Math.max(1, d.declic - (a.debut ?? a.arrivee)); l.push(`${mois} mois de scènes tièdes, puis, ${enMois(d.declic)}, une salle entière se lève.${(a.croyance ?? 0) >= 8 && seSouvient(a, 'cru') ? ' À peu près personne d’autre que toi n’y croyait.' : ''}`); }
  else if (d.genre === 'feu' && d.fini) { const e = cite(/^(La mode passe|Jette tout)/); if (e) l.push(/^La mode/.test(e.texte) ? `On se l’arrache la première année. ${majuscule(enMois(e.t))}, la mode passe.` : `On se l’arrache la première année. ${majuscule(enMois(e.t))}, ${il} jette tout son texte et repart de zéro.`); }
  else if (d.gueri) { cite(/^Ne vomit plus/); l.push(`Longtemps, ${il} a vomi avant d’entrer en scène. Cela s’arrête ${enMois(d.gueri)}.`); }

  if (a.mentor) { cite(/^Apprend le silence/); if (a.mentor.depasse) cite(/^Dépasse/); l.push(`${a.mentor.nom} lui apprend le silence${a.mentor.depasse ? `, puis se fait dépasser ${enMois(a.mentor.depasse)}` : ''}.`); }
  if (a.eleves.length) l.push(`${Il} a formé ${a.eleves.map((x) => x.nom).slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' et $1')}.`);
  if (a.signatures?.length) { const e = cite(/texte signature/); l.push(`Son texte signature : « ${a.signatures[0]} »${e ? `, joué pour la première fois ${enMois(e.t)}` : ''}.`); }

  // Une heure à soi : le spectacle que l’on retient, avec ses vrais chiffres.
  const heures = m.spectacles.filter((s) => s.artiste === a.id && s.dates >= 8).sort((x, y) => y.public - x.public), h = heures[0];
  if (h) { for (const s of heures) { const t = `« ${s.titre} »`; for (const e of a.carriere) if (e.texte.includes(t) && /^(Première|Dernière|Part en tournée|Commence)/.test(e.texte)) dites.add(e); } l.push(`${heures.length > 1 ? `${Il} écrit ${heures.length} spectacles. Le plus vu` : 'Son spectacle'}, « ${h.titre} »${h.org === 'joueur' ? ', produit par toi' : ''}, ${h.phase === 'fini' ? 'a tenu' : 'en est à'} ${pluriel(h.dates, 'date')} et ${h.public.toLocaleString('fr-FR')} spectateurs.`); }

  // Les tournants qui restent : d’abord les plus récents sommets, puis on les remet dans l’ordre.
  const force = (e) => (/Zénith|Prix d’humour|Grand Théâtre|million|tour du pays|adieu|Révélation pour|la bonne personne|Prix du jury|au pied levé/.test(e.texte) ? 3 : /^(Part|Rentre|Revient|Un an|Pouvait|Refuse)/.test(e.texte) ? 2 : 1), place = Math.max(1, 7 - l.length);
  const vues = new Set(), neuf = (e) => { const cle = e.texte.split(' ').slice(0, 3).join(' '); if (vues.has(cle)) return false; vues.add(cle); return true; }; // le Grand Théâtre une fois, pas cinq
  const tournants = a.carriere.filter((e) => e.poids >= 3 && !dites.has(e) && !/^(Range|Arrête la scène|Dernière scène|Tournée d’adieu)/.test(e.texte)).filter(neuf), choisis = tournants.map((e, i) => [e, force(e) * 100 + i]).sort((x, y) => y[1] - x[1]).slice(0, place).map(([e]) => e);
  // Pas de retour sans départ : on remonte chercher le train aller.
  for (const e of [...choisis]) if (/^Rentre/.test(e.texte)) { const aller = a.carriere.findLast((x) => x.t < e.t && x.poids >= 3 && / (Paris|Lyon|Lille|Bruxelles|Montréal)\b/.test(x.texte) && !/^Rentre/.test(x.texte)); if (aller && !choisis.includes(aller)) { if (choisis.length >= place && choisis.length > 1) choisis.splice(choisis.findIndex((x) => x !== e), 1); choisis.push(aller); } }
  const reste = choisis.sort((x, y) => x.t - y.t);
  for (const e of reste) l.push(phrase(a, e));

  l.push(aujourdhui(m, a, ans, il, Il)); return l.map(enFrancais);
}
function aujourdhui(m, a, ans, il, Il) {
  const total = a.passages ? `${pluriel(a.passages, 'date')} à Mulhouse${a.tournees > 11 ? ` et ${a.tournees} ailleurs` : ''}, meilleur passage à ${a.meilleure} sur 100` : '';
  if (a.statut === 'retraite') return `${Il} range le micro ${enMois(a.finCarriere)}, à ${ans(a.finCarriere)} ans${total ? ` : ${total}` : ''}.`;
  if (a.statut === 'star') return `Aujourd’hui, à ${age(m, a)} ans, ${il} remplit les Zénith${total ? `. ${majuscule(total)}` : ''}.`;
  if (a.ville !== 'Mulhouse') return `Aujourd’hui, à ${age(m, a)} ans, ${il} joue à ${a.ville}${a.lienJoueur > 0.3 ? ` et demande encore de tes nouvelles` : ''}.`;
  const duo = (m.duos ?? []).find((x) => x.a === a.id || x.b === a.id), autre = duo && trouver(m, duo.a === a.id ? duo.b : duo.a), chez = a.contrat ? (a.contrat.org === 'joueur' ? 'sous contrat avec toi' : `chez ${m.orgs[a.contrat.org]?.nom ?? 'un concurrent'}`) : null;
  return `Aujourd’hui, à ${age(m, a)} ans, ${il} joue à Mulhouse${chez ? `, ${chez}` : ''}${autre ? `, souvent en duo avec ${autre.nom}` : ''}${total ? ` : ${total}` : ''}.`;
}

// ---------- Une année ----------
const INTERET = { jalon: 3, artiste: 2, rival: 1, mairie: 1, ville: 4, national: 0, presse: -4 };
export function choisirFaits(m, an) {
  const l = m.chronique.filter((c) => annee(c.t) === an && c.poids >= 2).map((c, i) => ({ c, v: c.poids * 10 + (INTERET[c.genre] ?? 0) + (c.ref && c.genre === 'artiste' && trouver(m, c.ref)?.rencontre ? 4 : 0) - i * 0.001 })).sort((x, y) => y.v - x.v), pris = [], parGenre = {}, vus = new Set();
  for (const { c } of l) { if (pris.length >= K.faitsParAn) break; if ((parGenre[c.genre] ?? 0) >= 3 || (c.ref && vus.has(c.ref))) continue; parGenre[c.genre] = (parGenre[c.genre] ?? 0) + 1; if (c.ref) vus.add(c.ref); pris.push(c); }
  return pris.sort((x, y) => x.t - y.t).map(({ t, texte, poids, genre, ref }) => ({ t, texte, poids, genre, ref }));
}
// Les années closes sont dans les annales, l’année en cours se lit dans la chronique.
export const recitAnnuel = (m, an) => (m.annales[an] ?? choisirFaits(m, an)).map((f) => ({ ...f }));

// La révélation de l’année : celui ou celle qui a le plus changé, vu d’ici. Renvoie { a, gain } ou null.
export function revelation(m) {
  let mieux = null;
  for (const a of m.artistes) if (a.statut !== 'retraite' && a.repere && !a.revele && (a.rencontre || a.ville === 'Mulhouse')) { const gain = niveau(a) - a.repere.niveau + (a.notoLocale - a.repere.local) * 0.15 + (a.notoNat - a.repere.nat) * 0.5; if (niveau(a) > 46 && gain > (mieux?.gain ?? 7)) mieux = { a, gain }; }
  return mieux;
}
