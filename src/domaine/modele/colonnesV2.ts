// Spécification unique du classeur v2 (phase 5, D-04). Le constructeur PowerShell, la transformation,
// le contrôle et l'app (phase 6) lisent ce fichier : aucun nom de colonne ni formule ne vit ailleurs.
// Formules en anglais, séparateur virgule (Range.Formula, indépendant de la langue d'Excel).
//
// Choix documentés :
// - `=""` plutôt qu'ISBLANK (écart assumé à D-08, Pitfall 7 : ISBLANK est faux sur une cellule qui rend "").
// - « Pépinière / Ventes », « Code espèce », « Identifiant complet » et « Vérification stock » sont retirés (D-20, D-11).
// - Une masse de mouvement négative ajoute au stock (fusion entrée, ajustement en plus).
// - Toute formule de TabStock est gardée par l'identifiant : aucun #VALEUR! sur une ligne vide.
import {
  CLOTURES,
  MOTIFS_CLOTURE,
  PORTE_SUR,
  TYPES_MOUVEMENT,
  TYPES_TEST,
} from '../stock/valeursV2';

export type FormatV2 = 'texte' | 'entier' | 'decimal' | 'date' | 'pourcentage';

export interface ColonneV2 {
  cle: string;
  entete: string;
  role: 'saisie' | 'calculee';
  format: FormatV2;
  formule?: string;
  liste?: string;
  alerte?: 'arret' | 'information';
  largeur: number;
  description: string;
}

/** `couleur` = Interior.Color (entier BGR). */
export interface RegleCouleurV2 {
  entete: string;
  egal: string;
  couleur: number;
}

export interface TableV2 {
  nom: string;
  feuille: string;
  ancre: string;
  preformatee: boolean;
  colonnes: readonly ColonneV2[];
  couleurs: readonly RegleCouleurV2[];
  valeursFixes?: readonly string[];
}

/** `table` et `entete` : colonne de tableau que la plage dynamique du nom recouvre (listes seulement). */
export interface NomDefiniV2 {
  nom: string;
  refersTo: string;
  table?: string;
  entete?: string;
}

export interface SpecV2 {
  versionFormat: 2;
  feuilles: readonly string[];
  tables: readonly TableV2[];
  noms: readonly NomDefiniV2[];
}

export const LIGNES_MIN = { TabStock: 5000, TabMouvements: 10000, TabTests: 5000 } as const;

export const ref = (entete: string): string => `[@[${entete}]]`;
export const col = (table: string, entete: string): string => `${table}[${entete}]`;

export function tableV2(nom: string, spec: SpecV2 = SPEC_V2): TableV2 {
  const t = spec.tables.find((x) => x.nom === nom);
  if (t === undefined) throw new Error(`Tableau ${nom} absent de la spécification v2.`);
  return t;
}

export function colonnesSaisie(table: TableV2): ColonneV2[] {
  return table.colonnes.filter((c) => c.role === 'saisie');
}

function lettre(index: number): string {
  let n = index + 1;
  let sortie = '';
  while (n > 0) {
    const reste = (n - 1) % 26;
    sortie = String.fromCharCode(65 + reste) + sortie;
    n = Math.floor((n - 1) / 26);
  }
  return sortie;
}

type Saisie = Omit<ColonneV2, 'role'>;
const s = (c: Saisie): ColonneV2 => ({ ...c, role: 'saisie' });
const k = (c: Saisie): ColonneV2 => ({ ...c, role: 'calculee' });

// Entêtes réutilisés par les formules.
const ID = 'Identifiant';
const M_TRIEE = 'Masse triée (g)';
const M_BRUTE = 'Masse brute (g)';
const RESTANT = 'Restant trié (g)';
const D_CPT = 'Dernier comptage';
const D_GERM = 'Dernier test de germination';
const GPG = 'Graines par gramme';
const TAUX = 'Taux de germination';
const CLOT = 'Clôture';
const CLOT_ANN = 'Clôture annulée';

/** Date du dernier test d'un type donné : plus grande date parmi les tests de ce lot portant la mesure. */
const dernierTest = (type: string, mesure: string): string =>
  `=IF(${ref(ID)}="","",IFERROR(AGGREGATE(14,6,TabTests[Date]/((TabTests[Identifiant]=${ref(ID)})*(TabTests[Type]="${type}")*(TabTests[Date]<>"")*(TabTests[${mesure}]<>"")),1),""))`;

/** Mesure du dernier test d'un type donné ; à date égale, la première ligne du tableau l'emporte. */
const mesureDernierTest = (type: string, mesure: string, dateRef: string): string =>
  `=IF(${ref(ID)}="","",IFERROR(INDEX(TabTests[${mesure}],MATCH(1,INDEX((TabTests[Identifiant]=${ref(ID)})*(TabTests[Type]="${type}")*(TabTests[${mesure}]<>"")*(((TabTests[Date]=${ref(dateRef)})+(${ref(dateRef)}=""))>0),0),0)),""))`;

const STOCK_COLONNES: readonly ColonneV2[] = [
  s({
    cle: 'identifiant',
    entete: ID,
    format: 'texte',
    largeur: 18,
    description:
      'Code espèce et numéro du lot, par exemple « ABC-260101 » ; il relie le lot à ses mouvements et à ses tests.',
  }),
  s({
    cle: 'numeroLot',
    entete: 'Numéro de lot',
    format: 'texte',
    largeur: 12,
    description: 'Numéro du lot au format année, semaine, rang (AASSII).',
  }),
  s({
    cle: 'espece',
    entete: 'Espèce',
    format: 'texte',
    liste: 'Liste_Especes',
    alerte: 'information',
    largeur: 30,
    description: "Nom de l'espèce, choisi dans l'onglet Espèces.",
  }),
  s({
    cle: 'dateReception',
    entete: 'Date de réception',
    format: 'date',
    largeur: 12,
    description: 'Date de réception du lot.',
  }),
  s({
    cle: 'commune',
    entete: 'Commune',
    format: 'texte',
    liste: 'Liste_Communes',
    alerte: 'information',
    largeur: 18,
    description: 'Commune du lieu de collecte.',
  }),
  s({
    cle: 'site',
    entete: 'Site',
    format: 'texte',
    liste: 'Liste_Sites',
    alerte: 'information',
    largeur: 22,
    description: "Site de collecte, choisi dans l'onglet Sites.",
  }),
  s({
    cle: 'client',
    entete: 'Client',
    format: 'texte',
    liste: 'Liste_Clients',
    alerte: 'information',
    largeur: 18,
    description: 'Client pour lequel la collecte a été faite.',
  }),
  s({
    cle: 'secondClient',
    entete: 'Second client ou programme',
    format: 'texte',
    largeur: 18,
    description: 'Second client ou programme rattaché au lot, le cas échéant.',
  }),
  s({
    cle: 'collecteur',
    entete: 'Collecteur',
    format: 'texte',
    liste: 'Liste_Collecteurs',
    alerte: 'information',
    largeur: 18,
    description: 'Équipe ou personne qui a collecté le lot.',
  }),
  s({
    cle: 'masseBrute',
    entete: M_BRUTE,
    format: 'decimal',
    largeur: 12,
    description: 'Masse reçue avant tri, en grammes.',
  }),
  s({
    cle: 'masseTriee',
    entete: M_TRIEE,
    format: 'decimal',
    largeur: 12,
    description: 'Masse après tri, en grammes ; elle sert de base au stock restant.',
  }),
  s({
    cle: 'dateTri',
    entete: 'Date de tri',
    format: 'date',
    largeur: 12,
    description: 'Date à laquelle le lot a été trié.',
  }),
  s({
    cle: 'nombreSacs',
    entete: 'Nombre de sacs',
    format: 'entier',
    largeur: 10,
    description: 'Nombre de sacs qui contiennent le lot.',
  }),
  s({
    cle: 'lieuStockage',
    entete: 'Lieu de stockage',
    format: 'texte',
    liste: 'Liste_LieuxStockage',
    alerte: 'information',
    largeur: 16,
    description: 'Endroit où le lot est rangé.',
  }),
  s({
    cle: 'ancienNumero',
    entete: 'Ancien numéro (autre organisme)',
    format: 'texte',
    largeur: 16,
    description: "Numéro d'origine quand le lot vient d'un autre organisme.",
  }),
  s({
    cle: 'cloture',
    entete: CLOT,
    format: 'texte',
    liste: 'Liste_Clotures',
    alerte: 'arret',
    largeur: 16,
    description: 'Fin de vie du lot : éliminé, fusionné, introuvable ou épuisé (historique).',
  }),
  s({
    cle: 'motifCloture',
    entete: 'Motif de clôture',
    format: 'texte',
    liste: 'Liste_Motifs',
    alerte: 'arret',
    largeur: 20,
    description: 'Raison de la clôture.',
  }),
  s({
    cle: 'fusionneDans',
    entete: 'Fusionné dans',
    format: 'texte',
    largeur: 18,
    description: "Identifiant du lot qui a reçu ce lot lors d'une fusion.",
  }),
  s({
    cle: 'dateCloture',
    entete: 'Date de clôture',
    format: 'date',
    largeur: 12,
    description: 'Date de la clôture.',
  }),
  s({
    cle: 'clotureAnnulee',
    entete: CLOT_ANN,
    format: 'date',
    largeur: 12,
    description:
      'Date à laquelle une clôture a été annulée ; le lot reprend alors son statut calculé.',
  }),
  s({
    cle: 'remarques',
    entete: 'Remarques',
    format: 'texte',
    largeur: 40,
    description: 'Notes libres sur le lot.',
  }),
  k({
    cle: 'restantTrie',
    entete: RESTANT,
    format: 'decimal',
    largeur: 12,
    formule: `=IF(${ref(ID)}="","",IF(${ref(M_TRIEE)}="","",ROUND(${ref(M_TRIEE)}-SUMIFS(TabMouvements[Masse (g)],TabMouvements[Identifiant],${ref(ID)},TabMouvements[Porte sur],"trié"),3)))`,
    description: 'Masse triée moins les mouvements portant sur le trié, en grammes.',
  }),
  k({
    cle: 'statut',
    entete: 'Statut',
    format: 'texte',
    largeur: 16,
    formule: `=IF(${ref(ID)}="","",IF(AND(${ref(CLOT)}<>"",${ref(CLOT_ANN)}=""),${ref(CLOT)},IF(AND(${ref(M_TRIEE)}="",${ref(M_BRUTE)}=""),"Masse inconnue",IF(${ref(M_TRIEE)}="","À trier",IF(${ref(RESTANT)}<=0,"Épuisé","Disponible")))))`,
    description: 'État du lot déduit des clôtures et des masses.',
  }),
  k({
    cle: 'dernierComptage',
    entete: D_CPT,
    format: 'date',
    largeur: 12,
    formule: dernierTest('comptage', GPG),
    description: 'Date du dernier comptage de graines par gramme.',
  }),
  k({
    cle: 'grainesParGramme',
    entete: GPG,
    format: 'decimal',
    largeur: 12,
    formule: mesureDernierTest('comptage', GPG, D_CPT),
    description: 'Nombre de graines par gramme du dernier comptage.',
  }),
  k({
    cle: 'dernierTestGermination',
    entete: D_GERM,
    format: 'date',
    largeur: 14,
    formule: dernierTest('germination', TAUX),
    description: 'Date du dernier test de germination.',
  }),
  k({
    cle: 'tauxGermination',
    entete: TAUX,
    format: 'pourcentage',
    largeur: 10,
    formule: mesureDernierTest('germination', TAUX, D_GERM),
    description: 'Taux du dernier test de germination.',
  }),
  k({
    cle: 'grainesDisponibles',
    entete: 'Graines disponibles',
    format: 'entier',
    largeur: 12,
    formule: `=IF(OR(${ref(RESTANT)}="",${ref(GPG)}=""),"",ROUND(MAX(0,${ref(RESTANT)})*${ref(GPG)},0))`,
    description: 'Restant trié multiplié par le nombre de graines par gramme.',
  }),
];

const GRIS = 14277081;
const COULEURS_STATUT: readonly RegleCouleurV2[] = [
  { entete: 'Statut', egal: 'Disponible', couleur: 13561798 },
  { entete: 'Statut', egal: 'À trier', couleur: 10284031 },
  { entete: 'Statut', egal: 'Épuisé', couleur: GRIS },
  { entete: 'Statut', egal: 'Masse inconnue', couleur: 13551615 },
  { entete: 'Statut', egal: 'Éliminé', couleur: GRIS },
  { entete: 'Statut', egal: 'Fusionné', couleur: GRIS },
  { entete: 'Statut', egal: 'Introuvable', couleur: GRIS },
  { entete: 'Statut', egal: 'Épuisé (historique)', couleur: GRIS },
];

const MOUVEMENTS_COLONNES: readonly ColonneV2[] = [
  s({
    cle: 'identifiant',
    entete: ID,
    format: 'texte',
    largeur: 18,
    description: 'Identifiant du lot concerné.',
  }),
  s({
    cle: 'date',
    entete: 'Date',
    format: 'date',
    largeur: 12,
    description: 'Date du mouvement.',
  }),
  s({
    cle: 'typeMouvement',
    entete: 'Type de mouvement',
    format: 'texte',
    liste: 'Liste_TypesMouvement',
    alerte: 'arret',
    largeur: 22,
    description: 'Nature du mouvement.',
  }),
  s({
    cle: 'porteSur',
    entete: 'Porte sur',
    format: 'texte',
    liste: 'Liste_PorteSur',
    alerte: 'arret',
    largeur: 10,
    description: 'Trié par défaut ; brut en exception.',
  }),
  s({
    cle: 'masse',
    entete: 'Masse (g)',
    format: 'decimal',
    largeur: 12,
    description: 'Masse du mouvement, en grammes ; une masse négative ajoute au stock.',
  }),
  s({
    cle: 'destination',
    entete: 'Destination / Chantier',
    format: 'texte',
    liste: 'Liste_Destinations',
    alerte: 'information',
    largeur: 30,
    description: 'Destination ou chantier de la sortie.',
  }),
  s({
    cle: 'remarques',
    entete: 'Remarques',
    format: 'texte',
    largeur: 40,
    description: 'Notes libres sur le mouvement.',
  }),
  s({
    cle: 'numeroLotV1',
    entete: 'Numéro de lot v1',
    format: 'texte',
    largeur: 14,
    description: "Numéro de lot tel qu'il figurait dans l'ancien classeur.",
  }),
];

const TESTS_COLONNES: readonly ColonneV2[] = [
  s({
    cle: 'identifiant',
    entete: ID,
    format: 'texte',
    largeur: 18,
    description: 'Identifiant du lot testé.',
  }),
  s({ cle: 'date', entete: 'Date', format: 'date', largeur: 12, description: 'Date du test.' }),
  s({
    cle: 'type',
    entete: 'Type',
    format: 'texte',
    liste: 'Liste_TypesTest',
    alerte: 'arret',
    largeur: 14,
    description: 'Comptage ou germination.',
  }),
  s({
    cle: 'grainesParGramme',
    entete: GPG,
    format: 'decimal',
    largeur: 12,
    description: 'Nombre de graines par gramme mesuré (comptage).',
  }),
  s({
    cle: 'tauxGermination',
    entete: TAUX,
    format: 'pourcentage',
    largeur: 12,
    description: 'Taux de germination mesuré.',
  }),
  s({
    cle: 'source',
    entete: 'Source',
    format: 'texte',
    largeur: 16,
    description: "Origine de la mesure, par exemple la reprise de l'ancien classeur.",
  }),
  s({
    cle: 'remarques',
    entete: 'Remarques',
    format: 'texte',
    largeur: 40,
    description: 'Notes libres sur le test.',
  }),
];

const texte = (cle: string, entete: string, description: string, largeur = 20): ColonneV2 =>
  s({ cle, entete, format: 'texte', largeur, description });

/** Tableau de liste : une colonne de texte, non préformaté. */
function tableListe(
  nom: string,
  ancre: string,
  entete: string,
  valeursFixes?: readonly string[],
): TableV2 {
  return {
    nom,
    feuille: 'Listes',
    ancre,
    preformatee: false,
    colonnes: [texte('valeur', entete, `Valeur proposée dans les menus (${entete}).`, 24)],
    couleurs: [],
    ...(valeursFixes === undefined ? {} : { valeursFixes }),
  };
}

const TABLES: readonly TableV2[] = [
  {
    nom: 'TabStock',
    feuille: 'Stock',
    ancre: 'A1',
    preformatee: true,
    colonnes: STOCK_COLONNES,
    couleurs: COULEURS_STATUT,
  },
  {
    nom: 'TabMouvements',
    feuille: 'Mouvements',
    ancre: 'A1',
    preformatee: true,
    colonnes: MOUVEMENTS_COLONNES,
    couleurs: [],
  },
  {
    nom: 'TabTests',
    feuille: 'Tests',
    ancre: 'A1',
    preformatee: true,
    colonnes: TESTS_COLONNES,
    couleurs: [],
  },
  {
    nom: 'TabEspeces',
    feuille: 'Espèces',
    ancre: 'A1',
    preformatee: false,
    couleurs: [],
    colonnes: [
      texte('code', 'Code', "Code court de l'espèce, utilisé dans l'identifiant des lots.", 12),
      texte('espece', 'Espèce', "Nom de l'espèce.", 30),
      texte('famille', 'Famille', 'Famille botanique (à compléter).'),
      texte('port', 'Port', 'Port de la plante (à compléter).'),
      texte('endemisme', 'Endémisme', "Statut d'endémisme (à compléter)."),
      texte('milieu', 'Milieu', 'Milieu de vie (à compléter).'),
      texte('typeGraine', 'Type de graine', 'Type de graine (à compléter).'),
      s({
        cle: 'dureeConservation',
        entete: 'Durée de conservation (mois)',
        format: 'entier',
        largeur: 14,
        description: 'Durée de conservation conseillée, en mois (à compléter).',
      }),
      s({
        cle: 'seuilMinimal',
        entete: 'Seuil minimal (g)',
        format: 'decimal',
        largeur: 14,
        description: 'Masse en dessous de laquelle une alerte est utile (à compléter).',
      }),
    ],
  },
  {
    nom: 'TabSites',
    feuille: 'Sites',
    ancre: 'A1',
    preformatee: false,
    couleurs: [],
    colonnes: [
      texte('commune', 'Commune', 'Commune du site.', 18),
      texte('site', 'Site', 'Nom du site de collecte.', 24),
      s({
        cle: 'altitude',
        entete: 'Altitude (m)',
        format: 'entier',
        largeur: 12,
        description: 'Altitude du site, en mètres (SIG, à compléter).',
      }),
      texte('substrat', 'Substrat', 'Substrat du site (SIG, à compléter).'),
      texte('zone', 'Zone', 'Zone du site (SIG, à compléter).'),
    ],
  },
  tableListe('TabCommunes', 'A1', 'Commune'),
  tableListe('TabClients', 'C1', 'Client'),
  tableListe('TabCollecteurs', 'E1', 'Collecteur'),
  tableListe('TabLieuxStockage', 'G1', 'Lieu de stockage'),
  tableListe('TabDestinations', 'I1', 'Destination'),
  tableListe('TabTypesMouvement', 'K1', 'Type de mouvement', TYPES_MOUVEMENT),
  tableListe('TabPorteSur', 'M1', 'Porte sur', PORTE_SUR),
  tableListe('TabClotures', 'O1', 'Clôture', CLOTURES),
  tableListe('TabMotifs', 'Q1', 'Motif de clôture', MOTIFS_CLOTURE),
  tableListe('TabTypesTest', 'S1', 'Type de test', TYPES_TEST),
  {
    nom: 'TabRepriseV1',
    feuille: 'Reprise v1',
    ancre: 'A1',
    preformatee: false,
    couleurs: [],
    colonnes: [
      texte('identifiant', ID, 'Identifiant du lot repris.', 18),
      s({
        cle: 'ligneV1',
        entete: 'Ligne v1',
        format: 'entier',
        largeur: 10,
        description: "Ligne d'origine dans l'ancien classeur.",
      }),
      texte('numeroLotV1', 'Numéro de lot v1', "Numéro de lot de l'ancien classeur.", 14),
      texte(
        'remarqueOriginale',
        'Remarque originale',
        "Remarque d'origine, conservée telle quelle.",
        40,
      ),
      texte('lieuCollecteV1', 'Lieu de collecte v1', "Lieu de collecte de l'ancien classeur.", 24),
      texte('clientV1', 'Client v1', "Client de l'ancien classeur.", 18),
    ],
  },
];

// Écart assumé à D-16 (retenu par l'orchestrateur, question ouverte 1 de la recherche) : pas de lignes vides
// préformatées dans les listes, nom défini sur la colonne de tableau, indépendant de la langue d'Excel.
// Spike 05-01 : Names.Add refuse toute référence structurée (=TabX[Col]). Le nom recouvre donc la colonne par une plage
// dynamique INDEX/COUNTA (en-tête exclu), qui suit le tableau quand il grandit. Le constructeur l'écrit en anglais dans
// une cellule jetable, la relit par FormulaLocal et la passe en RefersToLocal.
function nomListe(nom: string, table: string, entete: string): NomDefiniV2 {
  const t = TABLES.find((x) => x.nom === table);
  const i = t?.colonnes.findIndex((c) => c.entete === entete) ?? -1;
  if (t === undefined || i < 0) throw new Error(`Colonne ${table}[${entete}] absente.`);
  const l = lettre(lettreVersIndex(/^[A-Z]+/.exec(t.ancre)?.[0] ?? 'A') + i);
  const f = `'${t.feuille}'`;
  return {
    nom,
    refersTo: `=${f}!$${l}$2:INDEX(${f}!$${l}:$${l},COUNTA(${f}!$${l}:$${l}))`,
    table,
    entete,
  };
}

function lettreVersIndex(lettres: string): number {
  let n = 0;
  for (const c of lettres) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

export const SPEC_V2: SpecV2 = {
  versionFormat: 2,
  feuilles: [
    'Instructions',
    'Stock',
    'Mouvements',
    'Tests',
    'Espèces',
    'Sites',
    'Listes',
    'Reprise v1',
  ],
  tables: TABLES,
  noms: [
    nomListe('Liste_Especes', 'TabEspeces', 'Espèce'),
    nomListe('Liste_Communes', 'TabCommunes', 'Commune'),
    nomListe('Liste_Sites', 'TabSites', 'Site'),
    nomListe('Liste_Clients', 'TabClients', 'Client'),
    nomListe('Liste_Collecteurs', 'TabCollecteurs', 'Collecteur'),
    nomListe('Liste_LieuxStockage', 'TabLieuxStockage', 'Lieu de stockage'),
    nomListe('Liste_Destinations', 'TabDestinations', 'Destination'),
    nomListe('Liste_TypesMouvement', 'TabTypesMouvement', 'Type de mouvement'),
    nomListe('Liste_PorteSur', 'TabPorteSur', 'Porte sur'),
    nomListe('Liste_Clotures', 'TabClotures', 'Clôture'),
    nomListe('Liste_Motifs', 'TabMotifs', 'Motif de clôture'),
    nomListe('Liste_TypesTest', 'TabTypesTest', 'Type de test'),
    { nom: 'SIRAS_FORMAT', refersTo: '="2"' },
  ],
};
