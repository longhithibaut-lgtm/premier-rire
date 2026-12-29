// Matière première de la génération procédurale.
export const F = ['Inès', 'Fatou', 'Marguerite', 'Samira', 'Agathe', 'Clara', 'Lina', 'Chloé', 'Nadia', 'Élodie', 'Zoé', 'Leïla', 'Anaïs', 'Jade', 'Camille', 'Louise', 'Yasmine', 'Pauline', 'Aminata', 'Manon', 'Sophie', 'Lucie', 'Ève', 'Rosalie', 'Assia', 'Mathilde', 'Noémie', 'Sarah', 'Hélène', 'Mina'];
export const H = ['Théo', 'Jean-Luc', 'Kévin', 'Noé', 'Lucas', 'Malik', 'Hugo', 'Yanis', 'Karim', 'Tom', 'Moussa', 'Enzo', 'Selim', 'Bastien', 'Mathis', 'Rayan', 'Paul', 'Simon', 'Idriss', 'Antoine', 'Gaspard', 'Nassim', 'Félix', 'Marius', 'Adrien', 'Ibrahim', 'Rémi', 'Victor', 'Sofiane', 'Léon'];
export const NOMS = ['Haddad', 'Muller', 'Klein', 'Diarra', 'Schmitt', 'Weiss', 'Baumann', 'Belkacem', 'Oberlin', 'Roth', 'Traoré', 'Zimmer', 'Meyer', 'Kessler', 'Benali', 'Wagner', 'Hoffmann', 'Sow', 'Keller', 'Fischer', 'Ziegler', 'Cissé', 'Martin', 'Lambert', 'Yilmaz', 'Demir', 'Ferreira', 'Rossi', 'Nguyen', 'Heitz', 'Sutter', 'Ott', 'Kaya', 'Amrani', 'Brun', 'Lopez', 'Wurtz', 'Schaeffer', 'Da Silva', 'Camara', 'Burger', 'Riss', 'Gall', 'Moreau', 'Stoll'];
export const METIERS = {
  jeune: [['étudiante en chimie', 'étudiant en chimie'], ['livreuse à vélo', 'livreur à vélo'], ['serveuse', 'serveur'], ['étudiante en droit', 'étudiant en droit'], ['animatrice de centre aéré', 'animateur de centre aéré'], ['apprentie pâtissière', 'apprenti pâtissier'], ['caissière', 'caissier'], ['pionne au lycée', 'pion au lycée']],
  adulte: [['infirmière de nuit', 'infirmier de nuit'], ['vendeuse de cuisines', 'vendeur de cuisines'], ['prof de SVT', 'prof de SVT'], ['avocate commise d’office', 'avocat commis d’office'], ['boulangère', 'boulanger'], ['magicienne repentie', 'magicien repenti'], ['conductrice de tram', 'conducteur de tram'], ['comptable', 'comptable'], ['contrôleuse des impôts', 'contrôleur des impôts'], ['agente immobilière', 'agent immobilier'], ['ouvrière chez l’équipementier', 'ouvrier chez l’équipementier'], ['frontalière à Bâle', 'frontalier à Bâle']],
  ancien: [['retraitée du textile', 'retraité du textile'], ['ancienne institutrice', 'ancien instituteur'], ['ancienne guichetière', 'ancien guichetier'], ['veuve joyeuse', 'veuf joyeux']],
};
// Phrases de présentation : style, puis génération. Un couple [elle, lui] s’accorde ; un texte seul vaut pour tous.
export const BIOS = {
  absurde: {
    jeune: ['Je fais des sketches sur la chimie. Pour l’instant, aucune réaction.', 'Je parle aux objets. Le micro, lui, me répond.', 'Mon premier public, c’était un aquarium. Salle comble.', ['Je suis convaincue d’avoir été un tabouret dans une autre vie.', 'Je suis convaincu d’avoir été un tabouret dans une autre vie.']],
    adulte: ['J’ai arrêté la magie quand mon lapin a démissionné.', 'Je parle aux objets. Le micro, lui, me répond.', 'J’ai une théorie sur les escaliers. Elle descend très bien.', 'Mon voisin est un pigeon. On s’évite dans l’escalier.'],
    ancien: ['À mon âge, je peux dire n’importe quoi. Alors j’en profite, à voix haute.', 'J’ai passé trente ans à avoir l’air sérieux. Regardez où ça mène : ici.', 'Mon dentier est meilleur public que mes petits-enfants.'],
  },
  quotidien: {
    jeune: ['Je vends du rêve à des gens qui vivent dans 20 m². J’ai de la matière.', 'J’ai pas de texte, j’ai de l’énergie. Et une facture de gaz.', 'Ma mère m’appelle tous les jours. C’est ma meilleure autrice.', 'Mon frigo contient une moutarde et un projet de vie.'],
    adulte: ['Je parle déjà une heure par jour à des gens qui veulent partir.', 'Tout ce qui m’énerve finit dans mon carnet. J’en suis au quatrième.', 'J’ai un crédit, un dos et une opinion. Le stand-up, c’est l’opinion.', ['Je suis la seule de ma famille à trouver ça drôle. Je m’accroche.', 'Je suis le seul de ma famille à trouver ça drôle. Je m’accroche.']],
    ancien: ['Trente ans que je me plains gratuitement. Il était temps d’avoir un micro.', 'J’ai gardé tous mes tickets de caisse. C’est mon journal intime.', 'La retraite, c’est six samedis et un dimanche. Il faut bien meubler.'],
  },
  local: {
    jeune: ['J’imite tous les accents, de Thann à Altkirch. Trente kilomètres, mais quel travail.', 'Ma grand-mère parle alsacien quand elle m’insulte. J’ai donc un très bon niveau.', 'J’ai grandi entre un canal et une usine fermée. On s’amusait beaucoup, surtout avec le canal.'],
    adulte: ['J’imite tous les accents, de Thann à Altkirch. Trente kilomètres, mais quel travail.', 'J’ai juré dix fois de quitter l’Alsace. Je suis toujours là. Tout mon texte tient là-dedans.', 'Chez nous, on dit « c’est pas mauvais ». C’est le plus beau compliment de ma vie.'],
    ancien: [['J’ai enterré deux maris et trois usines. Si ça, c’est pas du stand-up…', 'J’ai enterré deux patrons et trois usines. Si ça, c’est pas du stand-up…'], 'Quarante ans que je parle à l’usine. Personne n’a jamais applaudi, à cause du bruit.', 'J’ai connu la ville avec des cheminées. Moi aussi, je fumais.'],
  },
  noir: {
    jeune: ['Ma famille ne sait pas que je fais ça. Elle est dans tous mes textes.', 'Ma génération arrive après la fête. Autant commencer par le rappel.', 'J’ai commencé à un enterrement. On m’a rappelé pour le suivant.'],
    adulte: ['Au travail, on rit de choses qu’on ne peut pas raconter. Justement, je veux les raconter.', 'Ma famille ne sait pas que je fais ça. Elle est dans tous mes textes.', 'J’ai commencé à un enterrement. On m’a rappelé pour le suivant.', 'Mon divorce m’a coûté une maison et rapporté vingt minutes.'],
    ancien: ['Mon médecin me donne six mois pour trouver une fin à mon texte.', 'J’ai déjà choisi la musique de mon enterrement. Il me manque la première partie.', 'À mon âge, quand le public se lève, je vérifie que c’est pour applaudir.'],
  },
};
// Certains métiers fournissent leur propre matière. Clé : le nom masculin du métier.
export const BIOS_METIERS = {
  boulanger: 'Debout à 3 h du matin. La scène à 20 h, pour moi, c’est du somnambulisme.',
  'infirmier de nuit': 'La nuit, à l’hôpital, il se passe des choses très drôles. Surtout quand elles sont finies.',
  'avocat commis d’office': 'Si le public décroche, au moins ici, personne ne va en prison.',
  'magicien repenti': 'J’ai arrêté la magie quand mon lapin a démissionné.',
  'conducteur de tram': 'Trois cents personnes par jour derrière moi, et pas un rire. Je veux les voir de face.',
  'contrôleur des impôts': 'Moi, quand j’entre dans une pièce, plus personne ne rit. J’aimerais essayer l’inverse.',
  'agent immobilier': 'Je vends du rêve à des gens qui vivent dans 20 m². J’ai de la matière.',
  'pion au lycée': 'Je surveille la permanence. C’est le public le plus dur de France.',
  'livreur à vélo': 'Je monte quatre étages pour deux euros. Alors monter sur scène, tu penses.',
};
// Titres des textes signature, ceux que le public réclame : un sujet et ce qui lui arrive. Deux artistes n’ont jamais le même.
export const TEXTES = {
  absurde: [['Le grille-pain', 'Mon ombre', 'Le pigeon du bureau', 'Le poisson rouge', 'Un tabouret', 'L’escargot', 'Le GPS', 'La chaussette gauche', 'Le lampadaire', 'La plante verte', 'Un parapluie', 'Le radiateur'], ['demande un RTT', 'est en thérapie', 'fait appel', 'porte un badge', 'cherche un associé', 'a démissionné', 'veut négocier', 'n’est pas d’accord', 'passe le permis', 'rend ses clés']],
  quotidien: [['Ma mère', 'Le voisin', 'Mon banquier', 'Le livreur', 'Ma chef', 'Le dentiste', 'La maîtresse', 'Mon coloc', 'Le contrôleur', 'Ma belle-sœur'], ['laisse un vocal', 'et la poubelle jaune', 'en réunion', 'au drive', 'monte un meuble', 'répond à tous', 'dans la salle d’attente', 'fait un régime', 'a un avis', 'arrive en avance']],
  local: [['Le notaire de Thann', 'Mon oncle de Bâle', 'La cigogne', 'Le tram jaune', 'Mamie', 'Un Strasbourgeois', 'La fanfare d’Altkirch', 'La tarte flambée', 'Le voisin de Dornach', 'La choucroute'], ['à l’apéro', 'a encore la clé', 'cherche une place', 'parle alsacien', 'fait le pont', 'à 17 h 45', 'au marché de Noël', 'reprend du dessert', 'refuse le GPS', 'compte les amis']],
  noir: [['Tonton René', 'Le notaire', 'Ma psy', 'Le croque-mort', 'Mon testament', 'L’urne', 'Le médecin', 'La veuve', 'Le faire-part', 'Mon ex'], ['part aux Maldives', 'demande un avis', 'n’a pas souffert', 'veut une réduction', 'ne rappelle pas', 'a gardé le ticket', 'fait une surprise', 'au pot de départ', 'sourit enfin', 'tient dans une boîte']],
};
// Ce que les autres gérants répètent à qui veut l’entendre.
export const DEVISES = {
  comptable: 'Un rire, c’est onze euros quarante, charges comprises.', puriste: 'Je préfère vingt personnes qui écoutent à cent qui commandent.',
  requin: 'Il y a de la place pour tout le monde. Surtout pour moi.', reveur: 'On remplira. Je le sens.',
};
export const CLUBS = ['Le Fou du Roy', 'La Chute', 'Le Rire Jaune', 'Chez Personne', 'Le Deuxième Degré', 'La Pierre des Bavards', 'Le Bide', 'Punchline', 'Le Rappel', 'La Dernière Vanne', 'Le Sérieux', 'Côté Cour des Miracles', 'L’Entracte', 'La Planche', 'Le Zygomatique', 'Le Strapontin', 'La Bonne Poire', 'Le Quart d’Heure', 'Le Porte-Voix', 'La Mauvaise Foi', 'Le Contre-Pied', 'La Petite Phrase', 'Le Tabouret', 'Rire et Châtiment', 'La Salle d’Attente'];
export const ASSOS = ['Les Mauvaises Langues', 'Rire aux Coteaux', 'Tribune Libre', 'Les Lundis du Rire', 'La Ligue d’Impro du Haut-Rhin', 'Micro Ouvert 68', 'Les Sept Fondateurs', 'Le Rire en Commun', 'Les Bavards de Dornach', 'Zygomatiques sans Frontières'];
export const TETES = ['Bruno Castellan', 'Mona Delorme', 'Yacine Ferrat', 'Judith Marchal', 'Les Frères Pignon', 'Oscar Lenoir', 'Salomé Vidal', 'Driss Kaplan', 'Fanny Morel', 'Gaëtan Roy'];

// ---------- Les métiers ----------
// Titres de spectacles d’une heure. Ils valent pour tout le monde : aucun accord à faire.
export const TITRES = ['Rien de grave', 'À qui le dites-vous', 'C’est pas mauvais', 'Merci d’être assis', 'Sans les mains', 'Une heure, montre en main', 'Mon meilleur profil', 'Pas devant ma mère', 'Tout va bien se passer', 'Je disais donc', 'Demain, j’arrête', 'Sous réserve', 'Bref, j’y vais', 'Ceci n’est pas une excuse', 'Pardon, c’est à moi ?', 'La version longue', 'Le petit bruit au fond', 'Avant travaux', 'J’ai appelé, vous dormiez', 'Ne le répétez pas', 'Suite et fin', 'Les gens devant', 'On en était où ?', 'Garder la monnaie', 'Dernier rappel avant la suite', 'Je vous écris du parking'];
export const METTEURS = {
  horloger: { devise: 'Règle les silences au métronome.', convient: 'Il faut aimer recommencer.' }, accoucheur: { devise: 'Fait parler les gens de leur père. Toujours de leur père.', convient: 'Il faut avoir envie de se confier.' },
  bulldozer: { devise: 'Coupe tout, puis regarde ce qui saigne encore.', convient: 'Magnifique ou catastrophique. Un ego fragile n’y survit pas.' }, copain: { devise: 'Rit à tout. C’est très agréable.', convient: 'Ne fera de mal à personne, spectacle compris.' },
};
// Villes de passage, entre deux grandes dates.
export const BOURGADES = ['Belfort', 'Épinal', 'Vesoul', 'Montbéliard', 'Lons-le-Saunier', 'Chaumont', 'Auxerre', 'Nevers', 'Moulins', 'Guéret', 'Limoges', 'Aurillac', 'Rodez', 'Cahors', 'Vierzon', 'Quimper'];
// Critiques : cinq médias inventés, avec leurs goûts. penche : l’humour qu’ils préfèrent. dur : leur sévérité.
export const CRITIQUES = [
  { media: 'La Gazette des coulisses', penche: 'noir', dur: 4 }, { media: 'Radio Sillon', penche: 'quotidien', dur: -2 }, { media: 'L’Écho du strapontin', penche: 'absurde', dur: 2 }, { media: 'Télé-Canapé', penche: 'quotidien', dur: -4 }, { media: 'Le Cahier du mardi', penche: 'absurde', dur: 6 },
];
export const AVIS = {
  1: ['Une heure. On a vérifié deux fois.', 'Le vestiaire était très bien.', 'On rit en sortant, de soulagement.', 'Le spectacle aurait besoin d’un spectacle.'],
  2: ['Vingt bonnes minutes, malheureusement réparties sur une heure.', 'On devine l’intention. On la devine longtemps.', 'Sympathique, comme une réunion qui finit à l’heure.'],
  3: ['On passe un bon moment, et on s’en souvient jusqu’au parking.', 'Inégal, mais l’inégal est du bon côté.', 'Il manque un quart d’heure de travail et tout y est.'],
  4: ['On rit, puis on se tait, puis on rit de s’être tu.', 'Un ton, un vrai. Cela ne s’apprend pas, cela se rode.', 'On y retourne avec quelqu’un, pour voir sa tête.'],
  5: ['Mon voisin pleurait de rire. Je ne connaissais pas mon voisin. Nous nous écrivons.', 'Dans dix ans, on mentira en disant qu’on y était.', 'Le rappel a duré plus longtemps que certains spectacles entiers.'],
};

export const FESTIVALS = ['Les Éclats du Bollwerk', 'Ça Rit de Mulhouse', 'Les Rires de Mai', 'Hopla', 'La Grande Tirade', 'Les Indiennes du Rire', 'Bretzel d’Or', 'La Semaine Pas Sérieuse', 'Trois Rois et un Micro', 'Les Zygos du Canal'];
export const VOISINS = [['Lyon', 'Les Gones Rigolent'], ['Nancy', 'Place aux Drôles'], ['Dijon', 'Moutarde Forte'], ['Strasbourg', 'Rire en Kochersberg'], ['Montpellier', 'Le Printemps du Bide'], ['Metz', 'Les Graoully'], ['Nantes', 'L’Éléphant Rit'], ['Besançon', 'Le Temps des Vannes']];
