# Premier Rire

Un passionné d'humour veut faire de Mulhouse la capitale française du stand-up. On explore la ville à pied, on monte des soirées, et une société entière réagit.

**Jouer** : ouvrir `Premier Rire.html` dans un navigateur (aucune installation, fonctionne hors ligne).

**Branches** : `main` contient la version jouable et testée. `en-cours` contient le travail interrompu (son, fluidité, producteur, festivals), assemblé sans erreur mais jamais testé ensemble ; son état est décrit dans `REPRISE.md`.

## Développer

```
npm install
npm run build        # assemble « Premier Rire.html »
npm test             # 32 règles du moteur, puis l'équilibre sur 24 graines et 20 ans (environ 2 minutes)
npm run ecoute       # assemble « ecoute.html », la page où l'on écoute chaque son
node test/decennies.mjs batisseur 42 20   # raconte une partie : profil, graine, années
```

`Premier Rire.html#test` expose les objets du jeu dans la console ; `test/automate.js` y ajoute un joueur automatique.

## Architecture

Trois couches, une seule direction : `sim` ne connaît ni l'affichage ni l'interface.

| Dossier | Rôle |
|---|---|
| `src/sim/` | Le moteur, sans affichage. Le monde est un objet JSON, un tour vaut un mois. |
| `src/affichage/` | Three.js et son : ville, personnages, salle. Lit le monde, ne décide rien. |
| `src/interface/` | Dialogues, carnet, rencontres, textes. Agit seulement par `commandes`. |
| `src/jeu.js` | Relie le tout : boucle, déplacements, journée, soirée, sauvegarde. |

### Le moteur

| Module | Contenu |
|---|---|
| `params.js` | Tous les réglages d'équilibrage |
| `alea.js` | Hasard reproductible, dont l'état est sauvegardé avec le monde |
| `population.js` | 72 segments (6 quartiers × 4 âges × 3 revenus) : connaissance, intérêt, lassitude, habitudes, attachements, renouvellement |
| `marche.js` | Qui sort et où : choix entre toutes les soirées du mois et le canapé |
| `artistes.js` | Carrières : progression, moral, liens, départs, percées, abandons, contrats |
| `economie.js` | Coûts, recettes, charges, banque, prévisions |
| `acteurs.js` | Bars, associations, clubs rivaux, Grand Théâtre |
| `institutions.js` | Mairie, élections, subventions, presse |
| `national.js` | Mode nationale, numérique, conjoncture, crises, classement des villes |
| `evenements.js` | Décisions imposées par la vie locale |
| `chronique.js` | Récit et séries statistiques |
| `moteur.js` | Commandes du joueur, tour de jeu, sauvegarde versionnée |

Un mois : `ouvrirMois` (les rivaux programment) → commandes du joueur → `jouerSoirees` (le public se répartit) → `cloreMois` (comptes, bouche-à-oreille, carrières, politique, faillites).

**Ajouter un système** : un module dans `sim`, un appel dans `cloreMois`, une commande si le joueur agit, ses réglages dans `params.js`. Si le format du monde change, augmenter `VERSION` et écrire une migration dans `moteur.js`.

Le joueur est une organisation comme les autres (`orgs.joueur`) : mêmes programmes, mêmes comptes, même marché que ses rivaux. C'est ce qui permettra d'ajouter producteur, festival ou direction de théâtre.

Voir `conception.md` pour le plan du jeu et `LICENCES-TIERS.md` pour les composants de tiers.
