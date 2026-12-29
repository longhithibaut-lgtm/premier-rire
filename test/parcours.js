// Parcours d’interface, à lancer avec Playwright (browser_run_code_unsafe) : contrat, club, travaux, élections, faillite, reprise.
async (page) => {
  const ctx = await page.context().browser().newContext({ viewport: { width: 1280, height: 760 } });
  const p = await ctx.newPage(), out = {}, console_ = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console_.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => console_.push('PAGE ' + String(e).slice(0, 300)));
  const dossier = 'captures/';
  try {
    await p.goto('http://localhost:8791/Premier%20Rire.html#test'); await p.waitForSelector('#panneau [data-v]', { timeout: 20000 });
    await p.addScriptTag({ url: '/test/automate.js' });
    await p.evaluate(() => {
      window.w = (t) => new Promise((r) => setTimeout(r, t));
      window.parler = async (x, z, motif) => { await essai.attendre((v) => v.etat === 'marche'); essai.aller(x, z); await essai.attendre((v) => v.invite && (!motif || motif.test(v.invite)), 8000); interagir(); return essai.attendre((v) => v.dialogue || v.panneau, 8000); };
      const CIBLES = { mercerie: /mercerie|club|Premier Rire/i, maison: /chez toi/i, mairie: /hôtel de ville/i }; // l’invite doit parler du bon lieu
      window.porte = (id) => parler(lieux[id].porte.x, lieux[id].porte.z, CIBLES[id]);
      window.sortir = async () => { for (let i = 0; i < 8 && essai.vue(9).dialogue; i++) { const b = [...document.querySelectorAll('#dialogue .choix button')].filter((x) => !x.disabled); b[b.length - 1].click(); await w(150); } };
    });
    await p.evaluate(async () => { document.querySelector('#panneau [data-v=neuf], #panneau .bouton').click(); await w(2500); await essai.derouler(8000); });
    const etape = async (nom, f) => { try { out[nom] = await p.evaluate(f); } catch (e) { out[nom] = 'ÉCHEC ' + String(e).slice(0, 400); await p.evaluate(() => sortir()).catch(() => 0); } await p.screenshot({ path: `${dossier}${nom}.png` }); };
    await etape('1-contrat', async () => {
      const x = artistesVille()[0], a = x.a; J.m.orgs.joueur.tresorerie = 30000; a.rencontre = true; a.vu = 3; a.lienJoueur = 0.6; await parler(x.x + 1.1, x.z + 0.7, /Parler|Aborder/); await essai.choisir(/contrat/); await w(500);
      const texte = essai.vue(600).panneau; const chers = [...document.querySelectorAll('#panneau [name=mensualite]')]; chers[chers.length - 1].click(); document.querySelector('#panneau [data-v=oui]').click(); await essai.attendre((v) => v.dialogue, 5000); const rep = essai.vue().dialogue.texte; await sortir(); return { texte, rep, contrat: a.contrat };
    });
    await etape('2-club', async () => {
      await porte('mercerie'); await essai.choisir(/Étudier/); await w(500); document.querySelector('#panneau [name=pret][value=non]').click(); await w(200); const texte = essai.vue(1500).panneau; document.querySelector('#panneau [data-v=oui]').click(); await w(800); const v = essai.vue(300); await sortir(); await w(300); return { texte, v, baux: J.m.orgs.joueur.baux, caisse: J.m.orgs.joueur.tresorerie };
    });
    await etape('3-travaux', async () => { const o = J.m.orgs.joueur; o.baux[0].etat = 0.3; o.tresorerie = 20000; const v = await porte('mercerie'); await essai.choisir(/[Rr]énov|[Tt]ravaux|Rafraîchir/); await w(300); const c = essai.vue(400); const b = [...document.querySelectorAll('#dialogue .choix button')].filter((x) => !x.disabled); b.find((x) => /Lancer|Oui|Payer|Faire|travaux/i.test(x.textContent))?.click(); await w(400); const r = { v: v.dialogue, c, etat: o.baux[0].etat, caisse: o.tresorerie }; await sortir(); return r; });
    await etape('4-elections', async () => { J.m.mairie.prochaine = J.m.t + 6; await porte('maison'); await essai.choisir(/passer le mois/); await essai.attendre((v) => v.panneau, 20000); const bilan = essai.vue(1500).panneau; document.querySelector('#panneau .actions [data-v], #panneau .bouton').click(); await w(2500); await essai.derouler(15000).catch(() => 0); const v = await porte('mairie'); const b = [...document.querySelectorAll('#dialogue .choix button')].find((x) => /Soutenir/.test(x.textContent) && !x.disabled); b?.click(); await w(400); const demande = essai.vue(300).dialogue; [...document.querySelectorAll('#dialogue .choix button')].find((x) => !x.disabled && /^\d?(Soutenir|Oui|Confirmer|Annoncer|Le dire)/.test(x.textContent))?.click(); await w(400); const r = { demande, bilan, mairie: v.dialogue, soutien: J.m.mairie.soutien }; await sortir(); return r; });
    await etape('5-faillite', async () => { const r = []; for (let i = 0; i < 4 && J.m.orgs.joueur.baux.length; i++) { J.m.orgs.joueur.tresorerie = -20000; await porte('maison'); await essai.choisir(/passer le mois/); await essai.attendre((v) => v.panneau, 20000); r.push(essai.vue(500).panneau); document.querySelector('#panneau .actions [data-v], #panneau .bouton').click(); await w(2500); await essai.derouler(15000).catch(() => 0); } return { r, prets: J.m.orgs.joueur.prets, caisse: J.m.orgs.joueur.tresorerie, etat: J.etat }; });
    out.robot = await p.evaluate(() => automate(12000)).then((r) => ({ n: r.n, mois: r.mois, erreurs: r.erreurs, etat: r.etat }));
    out.reprise = await (async () => { const avant = await p.evaluate(() => [J.m.t, Math.round(J.m.orgs.joueur.tresorerie)]); await p.reload(); await p.waitForSelector('#panneau [data-v]', { timeout: 20000 }); return { avant, apres: await p.evaluate(() => document.querySelector('#panneau').innerText.slice(0, 200)) }; })();
  } catch (e) { out.fatal = String(e).slice(0, 500); }
  out.console = [...new Set(console_)].slice(0, 12); await ctx.close(); return out;
}
