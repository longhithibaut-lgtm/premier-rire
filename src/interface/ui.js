// Briques d’interface : dialogues, panneaux, formulaires, annonces, jauges. Aucune règle de jeu ici.
import * as son from '../affichage/son.js';
import { nombre, typographier } from './francais.js';

export const $ = (s, r = document) => r.querySelector(s);
const ENTITES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ENTITES[c]);
export const euros = (n) => `${nombre(Math.round(n))}\u00a0€`;
export const signe = (n) => `${Math.round(n) >= 0 ? '+' : '−'}${euros(Math.abs(n))}`;
const doigt = matchMedia('(pointer: coarse)').matches;

// ---------- Jauges ----------
const pourcent = (v) => `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
export const barre = (v, indigo = false) => `<div class="barre${indigo ? ' b' : ''}"><i style="width:${pourcent(v)}"></i></div>`;
/** Une jauge d’humeur : verte quand tout va bien, rouge quand il faut agir. */
export const barreEtat = (v) => `<div class="barre ${v >= 0.6 ? 'bon' : v >= 0.35 ? 'moyen' : 'faible'}"><i style="width:${pourcent(v)}"></i></div>`;
/** « 7 à 14 », ou « 3 » quand les deux bornes se confondent. */
export const fourchette = (bas, haut) => (bas === haut ? nombre(bas) : `${nombre(bas)} à ${nombre(haut)}`);
/** Public prévu (bas à haut) et public nécessaire (seuil), sur la largeur de la salle. */
export function jaugePublic({ places, bas, haut, seuil }) {
  const x = (n) => `${Math.max(0, Math.min(100, n / places * 100))}%`, trop = seuil > places;
  return `<div class="jauge" aria-hidden="true"><i style="left:${x(bas)};width:max(6px, calc(${x(haut)} - ${x(bas)}))"></i>${seuil ? `<b style="left:${trop ? '100%' : x(seuil)}"></b>` : ''}</div>
  <div class="jauge-legende"><span class="prevu">Public prévu : ${fourchette(bas, haut)}</span>${seuil ? `<span class="seuil">Équilibre : ${nombre(Math.ceil(seuil))}${trop ? ', plus que la salle' : ''}</span>` : ''}<span>${nombre(places)} places</span></div>`;
}

// ---------- Annonces ----------
export function annoncer(texte, genre = '', duree = 4200) {
  const d = document.createElement('div'); d.className = genre; d.textContent = texte;
  $('#annonces').append(d);
  while ($('#annonces').children.length > 4) $('#annonces').firstChild.remove();
  d.minuterie = setTimeout(() => d.remove(), duree);
  return d;
}
/** Le temps qui passe : une seule annonce, qui additionne. « 10 min » puis « 10 min » donne « 20 min passent ». */
let tempsAnnonce = null;
export function annoncerTemps(minutes) {
  if (tempsAnnonce?.isConnected) { clearTimeout(tempsAnnonce.minuterie); tempsAnnonce.remove(); minutes += tempsAnnonce.total; }
  const h = Math.floor(minutes / 60), m = minutes % 60;
  const duree = h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`;
  tempsAnnonce = annoncer(`${duree} ${minutes === 60 ? 'passe' : 'passent'}`, 'temps', 3200);
  tempsAnnonce.total = minutes;
}

// ---------- Dialogues ----------
// Entrée ne choisit jamais à la place du joueur : quand il y a plusieurs réponses, aucune n’est présélectionnée.
// Il faut un chiffre, un clic, ou une flèche pour désigner une réponse avant de valider.
let choisirDialogue = null, ouvertA = 0;
export const dialogueOuvert = () => !!choisirDialogue;
/** choix : [texte] ou [{ t, note, off }]. Renvoie l’indice choisi. off = raison d’indisponibilité. indice : ce qu’on remarque chez la personne. */
export function dire(nom, texte, choix = ['Continuer'], { indice = null } = {}) {
  const d = $('#dialogue'), l = choix.map((c) => (typeof c === 'string' ? { t: c } : c));
  $('h2', d).textContent = nom; $('.indice', d).textContent = typographier(indice ?? ''); $('.indice', d).hidden = !indice;
  $('.texte', d).innerHTML = String(texte).split(/\n{2,}/).map((t) => `<p>${typographier(esc(t))}</p>`).join('');
  $('.choix', d).innerHTML = l.map((c, i) => `<button data-i="${i}" ${c.off ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${typographier(esc(c.t))}</span>${c.off || c.note ? `<small${(c.off || c.note).length < 26 ? ' class="court"' : ''}>${typographier(esc(c.off || c.note))}</small>` : ''}</button>`).join('');
  d.hidden = false; d.scrollTop = 0; ouvertA = performance.now();
  return new Promise((ok) => {
    choisirDialogue = (i) => { if (!l[i] || l[i].off) return; son.clic(); d.hidden = true; choisirDialogue = null; ok(i); };
    $('.choix', d).onclick = (e) => { const b = e.target.closest('button'); if (b) choisirDialogue?.(+b.dataset.i); };
    if (doigt) return;
    const seul = l.length === 1 && $('.choix button', d);
    (seul || d).focus({ focusVisible: false });
  });
}
/** Demande confirmation avant une action longue, chère ou définitive. */
export const confirmer = async (nom, texte, oui, non = 'Non, revenir') => (await dire(nom, texte, [non, oui])) === 1;

// ---------- Panneaux ----------
let fermerPanneau = null;
/**
 * Panneau modal. Les boutons data-v renvoient leur valeur ; les boutons data-a passent par surClic.
 * echap : valeur renvoyée par Échap. entree : valeur renvoyée par Entrée, réservée aux panneaux qu’on ne fait que lire.
 */
export function panneau(html, { etroit = false, classe = '', surClic = null, surChange = null, echap = null, entree = null } = {}) {
  const p = $('#panneau'), avant = document.activeElement;
  p.className = `papier${etroit ? ' etroit' : ''} ${classe}`; $('#voile').className = classe;
  p.innerHTML = typographier(html); $('#voile').hidden = false; p.scrollTop = 0; p.focus({ focusVisible: false }); ouvertA = performance.now();
  return new Promise((ok) => {
    fermerPanneau = (v) => { son.clic(); $('#voile').hidden = true; fermerPanneau = null; p.onclick = p.onchange = p.oninput = null; avant?.focus?.(); ok(v); };
    Object.assign(fermerPanneau, { echap, entree });
    p.onclick = (e) => {
      const b = e.target.closest('[data-v],[data-a]'); if (!b || b.disabled) return;
      if (b.dataset.a !== undefined) { son.clic(); surClic?.(b.dataset.a, b, p); return; }
      fermerPanneau(b.dataset.v);
    };
    if (surChange) p.onchange = p.oninput = () => surChange(p);
    surChange?.(p);
  });
}
/** Ferme le panneau ouvert en renvoyant v : utile quand une action du carnet ouvre une conversation. */
export const quitterPanneau = (v) => fermerPanneau?.(v);
export const puces = (nom, options, val) => `<div class="puces" role="radiogroup">${options.map(([v, t, off]) => `<label><input type="radio" name="${nom}" value="${esc(v)}" ${String(v) === String(val) ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
/** Plusieurs réponses à la fois : v est la liste cochée, max le nombre de choix permis. */
const cases = (nom, options, v, max) => `<div class="puces" data-max="${max}">${options.map(([x, t, off]) => `<label><input type="checkbox" name="${nom}" value="${esc(x)}" ${v.includes(x) ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
const cochees = (p, nom) => { const l = [...p.querySelectorAll(`[type=checkbox][name=${nom}]`)], max = +l[0]?.closest('[data-max]').dataset.max, oui = l.filter((x) => x.checked); for (const x of l) x.disabled = !x.checked && oui.length >= max; return oui.map((x) => x.value); };
export const valeur = (p, nom) => $(`[name=${nom}]:checked`, p)?.value ?? $(`[name=${nom}]`, p)?.value;

// Formulaire à puces avec aperçu en direct. Un champ : [clé, nom, options, valeur], ou [clé, nom, options, liste cochée, maximum].
export async function formulaire(entete, champs, apercu, valider, { texte = null, bloque = null } = {}) {
  const noms = [...champs.map((c) => c[0]), ...(texte ? [texte[0]] : [])];
  let reponses = null; const listes = new Set(champs.filter((c) => Array.isArray(c[3])).map((c) => c[0]));
  const r = await panneau(`${entete}
    <div class="formulaire"><div>${texte ? `<div class="champ"><label for="f-${texte[0]}">${texte[1]}</label><input type="text" id="f-${texte[0]}" name="${texte[0]}" maxlength="26" value="${esc(texte[2])}"></div>` : ''}
    ${champs.map(([cle, nom, options, v, max]) => `<div class="champ"><span>${nom}</span>${Array.isArray(v) ? cases(cle, options, v, max) : puces(cle, options, v)}</div>`).join('')}
    </div><div class="apercu" aria-live="polite"></div></div>
    <div class="actions"><button class="bouton" data-v="oui">${valider}</button><button class="bouton second" data-v="non">Plus tard</button></div>`, {
    classe: 'reglages', echap: 'non',
    surChange: (p) => { reponses = Object.fromEntries(noms.map((k) => [k, listes.has(k) ? cochees(p, k) : valeur(p, k)])); $('.apercu', p).innerHTML = typographier(apercu(reponses)); $('[data-v=oui]', p).disabled = !!bloque?.(reponses); },
  });
  return r === 'oui' ? reponses : null;
}

// ---------- Clavier ----------
// Une touche encore enfoncée, ou tapée par élan, ne valide rien. Un bilan qui vient de s’ouvrir attend un peu plus : on doit pouvoir le lire.
const MACHINAL = 350, LECTURE = 900;
function deplacerChoix(sens) {
  const l = [...document.querySelectorAll('#dialogue .choix button:not(:disabled)')], i = l.indexOf(document.activeElement);
  if (l.length) l[i < 0 ? (sens > 0 ? 0 : l.length - 1) : (i + sens + l.length) % l.length].focus({ focusVisible: true });
}
function garderLeFocus(e) { // Tab tourne dans la fenêtre ouverte
  const z = fermerPanneau ? $('#panneau') : $('#dialogue'), f = [...z.querySelectorAll('button:not(:disabled),input:not(:disabled),summary')]; if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { f[0].focus(); e.preventDefault(); }
}
addEventListener('keydown', (e) => {
  const ouvert = fermerPanneau || choisirDialogue; if (!ouvert) return;
  if (e.key === 'Enter' && (e.repeat || performance.now() - ouvertA < (choisirDialogue ? MACHINAL : LECTURE) && document.activeElement?.tagName !== 'INPUT')) { e.preventDefault(); return; }
  if (choisirDialogue) {
    if (/^(Digit|Numpad)[1-9]$/.test(e.code) && !e.repeat) { choisirDialogue(+e.code.slice(-1) - 1); e.preventDefault(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { deplacerChoix(e.key === 'ArrowDown' ? 1 : -1); e.preventDefault(); }
  }
  if (fermerPanneau && !choisirDialogue) {
    if (e.key === 'Escape' && fermerPanneau.echap !== null) { fermerPanneau(fermerPanneau.echap); return; }
    if (e.key === 'Enter' && fermerPanneau.entree !== null && document.activeElement === $('#panneau')) { fermerPanneau(fermerPanneau.entree); e.preventDefault(); return; }
  }
  if (e.key === 'Tab') garderLeFocus(e);
});
export const fondu = (on) => new Promise((ok) => { $('#fondu').classList.toggle('on', on); setTimeout(ok, 380); });
