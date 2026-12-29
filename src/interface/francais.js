// Le français du jeu : articles, prépositions, accords et nombres. Aucune phrase ne doit coller « à » devant « Le ».

const H_MUET = /^h(ôtel|ôpital|istoire|umour|élène|enriette|uguette|omme|eure)/i;
const VOYELLE = /^([aeiouàâäéèêëîïôöùûüœæ]|y[^aeiouéèêë])/i;
const elide = (mot) => VOYELLE.test(mot) || H_MUET.test(mot);

// Genre des lieux dont le nom ne porte pas d’article. « commun » : le mot perd sa majuscule au milieu d’une phrase.
const LIEUX_SANS_ARTICLE = {
  ancien: { genre: 'm', commun: true }, ancienne: { genre: 'f', commun: true }, salle: { genre: 'f', commun: true },
  tribunal: { genre: 'm', commun: true }, hôtel: { genre: 'm', commun: true }, lycée: { genre: 'm', commun: true },
  café: { genre: 'm' }, crédit: { genre: 'm' }, grand: { genre: 'm' }, hangar: { genre: 'm' }, bar: { genre: 'm' }, théâtre: { genre: 'm' },
  cabaret: { genre: 'm' }, club: { genre: 'm' }, atelier: { genre: 'm' }, comédie: { genre: 'f' }, cave: { genre: 'f' }, maison: { genre: 'f' },
};

// Sépare un nom propre de son article : { article: 'le' | 'la' | 'les' | 'l’' | 'chez' | '', reste }.
function analyser(nom) {
  const texte = String(nom).trim();
  const article = texte.match(/^(le|la|les)\s+(.+)$/i);
  if (article) return { article: article[1].toLowerCase(), reste: article[2] };
  const elision = texte.match(/^l[’'](.+)$/i);
  if (elision) return { article: 'l’', reste: elision[1] };
  const chez = texte.match(/^chez\s+(.+)$/i);
  if (chez) return { article: 'chez', reste: chez[1] };
  const connu = LIEUX_SANS_ARTICLE[texte.split(' ')[0].toLowerCase()];
  if (!connu) return { article: '', reste: texte };
  const reste = connu.commun ? minuscule(texte) : texte;
  return { article: elide(texte) ? 'l’' : connu.genre === 'f' ? 'la' : 'le', reste };
}

const composer = (formes) => (nom) => {
  const { article, reste } = analyser(nom);
  return formes[article] !== undefined ? formes[article] + reste : (elide(reste) ? formes.elision : formes.nu) + reste;
};
/** « le Bretzel penché », « l’ancien cinéma », « chez Personne » */
export const le = composer({ le: 'le ', la: 'la ', les: 'les ', 'l’': 'l’', chez: 'chez ', nu: '', elision: '' });
/** « au Bretzel penché », « à la salle des Tisserands », « à l’hôtel de ville » */
export const au = composer({ le: 'au ', la: 'à la ', les: 'aux ', 'l’': 'à l’', chez: 'chez ', nu: 'à ', elision: 'à ' });
/** « du Bretzel penché », « de la salle des Tisserands », « d’Inès », « de Théo » */
export const du = composer({ le: 'du ', la: 'de la ', les: 'des ', 'l’': 'de l’', chez: 'de chez ', nu: 'de ', elision: 'd’' });

/** Pour une personne : son prénom ne porte jamais d’article. */
export const de = (nom) => `${elide(nom) ? 'd’' : 'de '}${nom}`;

export const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const minuscule = (t) => t.charAt(0).toLowerCase() + t.slice(1);

/** accord(a.femme, 'connu', 'connue') ; sans féminin donné, on ajoute un e. */
export const accord = (femme, masculin, feminin = `${masculin}e`) => (femme ? feminin : masculin);
/** pluriel(3, 'date') → « 3 dates ». En français, zéro et un restent au singulier. */
export const pluriel = (n, mot, mots = `${mot}s`) => `${nombre(n)} ${s(n) ? mots : mot}`;
export const s = (n) => (Math.abs(n) >= 2 ? 's' : '');
export const liste = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);

/** Nombre à la française : virgule décimale, espaces insécables dans les milliers. */
export const nombre = (x, decimales = 0) => Number(x).toLocaleString('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
export const ordinal = (n) => (n === 1 ? '1ʳᵉ' : `${n}ᵉ`);

/** Espaces insécables autour des guillemets et avant la ponctuation double : aucun « » » ne se retrouve seul en début de ligne. */
export const typographier = (texte) => String(texte).replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»').replace(/ ([?!:;])(?=[\s<»\u00a0]|$)/g, '\u202f$1').replace(/(\d) (min|h|dates?|places?)\b/g, '$1\u00a0$2').replace(/(\d) sur (\d)/g, '$1\u00a0sur\u00a0$2').replace(/ sur 100\b/g, ' sur\u00a0100');

/** « Loyer et charges, L’ancienne mercerie » devient « Loyer et charges de l’ancienne mercerie ». */
export function libellePoste(poste) {
  const [, quoi, nom] = String(poste).match(/^(Loyer et charges|Entretien|Travaux|Contrat|Commission), (.+)$/) ?? [];
  return quoi ? `${quoi} ${du(nom)}` : contracter(poste);
}

/** Filet de sécurité pour les récits du moteur : « à Le Bide » devient « au Bide ». */
export const contracter = (texte) => String(texte)
  .replace(/(^|[\s«(])([àÀ]|[dD]e) (Le|Les) (?=\p{Lu})/gu, (_, avant, prep, article) => {
    const forme = { à: { Le: 'au', Les: 'aux' }, de: { Le: 'du', Les: 'des' } }[prep.toLowerCase()][article];
    return `${avant}${prep[0] === prep[0].toUpperCase() ? majuscule(forme) : forme} `;
  })
  .replace(/(^|[\s«(])([dD])e (?=[AEIOUÀÂÉÈÊÎÔÛ]\p{Ll}|Hélène|Henriette|Huguette)/gu, '$1$2’')
  .replace(/(^|[\s«(])([qQ])ue (?=[AEIOUÀÂÉÈÊÎÔÛ]\p{Ll}|Hélène)/gu, '$1$2u’')
  .replace(/, L’(?=\p{Ll})/gu, ', l’');
