// L’étoile qui permet de suivre un artiste, partout où son nom apparaît.
import { esc } from './ui.js';
import { estSuivi } from './memoire.js';

const ETOILE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z"/></svg>';
export const boutonSuivre = (memo, a, long = false) => { const suivi = estSuivi(memo, a.id), texte = suivi ? `Tu suis ${a.nom}` : `Suivre ${a.nom}`; return `<button class="suivi${long ? ' long' : ''}" data-a="suivre:${a.id}" aria-pressed="${suivi}" title="${esc(texte)}" ${long ? '' : `aria-label="${esc(texte)}"`}>${ETOILE}${long ? esc(texte) : ''}</button>`; };
