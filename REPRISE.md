# Où en est le projet (nuit du 28 au 29 décembre 2026)

Tout a été arrêté volontairement. Rien ne tourne en arrière-plan.

## Ce qui est jouable
`Premier Rire.html` : ville embellie, interface refaite, simulation corrigée. Testée de bout en bout (contrat, club, travaux, élections, faillite, reprise d'une partie).
Ses sources exactes : la branche `main` (copie locale : `sauvegardes/version-jouable/`).

## Ce qui est en cours : la branche `en-cours`
Ces changements ne sont PAS dans la version jouable et n'ont pas été testés ensemble.

| Chantier | État | Ce qui manque |
|---|---|---|
| Son et musique | Terminé (`son.js`, `ambiance.js`, page `ecoute.html`) | À brancher dans `src/jeu.js` ; `salle.js` est déjà branché. Personne ne l'a encore écouté |
| Textes relus | 39 textes de rue et de scène réécrits | Six dilemmes à rééquilibrer dans `src/sim` (voir plus bas) et quelques textes du moteur |
| Fluidité, marche, lumière | Interrompu pendant ses mesures finales | Relire, mesurer, vérifier la marche |
| Métiers | Producteur et festival écrits (`spectacles.js`, `festivals.js`), Grand Théâtre non commencé | Relire, lancer les tests, équilibrer |
| Soirée jouable en régie | À peine commencée | Tout |
| Critique débutant, audit du code | Interrompus sans rapport | À relancer si besoin |

## Pour reprendre, dans l'ordre
1. `npm test`, puis `node build.mjs essai.html` et jouer cette version d'essai.
2. Brancher le son dans `src/jeu.js` : `ambiance()` quatre fois par seconde, `pas()` à chaque foulée, `son.generique()` à l'écran titre, réglages avec `son.reglerVolumes()`.
3. Rééquilibrer les dilemmes où un choix gratuit bat tous les autres : `lyceens`, `paris`, `retour`, `voisins`, `equipe`, `demission`.
4. Quand tout passe : `npm run build` remplace la version jouable.
5. Rédiger le bilan précis demandé par l'auteur (opérationnel, simplifié, visuel, limites, architecture, suite).

En cas de problème, repartir de la branche `main`.
