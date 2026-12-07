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
      'Remplissez les champs comme sur la fiche papier : les mêmes contrôles s\'appliquent.',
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
      "Choisissez le lot : tapez son numéro ou le nom de l'espèce, puis cliquez sur le bon lot.",
      'Vérifiez la date (aujourd\'hui par défaut), indiquez le poids en grammes et choisissez la destination dans la liste.',
      'Ajoutez une remarque si besoin, puis cliquez « Enregistrer la sortie ».',
    ],
    note: "« Stock insuffisant » bloque la sortie. « Stock inconnu » prévient seulement : la masse de ce lot n'est pas suivie.",
  },
  {
    id: 'annulation',
    titre: 'Corriger une sortie',
    liste: 'numerotee',
    lignes: [
      "Retrouvez la sortie dans « Dernières sorties » ou sur la fiche du lot.",
      "Cliquez « Annuler cette sortie », puis « Confirmer l'annulation ».",
      "L'app ajoute une ligne qui remet ce poids au stock, avec la remarque « Annule la sortie du JJ/MM/AAAA ».",
      'Saisissez ensuite la bonne sortie.',
    ],
    note: "Aucune ligne n'est effacée : l'historique reste complet dans l'Excel.",
  },
  {
    id: 'recherche',
    titre: 'Retrouver un lot',
    liste: 'numerotee',
    lignes: [
      'Ouvrez Stock.',
      'Tapez un numéro de lot, une espèce (nom ou code), un site, un client ou une année.',
      'Cliquez sur le lot : sa fiche montre le stock restant, les sorties, la qualité et la photo de la fiche d\'origine.',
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
    note: "Gardez une copie de temps en temps : elle sert aussi de secours.",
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
      "Acceptez les demandes d'accès. L'adresse ne change pas : votre base, vos sorties et vos photos sont conservées.",
    ],
  },
  {
    id: 'messages',
    titre: 'Messages que vous pouvez voir',
    liste: 'puces',
    lignes: [
      '« Stock insuffisant : il reste … g. » : le poids demandé dépasse le stock du lot.',
      '« Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée. » : attendez que Tanguy renumérote ces lots.',
      '« Toutes les lignes préparées des Sorties sont remplies » (ou du Stock) : demandez à Tanguy d\'en ajouter.',
      "« Un autre onglet enregistre » : l'app est ouverte deux fois ; attendez un instant puis réessayez.",
      '« Claude ne peut plus lire pour l\'instant » : saisissez la fiche à la main.',
    ],
  },
  {
    id: 'limites',
    titre: 'Bon à savoir',
    liste: 'puces',
    lignes: [
      "L'app est ouverte à vous seule.",
      "Les lignes préparées du Stock et des Sorties finissent par s'épuiser : Tanguy en ajoute à la demande.",
      "Si une remarque « Annule la sortie du … » est modifiée à la main dans Excel, le bouton « Annuler cette sortie » réapparaît : ne l'utilisez pas une seconde fois.",
    ],
  },
];
