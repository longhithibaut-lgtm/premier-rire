// Tous les réglages d’équilibrage du moteur. Rien d’autre ne doit contenir de « nombre magique » important.
export const VERSION = 4;

export const DEPART = { annee: 2015, mois: 8 }; // septembre 2015

export const AGES = ['15-24', '25-39', '40-59', '60+'];
export const REVENUS = ['modestes', 'moyens', 'aisés'];
export const STYLES = ['absurde', 'quotidien', 'local', 'noir'];
export const JOURS = ['mardi', 'jeudi', 'vendredi', 'samedi'];
export const FORMATS = ['plateau', 'ouverte'];

export const POPULATION = {
  habitants: 88000, // 15 ans et plus
  quartiers: {
    centre: { nom: 'Centre', part: 0.2, ages: [0.3, 0.34, 0.22, 0.14], revenus: [0.4, 0.42, 0.18], x: 0, z: 0 },
    fonderie: { nom: 'Fonderie', part: 0.14, ages: [0.28, 0.32, 0.24, 0.16], revenus: [0.5, 0.38, 0.12], x: 60, z: 70 },
    coteaux: { nom: 'Les Coteaux', part: 0.18, ages: [0.3, 0.27, 0.26, 0.17], revenus: [0.68, 0.28, 0.04], x: -150, z: 20 },
    dornach: { nom: 'Dornach', part: 0.17, ages: [0.22, 0.28, 0.3, 0.2], revenus: [0.35, 0.5, 0.15], x: -130, z: -90 },
    rebberg: { nom: 'Rebberg', part: 0.11, ages: [0.16, 0.2, 0.34, 0.3], revenus: [0.1, 0.4, 0.5], x: 20, z: 170 },
    bourtzwiller: { nom: 'Bourtzwiller', part: 0.2, ages: [0.26, 0.26, 0.28, 0.2], revenus: [0.6, 0.35, 0.05], x: 60, z: -170 },
  },
  connaissance: [0.42, 0.4, 0.26, 0.12], // part qui sait ce qu’est le stand-up, par âge
  interet: [0.16, 0.15, 0.09, 0.05], // part tentée d’y aller, par âge
  effetRevenuConnaissance: [0.85, 1, 1.12],
  sorties: [0.3, 0.27, 0.18, 0.12], // occasions mensuelles d’aller voir de l’humour
  sortiesPuissance: 0.65, sortiesEchelle: 0.45,
  budget: [14, 34, 75], // euros par sortie et par mois, selon le revenu
  budgetAge: [0.7, 1, 1.1, 0.85],
  gouts: { absurde: [0.35, 0.3, 0.2, 0.1], quotidien: [0.3, 0.35, 0.35, 0.25], local: [0.1, 0.15, 0.25, 0.45], noir: [0.25, 0.2, 0.2, 0.2] },
  largeurAge: [10, 15, 20, 24], // années passées dans chaque tranche
  cultureMax: 0.6, // connaissance × intérêt qui vaudrait 100 sur 100
  // Une ville où il se passe quelque chose garde ses jeunes ; une ville morte les perd.
  demographie: { inertie: 0.02, pivot: 24, pente: 0.004, min: -0.12, max: 0.25 },
};

export const MARCHE = {
  resterChezSoi: 2.7, // poids de l’option « ne pas sortir »
  constante: 0.05,
  poidsReputation: 0.9, poidsGout: 1.1, poidsNotoriete: 1.3, poidsFidelite: 1, poidsConfort: 0.7, poidsDistance: 0.42,
  // Le public s’éduque : plus il connaît le genre, plus il attend d’une affiche.
  poidsNiveau: 1 / 26, exigence: 40, exigenceCulture: 22,
  poidsFraicheur: 0.006, // une affiche aux textes usés attire moins
  reductionTram: 0.4,
  reportRefus: 0.5, // part des refusés qui poussent une autre porte
  rendementDates: 0.5, // doubler les dates ne double pas le public
  curieuxGratuit: 0.002, // une entrée libre attire des gens qui ne payeraient jamais
  jour: { mardi: [0.1, -0.15, -0.35, -0.1], jeudi: [0.25, 0.1, -0.1, 0], vendredi: [0.2, 0.3, 0.25, 0.05], samedi: [0.15, 0.35, 0.35, 0.1] },
  saturationVisites: 1.3, // une visite par intéressé et par mois épuise largement l’envie
  saturationOubli: 0.8, // part de la lassitude qui reste le mois suivant
  bruit: 0.12,
  evenement: 0.4, // un seul soir au Grand Théâtre ne vide pas le mois des autres
  saison: [0.95, 1, 1.03, 1, 0.98, 0.9, 0.7, 0.6, 1, 1.08, 1.08, 1.05],
};

// Le prix se compare au budget, et à ce que la soirée paraît valoir : nom à l’affiche, confort, réputation, habitudes de la ville.
export const PRIX = {
  juste: 6, // entrée ordinaire d’une soirée ordinaire dans un bar, en euros de 2015
  vedette: 1.05, confort: [0.72, 0.8], reputation: [0.8, 0.4],
  leger: 0.22, cher: 2.3, budget: 0.55, // hésitation sous le prix juste, puis refus au-delà
  habitude: { inertie: 0.03, min: 0.8, max: 1.15, reference: 7 },
  deception: 1.1, gratuit: 4, // satisfaction : ce qu’on pardonne à une entrée libre, ce qu’on reproche à une entrée chère
  max: 500,
};

// Une scène ouverte vit de ses amateurs. Au-delà, le public revoit toujours les mêmes.
export const OUVERTE = { passages: 6, datesParAmateur: 2, chapeau: 0.55, poids: -0.35, usure: 1.1, inertie: 0.25, seuil: 0.45, base: 34, satisfactionUsure: 7 };

export const DIFFUSION = {
  boucheAOreille: 3, // personnes à qui un spectateur content parle
  conversion: 0.6, institution: 0.3, // au Grand Théâtre, on vient voir une vedette, pas découvrir une scène
  // effet d’une bonne soirée sur l’intérêt
  deception: 0.8,
  bonusGratuit: 1.5,
  plafondBase: 0.17, plafondNational: 0.46, // même une ville passionnée reste reliée à l’époque
  attractionNationale: 0.010, // vitesse à laquelle la ville suit la France
  retardLocal: 0.3, // sans scène locale, la ville regarde le stand-up à la télévision
  interetNational: 0.6, scenePleine: 3500, inertieScene: 0.02, // spectateurs mensuels d’une ville qui a vraiment sa scène
  oubliConnaissance: 0.0015, erosionInteret: 0.015,
  fideliteGain: 0.5, fideliteOubli: 0.95,
};

export const NOTORIETE = { parRacine: 0.0011, retenue: 0.978, silence: 0.95, complet: 0.006 }; // celle des organisateurs

export const COMMUNICATION = {
  affiche: 0.055, afficheAilleurs: 0.011, coutAffiche: 8, rendement: 3, // au-delà, chaque affiche compte moins
  tract: 0.03, radio: 0.05, presse: 0.05, reseaux: 0.07,
  notoriete: 1.0, fidelite: 1.4, vedette: 1.1,
};

export const ARTISTES = {
  initiaux: 6,
  poids: { ecriture: 0.3, presence: 0.25, rythme: 0.2, impro: 0.1, regularite: 0.15 },
  qualite: { base: 13, niveau: 0.93, fraicheur: 0.12, moral: 12, salle: 13, gout: 22, final: 0.08, alea: 0.11 }, // un passage, de 4 à 99
  progression: 0.013, travail: 0.03, ageOr: [24, 52], chezSoi: 0.005,
  datesMax: { amateur: 4, semi: 7, pro: 12, star: 4 },
  usureTexte: 4, usurePuissance: 0.7, renouvellement: 11, renouvellementPro: 1.5, // fraîcheur du texte : la dixième date use moins que la première, et un pro écrit toute la semaine
  arrivee: { base: 0.05, culture: 1.0, sceneOuverte: 0.05, atelier: 0.3 },
  abandon: 0.05, revenuPro: 1100, coutVie: 1150,
  departParis: 0.03, retour: 0.02, exil: 12, repos: 18, // mois passés au moins ailleurs, puis ici, avant de rechanger de vie
  viral: 0.0026,
  placesParSoiree: 4, affiche: { base: 5, parDates: 4 }, // un club ouvert douze soirs a besoin d’une vraie troupe
  etoile: 62, chute: 40, // célébrité nationale à partir de laquelle on remplit les Zénith, ou plus
  tournee: { chance: 0.012, niveau: 56, gain: [6, 15], agent: 5, niveauAgent: 47 }, // un agent décroche des premières parties que l’on n’aurait jamais proposées
  // Ce que la France paye à un artiste connu : négligeable longtemps, puis vertigineux.
  revenusExterieurs: { seuil: 8, coef: 22, puissance: 3.35 },
  cachet: { seuil: 34, pente: 1.3, seuil2: 55, pente2: 2.4, local: 0.6, national: 2.2, puissance: 1.65, amateur: 0.6, lien: 0.25, contrat: 0.45 },
  archive: 24, // mois après lesquels la fiche d’un retraité est allégée
};

// Les trajectoires. Le joueur ne les voit pas : il les devine, ou il a la patience de les attendre.
export const TRAJECTOIRES = {
  poids: { regulier: 0.36, precoce: 0.12, tardif: 0.17, feu: 0.12, paliers: 0.13, trac: 0.1 },
  tardif: { talent: [72, 92], palier: 40, lenteur: 0.6, apparent: [44, 54], passages: [26, 60], mois: 24, chance: 0.035, lien: 0.05, travail: 0.03, repetition: 0.04, bond: [5, 10], elan: 3, dureeElan: 22 },
  precoce: { avance: 9, elan: 1.9, duree: 26, ensuite: 0.55 },
  feu: { avance: 13, duree: [10, 22], renouvellement: 0.4, chute: 12, sauvetage: 0.3, apparent: 14 },
  paliers: { hauteur: [6, 10], chance: 0.04, repetition: 0.08, entourage: 0.05 },
  trac: { depart: [0.55, 0.95], effet: 26, victoire: 0.045, defaite: 0.03, repetition: 0.06, gueri: 0.18, presence: 9 },
  signature: { qualite: 70, ecriture: 50, chance: 0.09, usure: 0.985, effet: 7, fin: 0.18, notoriete: 5 },
};

// Ce dont les artistes se souviennent. Poids sur leur attachement ; demi-vie en mois (les trahisons durent).
export const MEMOIRE = {
  poids: { 'promesse-tenue': 0.3, 'promesse-trahie': -0.5, cru: 0.35, decourage: -0.4, beni: 0.3, retenu: -0.08, lache: -0.2, soutenu: 0.2, camp: 0.18, contre: -0.3, annule: -0.08, rachat: -0.06, pardon: 0.3, adieu: 0.3, duo: 0.12, ecarte: -0.12, mentor: 0.1, spectacle: 0.35, solidaire: 0.2, exploite: -0.35, four: -0.12, revele: 0.3 },
  demiVie: 72, demiVieTrahison: 150, max: 24, inertieLien: 0.012,
  rancune: 10, delaiPromesse: 4, // mois
  geste: { lien: [-0.25, 0.15], moral: [-0.2, 0.2], parMois: 0.2 }, // ce qu’une conversation peut changer, et le total qu’un mois peut rapprocher
};
export const EVENEMENT = { chance: 0.42, partArtistes: 0.68, repos: 30, reposDilemme: 9 };

export const ECONOMIE = {
  inflation: 0.0016, // par mois
  assuranceSansAsso: 30, // par date
  fraisAsso: 20, sommeilAsso: 12, // une association qui ne joue plus ne coûte plus rien
  fraisDate: 16, // piles, affichettes, verres des artistes : aucune date n’est gratuite
  datesSoiMeme: 6, regie: 75, // au-delà, il faut payer quelqu’un pour tenir les autres soirs
  barParTete: 1, barClub: 3.2, chapeau: 2.4,
  coefJour: { mardi: 0.75, jeudi: 0.9, vendredi: 1.15, samedi: 1.3 },
  equipeBase: 90, equipeParPlace: 1.8, techniqueLocation: 1.5, // par place, dans une salle louée qui n’est pas un bar
  taxes: 0.1, // droits d’auteur et taxe sur les spectacles
  partArtistes: 0.4, partVedette: 0.38, // quand la salle marche, les artistes sont payés à la recette
  permanents: { des: 10, cout: 2500, base: 0.3, parPlaces: 120 }, // au-delà de dix dates par mois, il faut salarier
  effetOuverture: 0.15,
  salaireGerant: 350, salaireNotoriete: 2100, salairePlein: 12000, salaireMini: 0.3, datesMetier: 8, // dès qu’on tient un lieu ou deux soirs par semaine, on s’y consacre
  loyerCulture: 1, // le succès du quartier fait monter les loyers
  revision: { mois: 36, part: 0.12, max: 4 }, // tous les trois ans, le propriétaire regarde la file d’attente et revoit le loyer
  tensionCachets: 0.05, // chaque scène active renchérit les artistes
  cagnotteParSpectateur: 6, cagnottePart: 0.2,
  benevoles: 0.4, datesBenevoles: 8, // une association mobilise ses bénévoles, pas indéfiniment
  impot: { taux: 0.25, franchise: 6000 }, // une fois l’an, sur le bénéfice de l’année
  prime: { taux: 0.2, reserve: 20000 }, // l’équipe sait lire un compte en banque
  decouvert: 3000, moisDecouvert: 2,
  faillite: { reste: 300, dette: 0.6, saisie: 0.25, interdit: 30, reputation: 0.85, notoriete: 0.7 },
  pret: { duree: 72, taux: 0.12, apportMin: 0.25, prudence: 0.8, projetMax: 0.78 },
  // Un lieu s’use avec le public. Sans travaux, il perd son confort, puis la commission de sécurité passe.
  usure: { fixe: 0.0025, parDate: 0.0006, effetConfort: 0.5, entretien: 0.0035, renovation: 0.5, coupDePeinture: 0.3, fermeture: 0.18, alerte: 0.55 },
  fermeture: { equipe: 250, aide: 0.75 }, // quand l’État ferme les salles
  voisins: 60, // ce que valent, chaque mois, douze fauteuils que l’on ne vendra plus
  comptes: 36, historique: 24, historiqueMax: 90, // mois gardés
};

export const RECONDUCTION = { remplissage: 0.22, patience: 2, municipale: 0.4 }; // un patron de bar accepte deux mauvais mois de suite, pas trois

export const CONTRATS = {
  base: 45, niveau: 5, seuil: 35, lien: 0.4, garantie: 0.85, // ce qu’un artiste espère par mois ; déjà connu, il veut presque toute ta future commission d’avance
  suivis: 5, // un agent seul ne défend pas dix carrières
  partMin: 0.05, partMax: 0.3, moisMin: 6, moisMax: 48, lienMin: 0.12,
  travailAgent: 0.5, viralAgent: 1.7, // un agent trouve des dates ailleurs et sait quoi publier : la notoriété monte plus vite
  rachat: { notoriete: 26, mois: [9, 16] }, // une grosse agence paye quelques mois de ta future commission
};

// datesMax : ce qu’un même organisateur peut obtenir (4 par défaut). Une salle louée a quatre fois chaque soir dans le mois.
export const SOIRS_PAR_JOUR = 4;
export const LIEUX = {
  bretzel: { nom: 'Le Bretzel penché', type: 'bar', patron: 'Marcel', places: 35, cout: 0, quartier: 'centre', confort: 0.35, tram: 0.5 },
  potiers: { nom: 'Café des Potiers', type: 'bar', patron: 'Solène', places: 45, cout: 25, quartier: 'fonderie', confort: 0.4, tram: 0.7 },
  triangle: { nom: 'Le Triangle', type: 'bar', patron: 'Ousmane', places: 60, cout: 60, quartier: 'centre', confort: 0.45, tram: 0.6 },
  hangar: { nom: 'Le Hangar 1746', type: 'salle', patron: 'Djamila', places: 90, cout: 120, quartier: 'fonderie', confort: 0.5, tram: 0.5 },
  tisserands: { nom: 'La salle des Tisserands', type: 'municipale', patron: 'M. Fuchs', places: 180, datesMax: 2, cout: 460, quartier: 'centre', confort: 0.6, tram: 0.6 },
  theatre: { nom: 'Le Grand Théâtre', type: 'theatre', patron: 'Raymond', places: 800, datesMax: 1, cout: 2800, quartier: 'centre', confort: 0.95, tram: 0.7 },
  mercerie: { nom: 'L’ancienne mercerie', type: 'local', places: 60, travaux: 18000, loyer: 720, charges: 340, quartier: 'centre', confort: 0.62, tram: 0.9 },
  atelier: { nom: 'L’ancien atelier textile', type: 'local', places: 120, travaux: 42000, loyer: 1450, charges: 700, quartier: 'fonderie', confort: 0.7, tram: 0.8 },
  cinema: { nom: 'L’ancien cinéma', type: 'local', places: 250, travaux: 95000, loyer: 3200, charges: 1500, quartier: 'centre', confort: 0.8, tram: 0.9 },
};
// Là où se tient un festival. Personne n’y joue le reste de l’année. air : à quel point on est dehors.
export const SCENES_FESTIVAL = {
  square: { nom: 'Le square du Bollwerk', ou: 'au square', type: 'festival', places: 260, quartier: 'centre', confort: 0.4, tram: 0.6 }, rues: { nom: 'Les bars et les rues du centre', ou: 'dans les bars et les rues du centre', type: 'festival', places: 480, quartier: 'centre', confort: 0.45, tram: 0.7 },
  place: { nom: 'La grande place', ou: 'sur la grande place', type: 'festival', places: 1300, quartier: 'centre', confort: 0.5, tram: 0.8 }, parvis: { nom: 'Le Grand Théâtre et son parvis', ou: 'au Grand Théâtre et sur son parvis', type: 'festival', places: 2600, quartier: 'centre', confort: 0.7, tram: 0.9 },
};
Object.assign(LIEUX, SCENES_FESTIVAL);
export const DATES_CLUB = 26;

export const CONCURRENCE = {
  entree: 0.05, entreeClub: 0.07, // probabilités mensuelles de base, multipliées par l’attrait du marché
  capital: { bar: [1500, 5000], asso: [600, 2500], club: [30000, 100000] },
  // La vie s’en mêle : un gérant déménage, une bénévole a des jumeaux. Chance mensuelle d’arrêter sans raison d’argent.
  fatigue: { bar: 0.016, asso: 0.014, club: 0.003 }, tempsPatron: 45, // ce que vaut sa soirée, pour un patron de bar
  salairePatron: 1000, salaireReduit: 0.35, debauchage: 0.05, max: 7, encombrement: 0.09,
  partCachets: [0.32, 0.18], cachetMini: 60, // part de la recette attendue qu’un gérant accepte de mettre sur l’affiche
  affiches: [2, 9], reserveMois: 5, // mois de déficit d’avance en dessous desquels on réduit la voilure
  espoir: { notoriete: 0.4, reputation: 56 }, notorieteClub: 0.34, // on ouvre avec une campagne de lancement
  // ce qu’un plan d’affaires suppose de soi-même
  associe: { remplissage: 0.45, part: 0.5 }, // un associé remet au pot, une fois, si la salle commence à se remplir
  patience: { bar: 9, asso: 12, club: 16 }, aideMairie: 1300,
  // Des caractères : prudence, exigence artistique, agressivité ; aveuglement = erreur sur ses propres prévisions.
  profils: {
    comptable: { poids: 1.2, prudence: [0.7, 1], exigence: [0.2, 0.5], agressivite: [0.1, 0.4], aveuglement: 1 },
    puriste: { poids: 1, prudence: [0.3, 0.6], exigence: [0.75, 1], agressivite: [0, 0.2], aveuglement: 1.15 },
    requin: { poids: 0.8, prudence: [0.35, 0.65], exigence: [0.4, 0.7], agressivite: [0.75, 1], aveuglement: 1.1 },
    reveur: { poids: 1, prudence: [0, 0.25], exigence: [0.3, 0.8], agressivite: [0.1, 0.5], aveuglement: 1.55 },
  },
};

export const MAIRIE = {
  mandat: 72, premiereElection: 54, // mars 2020
  priorites: ['culture', 'finances', 'sport', 'proximité'],
  generosite: { culture: 1.4, finances: 0.55, sport: 0.8, 'proximité': 1.1 },
  subventionBase: 700, subventionParSpectateur: 0.7, subventionGratuit: 1.1, subventionPopulaire: 0.6, subventionAtelier: 110, subventionMax: 6000, delai: 12,
  bilan: 12, moisActifs: 6, recence: 4, // la mairie regarde douze mois, dont une activité récente
  reserve: 14000, reserveMin: 0.05, // elle n’aide pas une caisse pleine
};

export const NATIONAL = {
  popularite: 0.24, plafond: 0.78, croissance: 0.011, cycle: 0.022,
  numerique: 0.2, croissanceNumerique: 0.0065,
  conjoncture: { inertie: 0.94, choc: 0.022 },
  crise: 0.0014, fermeture: [2, 5],
};

export const VILLES = { Paris: 62, Lyon: 30, Marseille: 27, Toulouse: 27, Nantes: 26, Bordeaux: 25, Lille: 25, Strasbourg: 21, Montpellier: 20, Rennes: 19, Nancy: 11, Metz: 9, Dijon: 9, Besançon: 8, Colmar: 5 };
// Une réputation de ville se construit en années : ce qu’on y voit, qui y joue, qui en sort.
export const CLASSEMENT = { inertie: 0.018, culture: 0.4, public: 24, publicPlein: 4500, artistes: 12, artistesPlein: 50, parEtoile: 4, etoilesMax: 12, rayonnement: 0.35, rayonnementMax: 8 };

export const CHRONIQUE = { max: 900, anecdotes: 36, nouvelles: 180, carriereMax: 60, faitsParAn: 6 };

// ---------- Les métiers ----------
// PRODUCTEUR. Une heure à soi : écrite, rodée devant de vrais gens, puis jouée de ville en ville.
export const SPECTACLE = {
  ecriture: [1, 6], parts: [0.25, 0.7], // mois d’écriture ; part de la recette nette laissée à l’artiste
  avance: { base: 180, niveau: 7, seuil: 35 }, // ce que l’artiste touche par mois pour écrire au lieu de faire autre chose
  creation: { // décor, lumière, musique, photos : payés quand l’écriture se termine
    modeste: { nom: 'Un tabouret et une lampe', cout: 500, plafond: 0, renom: 0 },
    soigne: { nom: 'Une vraie lumière, une vraie affiche', cout: 1900, plafond: 2, renom: 0.05 },
    ambitieux: { nom: 'Décor, musique originale, film', cout: 6500, plafond: 4, renom: 0.12 },
  },
  // Ce que vaudra le spectacle une fois mûr, sur la même échelle que le niveau d’un artiste.
  plafond: { ecriture: 0.14, signature: 6, textes: 1.5, matiere: 45, vert: 13, talent: 0.16, mois: [-9, -3.5, 0, 1.5, 2.5, 3], alea: 4, marge: [2, 130] }, // plus on est déjà bon, moins une heure peut surprendre
  brut: 0.72, // le premier soir, on n’entend que les trois quarts de ce qu’il deviendra
  rodage: { gain: 0.082, public: 28, seul: 0.35, lasse: 0.03 }, // une salle vide n’apprend presque rien ; local : le public finit par l’avoir vu
  vuIci: 1300,
  metteurs: { // apport : points de qualité si l’entente est bonne. rode : vitesse du rodage.
    horloger: { cout: 1300, apport: 5, rode: 1.35, risque: 0.15 }, accoucheur: { cout: 1800, apport: 7, rode: 1, risque: 0.2 },
    bulldozer: { cout: 2300, apport: 11, rode: 1.1, risque: 0.55 }, copain: { cout: 450, apport: 2, rode: 1, risque: 0 },
  },
  // jauge : places. garde : part de la recette que la salle conserve. frais : route, hôtel, régie, affiches, par date.
  jauges: {
    cafe: { nom: 'Cafés-théâtres', places: 60, prix: 12, garde: 0.38, frais: 95 }, salle: { nom: 'Salles de 250 places', places: 250, prix: 18, garde: 0.3, frais: 820 },
    theatre: { nom: 'Théâtres de 700 places', places: 700, prix: 26, garde: 0.18, frais: 5600 },
    // Un Zénith ne se remplit pas depuis Mulhouse : un producteur national avance les frais et garde l’essentiel, gains et pertes.
    zenith: { nom: 'Zénith, en coproduction', places: 2500, prix: 34, garde: 0.1, frais: 38000, tienne: 0.22 },
  },
  rythmes: [4, 7, 10, 14], delai: 2, // les salles se réservent deux mois à l’avance
  demande: { base: 15, echelle: 14.5, popularite: 0.45, puissanceMode: 0.7, ville: 22, puissanceVille: 0.55, revisite: 0.6, oubli: 18, prix: 1.5, concurrence: 0.05, capte: 0.5, bourgades: [7, 12] },
  prixJuste: { base: 9, notoriete: 0.34, places: 0.004 },
  garantie: { base: 48, niveau: 1.4, notoriete: 3.4, lien: 0.2 }, // cachet minimum par date : en tournée, on vit surtout de sa part
  renommee: { depart: 0.42, critique: 0.75, inertie: 0.13, seuil: 38, pente: 50, vieillit: 10, usure: 0.045 },
  notoriete: { gain: 0.3, puissance: 0.27, plafond: 88 }, avenant: 6, // tous les six mois, l’artiste regarde ce qu’il vaut maintenant
  revelation: { note: 4, sous: 32, gain: [5, 14] },
  fatigue: { confort: 5, travail: 5, monte: 0.035, repos: 0.07, alerte: 0.55, rupture: 0.95 },
  envie: [20, 16], // au bout de deux ou trois ans, l’artiste a autre chose à dire : on ne rejoue pas la même heure toute sa vie
  arret: 0.55, // part des frais dus pour les dates déjà signées quand on arrête une tournée
  bureau: 950, // au-delà d’un spectacle à la fois, il faut quelqu’un pour tenir les plannings
  captation: { cout: 1900, base: 260, puissance: 1.5, notoriete: [2, 7] },
  exigence: { part: 0.28, vedette: 0.46, lien: 0.08, envie: 0.47 },
  rival: { chance: 0.022, caisse: 11000, niveau: 50, rythme: 6 },
  comptes: 40, archives: 36,
};

// FESTIVAL. Un rendez-vous par an, préparé des mois à l’avance, joué en quelques jours, avec le ciel qu’il fera.
export const FESTIVAL = {
  // fixe et jour : scène, son, sécurité. delai : mois de préparation au minimum. renom : jusqu’où ce format peut faire connaître un festival.
  scenes: {
    square: { titre: 'Une scène au square', fixe: 480, jour: 260, delai: 2, air: 1, renom: 26, effort: 0.16, tetes: 1 }, rues: { titre: 'Les bars et les rues du centre', fixe: 1900, jour: 900, delai: 3, air: 0.35, renom: 50, effort: 0.22, tetes: 2 },
    place: { titre: 'La grande place', fixe: 11000, jour: 4800, delai: 5, air: 1, renom: 78, effort: 0.3, tetes: 3 }, parvis: { titre: 'Le Grand Théâtre et son parvis', fixe: 29000, jour: 11500, delai: 7, air: 0.6, renom: 100, effort: 0.36, tetes: 4 },
  },
  jours: [1, 2, 3, 4], prix: [0, 5, 10, 15, 25, 35], jeunes: [0, 4, 8, 12], avenir: 16, // mois à l’avance, au plus
  passages: 6, defraiement: 45, acompte: 0.3, parTete: 4.6, buvette: 2.4, chapeau: 0.5, // coûts et recettes par spectateur
  abri: 3.4, com: { discret: { nom: 'Des affichettes', cout: 90, portee: 0.1 }, normal: { nom: 'Affiches et presse locale', cout: 380, portee: 0.28 }, large: { nom: 'Tout le Grand Est', cout: 1300, portee: 0.5 } }, puissanceCom: 0.75,
  elan: { base: 2.2, renommee: 3.4 }, curieux: 14, // on y passe par hasard, une glace à la main
  saison: [0.35, 0.4, 0.55, 0.75, 0.95, 1.1, 1.05, 0.95, 1.05, 0.8, 0.5, 0.45], froid: [0.75, 0.7, 0.45, 0.25, 0.08, 0, 0, 0, 0.05, 0.25, 0.55, 0.7], pluie: [0.5, 0.45, 0.42, 0.4, 0.38, 0.36, 0.28, 0.3, 0.32, 0.4, 0.48, 0.52], degat: 0.62, protege: 0.25,
  visiteurs: { base: 3900, puissance: 1.5, vedette: 1, concurrence: 0.6, prix: 1.9, juste: [4, 10, 6], humeur: 0.28 }, // juste : ce que l’on trouve normal de payer par jour, plus la renommée, plus l’affiche
  tetes: { base: 1500, puissance: 2.1, coef: 17000, tot: 0.85, tard: 1.3, affluence: 0.007, pays: 7, attache: 0.45 },
  partenaires: { commercants: { nom: 'Les commerçants du centre', base: 160, renommee: 9, public: 0.35, chance: 0.92 }, brasserie: { nom: 'Une brasserie, avec son logo partout', base: 500, renommee: 34, public: 1.1, chance: 0.7, reputation: -2.5 }, banque: { nom: 'Le Crédit rhénan', base: 400, renommee: 130, public: 1.6, chance: 0.75, seuil: 30 } },
  mairie: { part: 0.3, max: 26000, chance: 0.3, gratuit: 1.35 },
  renommee: { depart: 4, inertie: 0.21, chute: 0.4, absence: 0.72, note: [36, 40] }, usure: { formule: 0.05, affiche: 0.09, neuf: 0.22, effet: 0.45 },
  note: { base: 44, moyenne: 0.72, affiche: 0.85, monde: 17, attente: 0.17 }, // plus un festival est connu, plus on lui en demande
  equipe: { repos: 0.032, seuil: 0.45, malus: 22, asso: 0.8 }, laureat: { base: 4, renommee: 0.13, local: 12 }, installe: 0.12,
  rayonnement: 0.42, institution: { editions: 10, renommee: 45 }, annonce: 0.17, rival: { chance: 0.013, caisse: 3200, max: 2, age: 34 }, archives: 40,
};
