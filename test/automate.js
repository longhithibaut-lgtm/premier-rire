// Outils d’essai, à coller dans la page ouverte avec #test. automate(ms) joue tout seul en cliquant dans la vraie interface ;
// essai.* sert à piloter une partie pas à pas (depuis Playwright ou la console).
window.erreurs = []; addEventListener('error', (e) => erreurs.push(e.message)); addEventListener('unhandledrejection', (e) => erreurs.push(String(e.reason?.stack ?? e.reason).slice(0, 400)));
window.vus = {};
{
  const q = (s) => document.querySelector(s), dort = (t) => new Promise((r) => setTimeout(r, t)), hasard = (l) => l[Math.floor(Math.random() * l.length)];
  const boutons = () => [...document.querySelectorAll('#dialogue .choix button')];

  window.essai = {
    /** Ce que le joueur a sous les yeux. */
    vue(longueur = 1200) {
      const d = q('#dialogue'), v = q('#voile');
      return {
        etat: J.etat, invite: q('#invite').hidden ? null : q('#invite span').textContent, objectif: q('#piste-t').textContent,
        dialogue: d.hidden ? null : { nom: q('#dialogue h2').textContent, indice: q('#dialogue .indice').textContent, texte: q('#dialogue .texte').innerText, choix: boutons().map((b) => `${b.textContent}${b.disabled ? ' [indisponible]' : ''}`) },
        panneau: v.hidden ? null : q('#panneau').innerText.slice(0, longueur),
      };
    },
    /** Attend que la condition devienne vraie. */
    async attendre(condition, ms = 20000) { const fin = performance.now() + ms; while (!condition(essai.vue(200))) { if (performance.now() > fin) throw new Error(`Attente trop longue : ${JSON.stringify(essai.vue(300))}`); await dort(40); } return essai.vue(); },
    /** Clique sur la première réponse disponible dont le texte correspond. */
    async choisir(motif) { const b = boutons().find((x) => !x.disabled && motif.test(x.textContent)); if (!b) throw new Error(`Aucun choix ${motif} : ${JSON.stringify(essai.vue(300))}`); b.click(); await dort(80); },
    aller(x, z) { H.x = x; H.z = z; H.v = 0; },
    /** Entre chez quelqu’un, par la porte. */
    async entrer(id) { const p = lieux[id].porte; await essai.attendre((v) => v.etat === 'marche'); essai.aller(p.x, p.z); await dort(250); interagir(); await dort(150); return essai.vue(); },
    async artiste(a) { const x = artistesVille().find((y) => y.a === a || y.a.id === a) ?? artistesVille()[0]; await essai.attendre((v) => v.etat === 'marche'); essai.aller(x.x + 1.1, x.z + 0.7); await dort(250); interagir(); await dort(150); return essai.vue(); },
    async passant(genre) { const p = passants().find((x) => !x.vu && (!genre || x.genre === genre)); if (!p) return null; await essai.attendre((v) => v.etat === 'marche'); essai.aller(p.x + 0.9, p.z); await dort(200); interagir(); await dort(150); return essai.vue(); },
    /** Joue un mois entier dans une salle : radio, affiches, reprise si besoin, soirée. S’arrête sur le bilan. */
    async mois(lieu, affiches = 4) {
      const finir = async () => { while (essai.vue(9).dialogue) await essai.choisir(/À bientôt|autre fois|Garder|bonne journée|S’écarter|Passer|Remercier|Rester|plus tard|./); };
      await finir(); await essai.entrer('radio'); await essai.choisir(/antenne|autre fois/); await finir();
      for (const c of ville.colonnes.slice(0, affiches)) { essai.aller(c.x + 1.7, c.z); await dort(220); interagir(); await dort(100); await finir(); }
      const v = await essai.entrer(lieu); if (v.dialogue.choix.some((c) => /Reprendre|Refaire/.test(c))) { await essai.choisir(/Reprendre|Refaire/); await finir(); await essai.entrer(lieu); }
      await essai.choisir(/Attendre|Lancer/); return essai.derouler(90000);
    },
    /** Passe les dialogues à une seule réponse, et prend la première réponse disponible sinon, jusqu’à la rue ou un panneau. */
    async derouler(ms = 60000) { const fin = performance.now() + ms; while (performance.now() < fin) { soiree()?.accelerer(); const v = essai.vue(100); if (v.dialogue) boutons().find((b) => !b.disabled)?.click(); else if (v.panneau || v.etat === 'marche') return essai.vue(); await dort(60); } throw new Error('Trop long'); },
  };

  // Joueur automatique : il clique au hasard, évite seulement de tout arrêter ou de sauter une année.
  const EVITE = /Rendre les clés|Annuler|un an|trois mois|Laisser filer/;
  window.automate = async (ms) => {
    const fin = performance.now() + ms; let n = 0;
    while (performance.now() < fin) {
      n++; const v = essai.vue(80); soiree()?.accelerer();
      if (v.dialogue) { vus[v.dialogue.nom] = (vus[v.dialogue.nom] ?? 0) + 1; const l = boutons().filter((b) => !b.disabled); hasard(l.filter((b) => !EVITE.test(b.textContent)).length ? l.filter((b) => !EVITE.test(b.textContent)) : l)?.click(); await dort(15); continue; }
      if (v.panneau !== null) {
        const p = q('#panneau'), reglages = [...p.querySelectorAll('input[type=radio]:not(:disabled)')], actions = [...p.querySelectorAll('[data-a]:not(:disabled)')]; for (let i = 0; i < 2 && reglages.length; i++) hasard(reglages).click();
        if (actions.length && Math.random() < 0.75) { hasard(actions).click(); await dort(10); continue; }
        (hasard([...p.querySelectorAll('[data-v]:not(:disabled)')]) ?? p.querySelector('[data-v]'))?.click(); await dort(20); continue;
      }
      if (v.etat === 'marche') {
        const z = Math.random(), portes = Object.values(lieux).map((l) => l.porte), a = artistesVille(), c = z < 0.4 && a.length ? hasard(a) : z < 0.8 ? hasard(portes) : z < 0.9 ? hasard(passants()) : hasard(ville.colonnes);
        essai.aller(c.x + 0.6, c.z + 0.6); await dort(40); if (Math.random() < 0.08) q(hasard(['[data-o=carnet]', '[data-o=plan]'])).click(); else interagir(); J.jour.minute += 25; await dort(20); continue;
      }
      await dort(30);
    }
    return { n, mois: J.m.t, etat: J.etat, erreurs: erreurs.slice(0, 6), tresorerie: J.m.orgs.joueur.tresorerie, statut: J.m.orgs.joueur.statut, baux: J.m.orgs.joueur.baux, suivis: J.memo.favoris.length, promesses: J.memo.promesses.length, vus };
  };
}
