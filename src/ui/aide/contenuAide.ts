// Contenu de l'écran Aide : français simple, étapes courtes, sans jargon (D-05).
// Les libellés cités sont ceux de l'interface, tels quels.

export interface SectionAide {
  id: string;
  titre: string;
  liste: 'numerotee' | 'puces';
  lignes: readonly string[];
  note?: string;
}

export const PHRASE_MISE_A_JOUR =
  'Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED';

export const SECTIONS_AIDE: readonly SectionAide[] = [
  {
    id: 'reception',
    titre: 'Ajouter des fiches par photo',
    liste: 'numerotee',
    lignes: [
      'Ouvrez Réception.',
      "Cliquez « Photographier une fiche » sur le téléphone, ou « Choisir des photos » sur l'ordinateur. Vous pouvez en ajouter plusieurs.",
      'Cadrez la fiche entière, à plat et bien éclairée.',
      'Cliquez « Lire les … fiches restantes » : Claude lit les fiches une par une. Vous pouvez arrêter puis reprendre.',
    ],
    note: 'Chaque lecture compte dans votre quota Claude.',
  },
  {
    id: 'validation',
    titre: 'Vérifier et valider une fiche',
    liste: 'numerotee',
    lignes: [
      'Ouvrez une fiche « À valider ».',
      'Les champs en ocre sont à vérifier : comparez-les à la photo et corrigez si besoin.',
      'Cliquez « Valider et ajouter au stock » : le lot est écrit dans votre base.',
      'Une fiche inutilisable se met de côté avec « Rejeter ».',
    ],
    note: "Rien n'est enregistré sans votre clic.",
  },
  {
    id: 'manuelle',
    titre: 'Saisir une fiche à la main',
    liste: 'numerotee',
    lignes: [
      'Dans Réception, cliquez « Saisir à la main ».',
      "Remplissez les champs comme sur la fiche papier : les mêmes contrôles s'appliquent.",
      'Cliquez « Valider et ajouter au stock ».',
    ],
    note: 'Utile quand Claude ne peut plus lire (quota atteint) ou quand la photo est floue.',
  },
  {
    id: 'sortie',
    titre: 'Enregistrer une sortie',
    liste: 'numerotee',
    lignes: [
      "Ouvrez Sorties, ou cliquez « Enregistrer une sortie » sur la fiche d'un lot.",
      "Dans « Nouveau mouvement », choisissez d'abord le Type (Sortie chantier par défaut).",
      "Choisissez le lot : tapez son numéro ou le nom de l'espèce, puis cliquez sur le bon lot.",
      "Vérifiez la date (aujourd'hui par défaut), indiquez la masse en grammes et choisissez la destination dans la liste.",
      'Ajoutez une remarque si besoin, puis cliquez « Enregistrer le mouvement ».',
    ],
    note: "« Stock insuffisant » bloque la sortie. La case « Sortie de brut (exception) » n'apparaît que pour un lot « À trier ».",
  },
  {
    id: 'annulation',
    titre: 'Corriger une sortie',
    liste: 'numerotee',
    lignes: [
      "Ouvrez Sorties et retrouvez la sortie dans « Derniers mouvements ». La fiche d'un lot montre ses mouvements, mais ne permet pas de les annuler.",
      "Cliquez « Annuler », puis « Confirmer l'annulation ».",
      "L'app ajoute une ligne qui remet cette masse au stock, avec la remarque « Annule le mouvement du JJ/MM/AAAA ».",
      'Saisissez ensuite la bonne sortie.',
    ],
    note: "Aucune ligne n'est effacée : l'historique reste complet dans l'Excel.",
  },
  {
    id: 'tri',
    titre: 'Enregistrer le tri',
    liste: 'numerotee',
    lignes: [
      'Ouvrez Stock et filtrez sur « À trier ».',
      'Ouvrez le lot, puis cliquez « Enregistrer le tri ».',
      'Indiquez la Masse triée (g) et la Date de tri, puis validez.',
    ],
    note: "Pour un lot à masse inconnue, le bouton s'appelle « Enregistrer la masse triée ». Une masse triée enregistrée ne se modifie pas : utilisez « Corriger la masse (ajustement) ».",
  },
  {
    id: 'test',
    titre: 'Saisir un test',
    liste: 'numerotee',
    lignes: [
      'Ouvrez la fiche du lot, puis « Autres actions » (ou le bloc Tests) et « Saisir un test ».',
      'Choisissez le Type : Comptage ou Germination.',
      'Indiquez la Date, puis les Graines par gramme (comptage) ou le Taux de germination en % (germination).',
      'Validez : le test est ajouté à la fiche du lot.',
    ],
  },
  {
    id: 'cloture',
    titre: 'Clôturer le lot',
    liste: 'numerotee',
    lignes: [
      'Ouvrez la fiche du lot, puis « Autres actions » et « Clôturer le lot… ».',
      'Choisissez : Éliminé (avec un Motif), Fusionné (avec « Fusionné dans », le lot de destination) ou Introuvable.',
      'Confirmez.',
    ],
    note: "Le stock restant part avec la clôture, ou s'ajoute au lot de destination : l'app écrit elle-même les mouvements.",
  },
  {
    id: 'annulation-cloture',
    titre: 'Annuler la clôture',
    liste: 'numerotee',
    lignes: [
      'Ouvrez la fiche du lot clôturé.',
      'Cliquez « Annuler la clôture… » dans « Autres actions », puis confirmez.',
    ],
    note: "La clôture reste écrite dans l'Excel avec la date d'annulation. Pour clôturer à nouveau ce lot, demandez à Tanguy.",
  },
  {
    id: 'recherche',
    titre: 'Retrouver un lot',
    liste: 'numerotee',
    lignes: [
      'Ouvrez Stock.',
      'Tapez un numéro de lot, une espèce (nom ou code), un site, un client ou une année.',
      "Cliquez sur le lot : sa fiche montre le stock restant, les sorties, la qualité et la photo de la fiche d'origine.",
    ],
  },
  {
    id: 'etat-stock',
    titre: "Voir l'état du stock",
    liste: 'puces',
    lignes: [
      'Ouvrez « Tableau de bord » (« Tableau » sur le téléphone).',
      '« Stock par espèce » : ce que vous avez, espèce par espèce, en lots et en grammes.',
      '« Sous le seuil » : les espèces dont le stock trié est passé sous leur seuil minimal.',
      "« Ce qui vieillit » : les lots qui ont dépassé leur durée de conservation, et l'âge des lots en stock.",
      '« À compléter » : les lots jamais comptés ou jamais testés, et les fiches espèce renseignées.',
      "Un clic sur le nom d'une espèce ouvre sa fiche. Un clic sur ses petits sachets ou sur un lien qui compte des lots montre ces lots dans le Stock.",
    ],
    note: 'Les alertes ont besoin du seuil minimal et de la durée de conservation de chaque espèce.',
  },
  {
    id: 'renseigner-espece',
    titre: 'Renseigner une espèce',
    liste: 'numerotee',
    lignes: [
      "Dans « Tableau de bord », cliquez sur le nom de l'espèce : sa fiche s'ouvre.",
      'Cliquez « Modifier les attributs ».',
      'Indiquez le « Seuil minimal (g) » et la « Durée de conservation (mois) ».',
      'Pour retirer une valeur déjà renseignée, cliquez « Vider ».',
      'Cliquez « Enregistrer les attributs ».',
      "Cliquez ensuite « Espèce suivante à renseigner » : le bouton apparaît tant qu'une espèce en stock n'a aucune information.",
    ],
  },
  {
    id: 'export',
    titre: "Télécharger l'Excel",
    liste: 'numerotee',
    lignes: [
      "Ouvrez « Exporter l'Excel ».",
      'Cliquez « Télécharger le classeur Excel » : le fichier arrive dans vos téléchargements.',
    ],
    note: 'Gardez une copie de temps en temps : elle sert aussi de secours.',
  },
  {
    id: 'secours',
    titre: 'Secours : restaurer la base',
    liste: 'numerotee',
    lignes: [
      'Seulement si votre base est perdue ou abîmée.',
      'Ouvrez Réglages, puis « Secours : restaurer la base depuis un Excel exporté ».',
      "Choisissez un Excel téléchargé depuis l'app, puis confirmez.",
    ],
    note: 'Un autre fichier Excel est refusé.',
  },
  {
    id: 'mise-a-jour',
    titre: "Mettre à jour l'app",
    liste: 'numerotee',
    lignes: [
      "Ouvrez Claude, onglet Code, dans le même dossier que lors de l'installation.",
      `Collez cette phrase, mot pour mot : « ${PHRASE_MISE_A_JOUR} ».`,
      "Acceptez les demandes d'accès. L'adresse ne change pas : votre base, vos mouvements et vos photos sont conservées.",
    ],
  },
  {
    id: 'messages',
    titre: 'Messages que vous pouvez voir',
    liste: 'puces',
    lignes: [
      '« Stock insuffisant : il reste … g. » : le poids demandé dépasse le stock du lot.',
      '« Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée. » : attendez que Tanguy renumérote ces lots.',
      "« Toutes les lignes préparées des Sorties sont remplies » (ou du Stock) : demandez à Tanguy d'en ajouter.",
      "« Un autre onglet enregistre » : l'app est ouverte deux fois ; attendez un instant puis réessayez.",
      "« Claude ne peut plus lire pour l'instant » : saisissez la fiche à la main.",
      "« Cette base est à l'ancien format : demandez à Tanguy la base format 2 » : écrivez à Tanguy, il vous envoie la bonne base.",
      '« Ce lot a déjà une masse triée : corrigez-la par un ajustement » : utilisez « Corriger la masse (ajustement) ».',
    ],
  },
  {
    id: 'limites',
    titre: 'Bon à savoir',
    liste: 'puces',
    lignes: [
      "L'app est ouverte à vous seule.",
      "Ne partagez jamais cette app : toute personne qui l'ouvre verrait votre stock.",
      "Les lignes préparées du Stock et des Sorties finissent par s'épuiser : Tanguy en ajoute à la demande.",
      "Si une remarque « Annule le mouvement du … » est modifiée à la main dans Excel, le bouton « Annuler » réapparaît dans « Derniers mouvements » : ne l'utilisez pas une seconde fois.",
    ],
  },
];
