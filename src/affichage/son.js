// Tout le son est synthétisé : rires, applaudissements, contrebasse et balais.
let ctx, maitre, musique, bruit, coupe = false, minuteur, pas = 0, prochain = 0;
export function demarrer() {
  if (ctx) { ctx.resume?.(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  maitre = ctx.createGain(); maitre.gain.value = coupe ? 0 : 0.8; maitre.connect(ctx.destination);
  musique = ctx.createGain(); musique.gain.value = 0.16; musique.connect(maitre);
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; bruit = b;
  prochain = ctx.currentTime + 0.2; minuteur = setInterval(jazz, 90);
}
export function muet(v) { coupe = v; if (maitre) maitre.gain.setTargetAtTime(v ? 0 : 0.8, ctx.currentTime, 0.05); }
export const volumeMusique = (v) => musique?.gain.setTargetAtTime(v, ctx.currentTime, 0.6);
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function note(f, t, d, v, type = 'triangle', dest = maitre, fin = f) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(fin, t + d); env(g, t, 0.012, v, d); o.connect(g).connect(dest); o.start(t); o.stop(t + d + 0.1); }
function souffle(t, d, v, f, q = 1, dest = maitre, type = 'bandpass') { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruit; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t, 0.006, v, d); s.connect(fl).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + d + 0.1); }

// Blues en fa, basse marchante.
const GRILLE = [41, 46, 41, 41, 46, 46, 41, 38, 43, 48, 41, 48];
function jazz() {
  if (!ctx || ctx.state !== 'running') return;
  if (prochain < ctx.currentTime - 1) prochain = ctx.currentTime + 0.1;
  while (prochain < ctx.currentTime + 0.25) {
    const mesure = Math.floor(pas / 4) % 12, temps = pas % 4, r = GRILLE[mesure], suiv = GRILLE[(mesure + 1) % 12];
    const m = [r, r + 4, r + 7, suiv + (Math.random() < 0.5 ? 1 : -1)][temps], hz = (n) => 440 * 2 ** ((n - 69) / 12);
    note(hz(m), prochain, 0.42, 0.55, 'triangle', musique, hz(m) * 0.995); note(hz(m) * 2, prochain, 0.12, 0.09, 'sine', musique);
    souffle(prochain, 0.09, temps % 2 ? 0.16 : 0.07, 7200, 0.8, musique); if (temps % 2) souffle(prochain + 0.3, 0.05, 0.08, 8200, 1, musique);
    if (temps === 0 && Math.random() < 0.55) for (const i of [16, 22, 26]) note(hz(r + i), prochain + 0.3, 0.3, 0.07, 'sine', musique);
    prochain += 0.46; pas++;
  }
}
// Une foule qui rit : chaque voix est une suite de « ha » filtrés.
export function rire(force = 0.5, foule = 20) {
  if (!ctx) return; const t0 = ctx.currentTime, voix = Math.min(16, 2 + Math.round(foule * 0.16 * (0.4 + force)));
  for (let i = 0; i < voix; i++) {
    const femme = Math.random() < 0.5, f0 = femme ? 250 + Math.random() * 130 : 120 + Math.random() * 70, debut = t0 + Math.random() * 0.35, n = 2 + Math.round(force * 6 + Math.random() * 2), rythme = 0.145 + Math.random() * 0.06;
    const a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), s = ctx.createGain(), pan = ctx.createStereoPanner(); a.type = b.type = 'bandpass'; a.frequency.value = femme ? 950 : 740; b.frequency.value = femme ? 1500 : 1180; a.Q.value = 4; b.Q.value = 5; s.gain.value = 0.35 / Math.sqrt(voix) * (0.5 + force); pan.pan.value = Math.random() * 1.6 - 0.8; a.connect(s); b.connect(s); s.connect(pan).connect(maitre);
    for (let k = 0; k < n; k++) { const t = debut + k * rythme, o = ctx.createOscillator(), g = ctx.createGain(), p = f0 * (1.25 - k * 0.05); o.type = 'sawtooth'; o.frequency.setValueAtTime(p * 1.15, t); o.frequency.exponentialRampToValueAtTime(p * 0.85, t + rythme * 0.7); env(g, t, 0.02, 0.9 * (1 - k / (n + 2)), rythme * 0.55); o.connect(g); g.connect(a); g.connect(b); o.start(t); o.stop(t + rythme); souffle(t, 0.05, 0.05, 1800, 1, s); }
  }
}
export function applaudir(d = 2.4, force = 0.6) { if (!ctx) return; const t = ctx.currentTime, n = Math.round(90 * force * d); for (let i = 0; i < n; i++) { const x = Math.random(); souffle(t + x * d, 0.035, 0.1 * (1 - x * 0.7), 900 + Math.random() * 1400, 1.2); } }
export const clic = () => ctx && note(520, ctx.currentTime, 0.07, 0.08, 'triangle', maitre, 700);
export const succes = () => ctx && [523, 659, 784].forEach((f, i) => note(f, ctx.currentTime + i * 0.08, 0.22, 0.12));
export const echec = () => ctx && [330, 262].forEach((f, i) => note(f, ctx.currentTime + i * 0.13, 0.25, 0.12, 'triangle', maitre, f * 0.94));
export const argent = () => ctx && [1568, 2093].forEach((f, i) => note(f, ctx.currentTime + i * 0.07, 0.25, 0.07, 'sine'));
export const colle = () => { if (!ctx) return; for (let i = 0; i < 3; i++) souffle(ctx.currentTime + i * 0.16, 0.12, 0.2, 1400 + i * 300, 0.8); };
export const cloche = () => ctx && [880, 1108].forEach((f, i) => note(f, ctx.currentTime + i * 0.35, 0.7, 0.1, 'sine'));
export const batterie = () => { if (!ctx) return; const t = ctx.currentTime; souffle(t, 0.1, 0.35, 1900, 0.7); souffle(t + 0.16, 0.1, 0.35, 1700, 0.7); note(110, t + 0.16, 0.16, 0.4, 'sine', maitre, 60); souffle(t + 0.36, 0.7, 0.22, 6500, 0.5); };
