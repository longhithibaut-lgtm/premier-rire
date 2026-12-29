// Ce que disent les gens quand on leur parle : caractères des artistes, passants, patrons. Du texte et des indices, aucune règle.

// ---------- Caractères ----------
// Le trait le plus marqué d’un artiste décide de ce qu’il demande. Les indices le trahissent avant toute question.
export const CARACTERES = {
  ambition: {
    nom: 'veut aller loin',
    indices: ['Compte les places assises en marchant.', 'Regarde par-dessus ton épaule, au cas où quelqu’un de plus utile passerait.', 'Connaît par cœur les dates des trois prochains festivals.'],
    argument: '« Dans deux ans, cette ville aura une vraie scène. Autant y être le premier jour. »',
  },
  trac: {
    nom: 'doute beaucoup',
    indices: ['Parle surtout à ses chaussures.', 'Garde les deux mains dans ses poches, même pour dire bonjour.', 'Rit très vite, puis s’excuse d’avoir ri.'],
    argument: '« Tu monteras quand tu voudras. Personne ne te poussera, pas même moi. »',
  },
  travail: {
    nom: 'travaille sans arrêt',
    indices: ['Mime une chute en silence, corrige, recommence.', 'Son carnet est plein de ratures numérotées.', 'A trois stylos dans la poche. Deux sont vides.'],
    argument: '« On relira nos textes ensemble. Sans pitié. »',
  },
  bande: {
    nom: 'aime la troupe',
    indices: ['Salue tout le monde, même le réverbère.', 'Partage son bretzel avant de donner son nom.', 'Connaît déjà le prénom de ta mère.'],
    argument: '« On sera sept, et il y aura toujours à manger. »',
  },
  solitude: {
    nom: 'préfère le calme',
    indices: ['A choisi le seul coin à l’ombre.', 'Garde un écouteur dans l’oreille.', 'Répond en trois mots. Quatre, les bons jours.'],
    argument: '« Une signature, une réunion par an, et on te laisse tranquille. »',
  },
  mefiance: {
    nom: 'se méfie des promesses',
    indices: ['Te regarde comme un contrat où il manquerait une page.', 'Te demande deux fois ton nom.', 'Recule d’un pas quand tu dis « projet ».'],
    argument: '« Lis les statuts avant de signer. Emporte-les, même. »',
  },
};
export function caractere(a) {
  const p = a.perso, traits = { ambition: p.ambition, trac: 1 - p.audace, travail: p.travail, bande: p.sociabilite, solitude: 1 - p.sociabilite, mefiance: 1 - p.loyaute };
  return Object.keys(traits).sort((x, y) => traits[y] - traits[x])[0];
}

// ---------- Artistes : entrer dans l’association ----------
export const ADHESION = {
  oui: ['« Où est-ce qu’on signe ? »', '« Bon. J’ai déjà dit oui à des choses plus bêtes. »', '« Une association pour faire rire. Ma famille va adorer ne pas comprendre. »', '« D’accord. Mais je ne fais pas le trésorier. »', '« J’en suis. J’avais mardi de libre, de toute façon. Tous les mardis. »'],
  hesite: ['« Je vais y réfléchir. » On dit ça pour ne pas dire non.', '« Hmm. Tu parles à quelqu’un, mais je ne crois pas que ce soit moi. »', '« C’est gentil. Repasse le mois prochain, avec un meilleur argument. »', '« Ça me parle à moitié. L’autre moitié a froid. »'],
  jamais: ['« Une association ? Non. Une scène, quand tu veux. Une réunion, jamais. »', '« Je monte sur scène pour éviter les réunions. Tu vois le problème. »'],
};

// ---------- Artistes : la conversation ordinaire ----------
// Chaque rayon dépend de l’état réel de l’artiste : on lit son moral dans ce qu’il dit.
export const CONVERSATION = {
  moralBas: ['« Je me demande si je ne vais pas arrêter. Je le dis comme ça. »', '« Hier, j’ai fait rire un répondeur. C’est mon meilleur public du mois. »', '« Tu crois que ça se voit, quand on n’y croit plus ? »', '« J’ai rangé mon carnet. Dans le tiroir du bas. »'],
  texteUse: ['« Je connais tellement mon texte qu’il commence à me couper la parole. »', '« Le public finit mes phrases. Il faut que j’écrive. »', '« Ma vanne d’ouverture a deux ans. Elle marche, elle parle, elle s’ennuie. »'],
  sansScene: ['« Ça fait longtemps que je n’ai pas joué. J’ai fait dix minutes à ma plante. »', '« On joue quand ? Je pose la question à tout le monde, même au facteur. »', '« Hier, j’ai parlé dans la louche. Il faut qu’on me trouve une scène. »'],
  complice: ['« Toi, tu as une idée. Tu fais ta tête d’idée. »', '« Tu te souviens de notre première ? Il pleuvait dans la salle. »', '« Je dis du bien de toi partout. Fais attention à toi. »', '« Je t’ai gardé la moitié d’un kougelhopf. Bon, un tiers. »'],
  connu: ['« À la boulangerie, on m’a demandé si j’étais moi. J’ai dit oui. J’ai eu un croissant. »', '« À Paris, ils disent “Mulhouse” comme on dit “tiens, un tiroir”. »', '« Mon agent m’appelle tous les jours. Je crois qu’il s’ennuie. »'],
  ordinaire: ['« Alors, on joue quand ? »', '« J’ai réécrit la fin. Trois fois. »', '« J’ai une nouvelle vanne. Elle est nulle. Je l’adore. »', '« Écoute celle-là. Non, attends. Non, elle n’est pas prête. »', '« J’ai testé un truc sur ma voisine. Elle a déménagé. »', '« J’ai éclaté de rire dans le tram, sans raison. Je note le sujet. »', '« Je cherche un mot plus drôle que “courgette”. Il n’y en a pas. »', '« J’ai noté une idée géniale cette nuit. C’est écrit : “beurre”. »', '« Mon texte fait sept minutes. Avec les silences, onze. Sans les rires, quatre. »', '« Un enfant m’a dit que je n’étais pas drôle. J’ai pris des notes. »'],
};

export const REPETITION = ['« On garde la fin. On jette tout le reste. »', '« Le silence avant la chute. C’était ça qui manquait. »', '« Moins de mots. Encore moins. Voilà. »', '« Je croyais que c’était une histoire de chien. C’est une histoire de père. »', '« On a coupé ma phrase préférée. Tu avais raison, je t’en veux. »', '« Une heure pour trouver un verbe. Mais quel verbe. »', '« Tu as ri au mauvais endroit. C’est là qu’était la vanne. »'];

// ---------- Artistes : accepter une date ----------
export const ACCORD = ['« Compte sur moi. »', '« J’y serai. En avance, et avec le trac. »', '« D’accord. Je préviens ma mère. Non, je ne la préviens pas. »', '« C’est noté. Au stylo. »', '« Oui. J’ai dit oui trop vite ? Oui. »', '« Je viens. Je mets la chemise qui porte chance. »'];
export const DEMANDES = {
  ambition: { texte: '« Je viens. Mais avant quatre mois, je veux passer en dernier, au moins une fois. La dernière place, c’est celle dont on se souvient. »', oui: 'Lui donner ta parole', non: '« L’ordre de passage, c’est moi. »' },
  trac: {
    texte: '« Et si personne ne rit ? Je dis quoi, moi, si personne ne rit ? »',
    bon: ['« Tu passeras entre deux valeurs sûres. Le silence n’aura pas le temps de s’installer. »', '« Cinq minutes, pas une de plus. Après, je te tends un verre. »'],
    faux: ['« Mais si, ils vont rire. Je te le garantis. »', '« Le public t’attend. J’ai dit à tout le monde que tu étais la meilleure surprise. »', '« Ne pense surtout pas au silence. »', '« Il y aura un journaliste, alors sois en forme. »'],
  },
  travail: { texte: '« Mon texte n’est pas prêt. Passe une heure dessus avec moi, et je viens. »', oui: 'Travailler maintenant', non: '« Viens comme ça, ce sera très bien. »' },
  bande: { texte: '« Il y aura du monde avec moi ? Je n’aime pas les affiches où l’on s’ennuie en coulisses. »', oui: 'Promettre au moins trois artistes', non: '« Je ne peux rien promettre. »' },
  mefiance: { texte: '« On m’a déjà promis des cachets. J’attends toujours celui de 2012. Tu paies quand ? »', oui: 'Verser une avance tout de suite', non: '« Après la soirée, comme tout le monde. »' },
  moral: { texte: '« Je pensais arrêter, en fait. Je ne sais pas si c’est une bonne idée que je vienne. »', oui: 'En parler en marchant', non: '« Allez, une dernière ! »' },
};
export const REFUS_DATE = ['« Alors ce sera sans moi, ce mois-ci. Sans rancune. »', '« Non. Mais j’ai failli dire oui, garde ça. »', '« Pas cette fois. Redemande-moi le mois prochain. »'];
export const ACCORD_FROID = ['« Bon. Je viens. Mais je le note. »', '« D’accord. Je m’attendais à un petit effort. »'];

// ---------- Passants ----------
export const AGE_PASSANT = ['la vingtaine', 'la trentaine', 'la cinquantaine', 'l’âge de la retraite'];
export const ENGAGE = ['Porte trois badges d’associations.', 'Vient de signer une pétition sans la lire.', 'A un sac plein de tracts pour la fête de quartier.'];
export const PRESSE = ['Regarde sa montre, puis la tienne.', 'A déjà un pied vers l’arrêt de tram.', 'Mange en marchant et marche en téléphonant.'];
export const RESERVE = ['Sourit, mais garde un mètre de distance.', 'Tient son sac à deux mains.', 'Dit « oui, oui » avant la fin de tes phrases.'];
export const SPECTATEUR = {
  bon: ['« J’étais à ta soirée ! J’ai ri tellement fort que ma voisine s’est excusée pour moi. »', '« Le mois dernier, chez toi, j’ai oublié de regarder l’heure. Ça ne m’arrive jamais. »', '« J’ai raconté ta soirée au bureau. Ils ont ri. Moins, mais ils ont ri. »'],
  moyen: ['« J’étais à ta soirée. C’était bien. Enfin, il y a eu un moment bien. »', '« J’y étais, le mois dernier. J’ai ri quatre fois, j’ai compté. »', '« Ta soirée ? Sympathique. C’est le mot que j’utilise aussi pour mon dentiste. »'],
  rien: ['« Rien. Ah si : un portemanteau. J’ai gardé mon manteau sur les genoux, on aurait dit un chat. »', '« Franchement ? Un deuxième rappel. »', '« Rien. J’ai cherché, pourtant. J’aime bien me plaindre. »', '« Des mouchoirs. On ne prévient pas les gens. »', '« Une rampe, pour redescendre après. »'],
  rate: ['« J’étais à ta soirée. Le bar est très bien. »', '« J’y étais. Je ne dirai rien, je suis de bonne humeur. »', '« Ta soirée m’a fait réfléchir. Ce n’était pas le but, si ? »'],
};
export const FONDATION = {
  oui: ['« Une association ? Je suis déjà dans quatre. Va pour cinq. »', '« Je peux apporter des chaises. J’ai beaucoup de chaises. »', '« Mettez mon nom. Je lirai après. »', '« Ça me changera du club de scrabble. L’ambiance y est devenue lourde. »', '« D’accord, mais je veux un titre. Secrétaire adjoint, c’est pris ? »'],
  non: ['« Ah non, moi, je ris, mais je ne signe pas. »', '« Les réunions, c’est comme les cousins : j’en ai déjà trop. »', '« Demandez-moi autre chose. Un rein, peut-être. »'],
};
export const INDIC = ['« Moi, je ne monterais jamais sur une scène. Mais je connais quelqu’un qui parle tout seul, et c’est drôle. »', '« Vous cherchez des comiques ? J’en connais un, un vrai. Il ne le sait pas encore. »', '« Il y a quelqu’un, dans le quartier, qui a fait pleurer de rire toute la file de la poste. »'];
export const COMMERCANT = ['« J’ai une vitrine et rien à mettre dedans depuis Pâques. Vous n’auriez pas une affiche ? »', '« Mon commerce est calme. Si vous faites venir du monde dans la rue, je vous aide. »', '« Donnez-moi une affiche, je la mets à côté de la caisse. Les gens lisent tout, quand ils attendent. »'];
export const DEFI = ['« Moi, rien ne me fait rire. J’ai vu trois clowns démissionner. Deux essais, pas un de plus. »', '« On me dit public difficile. C’est faux : je suis public impossible. Vous avez deux chances. »', '« J’ai gardé mon sérieux au mariage de mon ex. Allez-y. Deux vannes, je compte. »'];
export const DEFI_GAGNE = ['« … Pfff. Ha ! Non. Si. Bon. Vous avez gagné. »', 'Un coin de lèvre bouge. Puis l’autre. Puis toute la rue se retourne.', '« J’ai mal quelque part. C’est ça, rire ? »'];
export const DEFI_PERDU = ['Rien. Pas un cil. Même la fontaine a l’air gênée.', '« Voilà. Comme je disais. Bonne journée. »', '« J’ai senti quelque chose. Non, c’était le vent. »'];

// ---------- Patrons ----------
export const PATRONS = {
  bretzel: { nom: 'Marcel', vide: ['« Une soirée d’humour ? Ici, d’habitude, les gens rient de l’addition. La palette du fond est libre. »', '« La palette est toujours là. Elle a pris un peu d’assurance. »', '« Un vendredi calme, je vends douze bières. Fais-moi mentir. »'], pret: ['« Tout est prêt. J’ai redressé le bretzel. Il a repenché. »', '« J’ai sorti les tabourets de la cave. Ne demande pas ce qu’il y avait dessus. »'] },
  potiers: { nom: 'Solène', vide: ['« Quarante-cinq places, une scène en carrelage. Les gens de la Fonderie sont curieux, tu verras. »', '« Chez moi, on applaudit avec les mains pleines de terre. Ça fait un bruit de pluie. »', '« Reviens jouer. Mes tasses s’ennuient. »'], pret: ['« C’est prêt. J’ai mis les tasses fragiles à l’abri des grands gestes. »', '« Les affiches sont au-dessus du four. Elles sont un peu cuites, mais on lit. »'] },
  triangle: { nom: 'Ousmane', vide: ['« On fait du jazz le mardi. Le reste du temps, on attend une bonne idée. »', '« Soixante places. Il y a un poteau. On ne déplace pas le poteau. »', '« Le jazz, c’est bien. Mais personne n’a jamais renversé son verre de rire sur du jazz. »'], pret: ['« Tout est en place. J’ai mis un spot sur le poteau, au cas où. »', '« Le contrebassiste te prête son tabouret. C’est un geste énorme. »'] },
  hangar: { nom: 'Djamila', vide: ['« Avant, on imprimait du tissu, ici. Quatre-vingt-dix places, du béton et de l’écho. »', '« L’écho rend les vannes deux fois. Les mauvaises aussi. »', '« Il y a encore de l’encre garance au plafond. Ne porte pas de blanc. »'], pret: ['« C’est chauffé depuis ce matin. On sent presque la différence. »', '« Les bancs sont en place. J’ai fait le tour du béton, il tient. »'] },
  tisserands: { nom: 'M. Fuchs', vide: ['« Salle municipale. Deux soirs par mois au maximum, et on rend les clés avant minuit. La mairie fait des prix aux associations qu’elle apprécie. »', '« Il y a un règlement. Il y a aussi une copie du règlement. »', '« Le club de tarot a libéré la salle. Dans le calme. Je ne dirai rien de plus. »'], pret: ['« Cent quatre-vingts chaises alignées. Au cordeau. Ne laissez personne s’asseoir n’importe comment. »', '« Tout est prêt. J’ai compté les portemanteaux. Deux fois. »'] },
  theatre: { nom: 'Raymond', vide: ['« Huit cents places. Vous pouvez louer, hein. C’est l’argent qui décide. Mais huit cents, c’est grand quand c’est vide. »', '« J’ai vu des ténors pleurer ici. De trac, surtout. »', '« Le rideau pèse quatre cents kilos. Quand il tombe sur un silence, on l’entend. »'], pret: ['« Le rideau est graissé, le velours est brossé, et moi, je suis en cravate. À vous de jouer. »', '« Huit cents fauteuils vous regardent. Ne les regardez pas en même temps. »'] },
};
