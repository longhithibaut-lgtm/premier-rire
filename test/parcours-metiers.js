// Parcours d’interface des métiers, à lancer avec Playwright (browser_run_code_unsafe) après « node build.mjs essai-metiers.html ».
async (page) => {
  const ctx = await page.context().browser().newContext({ viewport: { width: 1280, height: 760 } });
  const p = await ctx.newPage(), out = {}, bruit = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) bruit.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => bruit.push('PAGE ' + String(e).slice(0, 300)));
  const dossier = 'captures/';
  try {
    await p.goto('http://localhost:8791/essai-metiers.html#test'); await p.waitForSelector('#panneau [data-v]', { timeout: 20000 });
    await p.addScriptTag({ url: '/test/automate.js' });
    await p.evaluate(() => {
      window.w = (t) => new Promise((r) => setTimeout(r, t));
      window.parler = async (x, z, motif) => { await essai.attendre((v) => v.etat === 'marche'); essai.aller(x, z); await essai.attendre((v) => v.invite && (!motif || motif.test(v.invite)), 8000); interagir(); return essai.attendre((v) => v.dialogue || v.panneau, 8000); };
      window.sortir = async () => { for (let i = 0; i < 8 && essai.vue(9).dialogue; i++) { const b = [...document.querySelectorAll('#dialogue .choix button')].filter((x) => !x.disabled); b[b.length - 1].click(); await w(150); } };
    });
    await p.evaluate(async () => { document.querySelector('#panneau [data-v=neuf], #panneau .bouton').click(); await w(2500); await essai.derouler(8000); });
    const etape = async (nom, f) => { try { out[nom] = await p.evaluate(f); } catch (e) { out[nom] = 'ÉCHEC ' + String(e).slice(0, 500); } await p.screenshot({ path: `${dossier}${nom}.png` }); };
    await etape('p1-proposer', async () => {
      const x = artistesVille()[0], a = x.a; J.m.orgs.joueur.tresorerie = 14000; Object.assign(a, { rencontre: true, vu: 5, passages: 40, lienJoueur: 0.7, statut: 'semi' }); window.A = a;
      await parler(x.x + 1.1, x.z + 0.7, new RegExp(a.nom)); await essai.choisir(/spectacle d’une heure/); await w(500); document.querySelectorAll('#panneau [name=metteur]')[1].click(); await w(200); return essai.vue(1500).panneau;
    });
    await etape('p2-accepte', async () => { document.querySelector('#panneau [data-v=oui]').click(); await essai.attendre((v) => v.dialogue, 5000); const t = essai.vue().dialogue; await sortir(); return { t, s: J.m.spectacles[0]?.titre }; });
    await etape('p3-rodage', async () => { const s = J.m.spectacles[0]; s.phase = 'rodage'; s.sommet = 63; s.qualite = 45; await essai.attendre((v) => v.etat === 'marche'); const q = lieux.potiers.porte; await parler(q.x, q.z, /Solène/); const d = essai.vue().dialogue; await essai.choisir(/Roder/); await w(500); return { d, p: essai.vue(1200).panneau }; });
    await etape('p4-soiree', async () => { document.querySelector('#panneau [data-v=oui]').click(); await w(800); const q = lieux.potiers.porte; await parler(q.x, q.z, /Solène/); const d = essai.vue().dialogue; await essai.choisir(/Attendre|Lancer/); await essai.attendre((v) => v.panneau, 60000).catch(() => essai.derouler(60000)); return { d, bilan: essai.vue(1800).panneau }; });
    await etape('p5-carnet', async () => { document.querySelector('#panneau .actions [data-v]').click(); await w(2500); await essai.derouler(15000).catch(() => 0); await essai.attendre((v) => v.etat === 'marche'); document.querySelector('[data-o=carnet]').click(); await w(400); document.querySelector('[data-a="onglet:projets"]').click(); await w(200); return essai.vue(1500).panneau; });
    await etape('p6-tournee', async () => { document.querySelector('[data-a^="spectacle:tournee"]').click(); await w(500); return essai.vue(1800).panneau; });
    await etape('p7-route', async () => { document.querySelector('#panneau [data-v=oui]').click(); await w(500); const t = essai.vue().dialogue; await sortir(); await w(300); document.querySelector('#panneau [data-v=ok]')?.click(); await w(300); const s = J.m.spectacles[0]; s.tournee.depuis = J.m.t; const q = lieux.maison.porte; await parler(q.x, q.z, /chez toi/i); await essai.choisir(/passer le mois/); await essai.attendre((v) => v.panneau, 20000); return { t, bilan: essai.vue(2500).panneau }; });
  } catch (e) { out.fatal = String(e).slice(0, 500); }
  out.console = [...new Set(bruit)].slice(0, 12); await ctx.close(); return out;
}
