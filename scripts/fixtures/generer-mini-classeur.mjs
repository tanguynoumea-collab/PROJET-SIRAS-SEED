// Génère tests/fixtures/mini-classeur.xlsx : un classeur synthétique de même structure que le vrai
// (onglets Listes / Stock / Sorties, tableaux TabStock / TabSorties, formules, validations x14,
// mise en forme conditionnelle, calcChain), sans aucune donnée réelle de SIRAS.
// Déterministe : dates d'entrées fixes, ordre fixe, compression DEFLATE.
import JSZip from 'jszip';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const sortie = resolve(racine, 'tests', 'fixtures', 'mini-classeur.xlsx');

const DATE_FIXE = new Date('2026-01-01T00:00:00Z');
const ENTETE_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

// ---------------------------------------------------------------- chaînes partagées
const chaines = [];
const indexChaine = new Map();
function sst(texte) {
  let i = indexChaine.get(texte);
  if (i === undefined) {
    i = chaines.length;
    chaines.push(texte);
    indexChaine.set(texte, i);
  }
  return i;
}

// ---------------------------------------------------------------- styles (indices de cellXfs)
const S = { defaut: 0, entete: 1, date: 2, decimal: 3, pourcent: 4, texte: 5 };

// ---------------------------------------------------------------- cellules
const texte = (ref, valeur, s = S.defaut) =>
  `<c r="${ref}"${s ? ` s="${s}"` : ''} t="s"><v>${sst(valeur)}</v></c>`;
const nombre = (ref, valeur, s = S.defaut) =>
  `<c r="${ref}"${s ? ` s="${s}"` : ''}><v>${valeur}</v></c>`;
const vide = (ref, s = S.defaut) => `<c r="${ref}"${s ? ` s="${s}"` : ''}/>`;
const formuleTexte = (ref, f, v, s = S.defaut) =>
  `<c r="${ref}"${s ? ` s="${s}"` : ''} t="str"><f>${esc(f)}</f>${v === '' ? '<v/>' : `<v>${esc(v)}</v>`}</c>`;
const formuleNombre = (ref, f, v, s = S.defaut) =>
  `<c r="${ref}"${s ? ` s="${s}"` : ''}><f>${esc(f)}</f><v>${v}</v></c>`;
const formuleErreur = (ref, f, s = S.defaut) =>
  `<c r="${ref}"${s ? ` s="${s}"` : ''} t="e"><f>${esc(f)}</f><v>#VALUE!</v></c>`;

const ligne = (r, spans, cellules, extra = '') =>
  `<row r="${r}" spans="${spans}"${extra} x14ac:dyDescent="0.25">${cellules.join('')}</row>`;

// ---------------------------------------------------------------- racine de feuille (mêmes xmlns que le vrai)
const RACINE_FEUILLE = (uid) =>
  '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
  ' xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
  ' xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main"' +
  ' xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"' +
  ' mc:Ignorable="x14ac xr xr2 xr3"' +
  ' xmlns:x14ac="http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac"' +
  ' xmlns:xr="http://schemas.microsoft.com/office/spreadsheetml/2014/revision"' +
  ' xmlns:xr2="http://schemas.microsoft.com/office/spreadsheetml/2015/revision2"' +
  ' xmlns:xr3="http://schemas.microsoft.com/office/spreadsheetml/2016/revision3"' +
  ` xr:uid="{00000000-0001-0000-${uid}-000000000000}">`;

// ---------------------------------------------------------------- données fictives
const ESPECES = [
  ['Acacia spirorbis', 'ASP'],
  ['Acacia simplex', 'ASI'],
  ['Alphitonia neocaledonica', 'ANE'],
  ['Codia montana', 'CMO'],
  ['Gymnostoma deplancheanum', 'GDE'],
  ['Xanthostemon aurantiacus', 'XAU'],
];
const SITES = ['Site Nord', 'Site Sud', 'Site Est'];
const CLIENTS = ['Client A', 'Client B'];
const COLLECTEURS = ['Équipe 1', 'Équipe 2'];
const LIEUX_STOCKAGE = ['Chambre froide 1', 'Chambre froide 2'];
const DESTINATIONS = ['Chantier 1', 'Pépinière'];

const ENTETES_LISTES_LIGNE1 = [
  'Espèces (Genre / espèce)',
  'Code espèce (sigle SIRAS)',
  'Espèce - liste déroulante Stock (code - nom)',
  'Communes / sites de collecte',
  'Clients',
  'Collecteurs',
  'Lieux de stockage',
  'Chantiers / destinations',
];

const ENTETES_STOCK = [
  'Code espèce',
  'Numéro de lot',
  'Identifiant complet',
  'Espèce',
  'Date de réception',
  'Lieu de collecte',
  'Client',
  'Collecteur',
  'Masse brute (g)',
  'Masse triée (g)',
  'Masse triée restante\n (g)',
  'Date de comptage',
  'Nb de graines/g',
  'Date de mise en germination',
  'Taux de germination (%)',
  'Remarques',
  'Nb graines disponibles',
  'Pépinière / Ventes',
];
const ENTETES_SORTIES = [
  'Numéro de lot',
  'Date de sortie',
  'Poids fourni (g)',
  'Destination / Chantier',
  'Remarques',
  'Vérification stock',
  'Colonne1',
];

// Lots : lignes 2 à 11 (10 lots). `null` = case vide.
const LOTS = [
  // numero, espece, reception, lieu, client, collecteur, brute, triee, comptage, g/g, germination, taux, remarques
  [
    '265301',
    'Acacia spirorbis',
    46000,
    'Site Nord',
    'Client A',
    'Équipe 1',
    120.5,
    100.25,
    46010,
    85.5,
    46020,
    0.85,
    'RAS',
  ],
  [
    '265303',
    'Acacia simplex',
    46001,
    'Site Sud',
    'Client A',
    'Équipe 2',
    80,
    60,
    46011,
    120,
    null,
    null,
    'Rang 02 absent de la série',
  ],
  [
    '250101',
    'Alphitonia neocaledonica',
    46002,
    'Site Est',
    'Client B',
    'Équipe 1',
    50.2,
    40.1,
    null,
    null,
    null,
    null,
    null,
  ],
  [
    '250102',
    'Codia montana',
    46003,
    'Site Nord',
    'Client B',
    'Équipe 2',
    30,
    0,
    null,
    null,
    null,
    null,
    "Masse triée d'origine (fiche de réception) : 12.5 g",
  ],
  [
    '250103',
    'Gymnostoma deplancheanum',
    46004,
    'Site Sud',
    'Client A',
    'Équipe 1',
    45,
    0,
    null,
    null,
    null,
    null,
    'Eliminé - Graines parasitées',
  ],
  [
    '250104',
    'Xanthostemon aurantiacus',
    46005,
    'Site Est',
    'Client A',
    'Équipe 2',
    22,
    null,
    null,
    null,
    null,
    null,
    'Masse triée non saisie',
  ],
  [
    '250105',
    'Espèce inconnue',
    46006,
    'Site Nord',
    'Client B',
    'Équipe 1',
    15,
    10,
    null,
    null,
    null,
    null,
    'Espèce absente de la liste',
  ],
  [
    '250101',
    'Codia montana',
    46007,
    'Site Sud',
    'Client A',
    'Équipe 2',
    70,
    55.5,
    46012,
    200,
    46022,
    0.5,
    'Doublon volontaire du numéro 250101',
  ],
  [
    '252401',
    'Gymnostoma deplancheanum',
    46008,
    'Site Est',
    'Client B',
    'Équipe 1',
    90,
    75,
    46013,
    95,
    null,
    null,
    null,
  ],
  [
    '252402',
    'Xanthostemon aurantiacus',
    46009,
    'Site Nord',
    'Client A',
    'Équipe 2',
    110,
    99.99,
    46014,
    60,
    null,
    0.7,
    'Lot de fin de série',
  ],
];

// Sorties : lignes 2 à 5 (4 sorties).
const SORTIES = [
  ['265301', 46100, 20, 'Chantier 1', 'Semis du chantier'],
  ['250101', 46101, 15.5, 'Pépinière', null],
  ['265301', 46102, -10, 'Chantier 1', 'Rectification'],
  ['252401', 46103, 5, 'Pépinière', null],
];

const DERNIERE_LIGNE_STOCK = 40;
const DERNIERE_LIGNE_SORTIES = 40;
const DERNIERE_LIGNE_LISTES = 20;

// ---------------------------------------------------------------- formules (bornes adaptées au mini)
const fA = (r) =>
  `IF($D${r}="","",IFERROR(INDEX(Listes!$B$2:$B$${DERNIERE_LIGNE_LISTES},MATCH($D${r},Listes!$A$2:$A$${DERNIERE_LIGNE_LISTES},0)),""))`;
const fC = (r) => `IF(OR($B${r}="",$A${r}=""),"",$A${r}&"-"&$B${r})`;
const fK = (r) =>
  `IF($B${r}="","",$J${r}-SUMIFS(Sorties!$C$2:$C$${DERNIERE_LIGNE_SORTIES},Sorties!$A$2:$A$${DERNIERE_LIGNE_SORTIES},$B${r}))`;
const fQ = () =>
  'TabStock[[#This Row],[Masse triée restante\n (g)]]*TabStock[[#This Row],[Nb de graines/g]]';
const fR = (r) =>
  `IF($B${r}="","",IF(COUNTIFS(Sorties!$A$2:$A$${DERNIERE_LIGNE_SORTIES},$B${r})=0,"Aucune sortie enregistrée",COUNTIFS(Sorties!$A$2:$A$${DERNIERE_LIGNE_SORTIES},$B${r})&" sortie(s) - "&TEXT(SUMIFS(Sorties!$C$2:$C$${DERNIERE_LIGNE_SORTIES},Sorties!$A$2:$A$${DERNIERE_LIGNE_SORTIES},$B${r}),"0.00")&" g au total (détail : onglet Sorties)"))`;
const fF = (r) =>
  `IF($A${r}="","",IF(SUMIFS($C$2:$C${r},$A$2:$A${r},$A${r})<=IFERROR(INDEX(Stock!$J$2:$J$${DERNIERE_LIGNE_STOCK},MATCH($A${r},Stock!$B$2:$B$${DERNIERE_LIGNE_STOCK},0)),0),"OK","Dépassement de la masse triée disponible"))`;
const fListesC = (r) => `IF($A${r}="","",$B${r}&" - "&$A${r})`;

// ---------------------------------------------------------------- feuille Listes (sheet1.xml)
function feuilleListes() {
  const colonnes = 'ABCDEFGH';
  const lignes = [];
  lignes.push(
    ligne(
      1,
      '1:8',
      ENTETES_LISTES_LIGNE1.map((t, i) => texte(`${colonnes[i]}1`, t, S.entete)),
      ' ht="26.85" customHeight="1"',
    ),
  );
  const nbLignes = Math.max(
    ESPECES.length,
    SITES.length,
    CLIENTS.length,
    COLLECTEURS.length,
    LIEUX_STOCKAGE.length,
    DESTINATIONS.length,
  );
  for (let k = 0; k < nbLignes; k++) {
    const r = k + 2;
    const cellules = [];
    const esp = ESPECES[k];
    if (esp) {
      cellules.push(texte(`A${r}`, esp[0]), texte(`B${r}`, esp[1]));
      cellules.push(formuleTexte(`C${r}`, fListesC(r), `${esp[1]} - ${esp[0]}`));
    }
    const autres = [SITES, CLIENTS, COLLECTEURS, LIEUX_STOCKAGE, DESTINATIONS];
    autres.forEach((liste, j) => {
      const v = liste[k];
      if (v !== undefined) cellules.push(texte(`${'DEFGH'[j]}${r}`, v));
    });
    lignes.push(ligne(r, '1:8', cellules));
  }
  return (
    ENTETE_XML +
    RACINE_FEUILLE('0100') +
    `<dimension ref="A1:H${nbLignes + 1}"/>` +
    '<sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>' +
    '<sheetFormatPr baseColWidth="10" defaultColWidth="8.7109375" defaultRowHeight="15" x14ac:dyDescent="0.25"/>' +
    '<cols><col min="1" max="8" width="30" customWidth="1"/></cols>' +
    `<sheetData>${lignes.join('')}</sheetData>` +
    '<pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/>' +
    '</worksheet>'
  );
}

// ---------------------------------------------------------------- feuille Stock (sheet2.xml)
function lettre(i) {
  return String.fromCharCode(65 + i);
}

function feuilleStock() {
  const lignes = [];
  lignes.push(
    ligne(
      1,
      '1:18',
      ENTETES_STOCK.map((t, i) => texte(`${lettre(i)}1`, t, S.entete)),
      ' ht="43.5" customHeight="1"',
    ),
  );
  const codeDe = new Map(ESPECES);
  for (let r = 2; r <= DERNIERE_LIGNE_STOCK; r++) {
    const lot = LOTS[r - 2];
    if (lot) {
      const [
        numero,
        espece,
        reception,
        lieu,
        client,
        collecteur,
        brute,
        triee,
        comptage,
        gg,
        germ,
        taux,
        remarques,
      ] = lot;
      const code = codeDe.get(espece) ?? '';
      const restante = triee === null ? 0 : triee;
      const sorties = SORTIES.filter((s) => s[0] === numero);
      const totalSorties = sorties.reduce((a, s) => a + s[2], 0);
      const cellules = [
        formuleTexte(`A${r}`, fA(r), code, S.defaut),
        texte(`B${r}`, numero, S.texte),
        formuleTexte(`C${r}`, fC(r), code === '' ? '' : `${code}-${numero}`),
        texte(`D${r}`, espece),
        nombre(`E${r}`, reception, S.date),
        texte(`F${r}`, lieu),
        texte(`G${r}`, client),
        texte(`H${r}`, collecteur),
        brute === null ? vide(`I${r}`, S.decimal) : nombre(`I${r}`, brute, S.decimal),
        triee === null ? vide(`J${r}`, S.decimal) : nombre(`J${r}`, triee, S.decimal),
        formuleNombre(`K${r}`, fK(r), restante - totalSorties, S.decimal),
        comptage === null ? vide(`L${r}`, S.date) : nombre(`L${r}`, comptage, S.date),
        gg === null ? vide(`M${r}`, S.decimal) : nombre(`M${r}`, gg, S.decimal),
        germ === null ? vide(`N${r}`, S.date) : nombre(`N${r}`, germ, S.date),
        taux === null ? vide(`O${r}`, S.pourcent) : nombre(`O${r}`, taux, S.pourcent),
        remarques === null ? vide(`P${r}`) : texte(`P${r}`, remarques),
        formuleNombre(`Q${r}`, fQ(), (restante - totalSorties) * (gg ?? 0), S.decimal),
        formuleTexte(
          `R${r}`,
          fR(r),
          sorties.length === 0
            ? 'Aucune sortie enregistrée'
            : `${sorties.length} sortie(s) - ${totalSorties.toFixed(2)} g au total (détail : onglet Sorties)`,
        ),
      ];
      lignes.push(ligne(r, '1:18', cellules));
    } else {
      // Ligne préformatée vide, comme les lignes 2803 et suivantes du vrai classeur.
      const cellules = [
        formuleTexte(`A${r}`, fA(r), ''),
        vide(`B${r}`, S.texte),
        formuleTexte(`C${r}`, fC(r), ''),
        vide(`D${r}`),
        vide(`E${r}`, S.date),
        vide(`F${r}`),
        vide(`G${r}`),
        vide(`H${r}`),
        vide(`I${r}`, S.decimal),
        vide(`J${r}`, S.decimal),
        formuleTexte(`K${r}`, fK(r), '', S.decimal),
        vide(`L${r}`, S.date),
        vide(`M${r}`, S.decimal),
        vide(`N${r}`, S.date),
        vide(`O${r}`, S.pourcent),
        vide(`P${r}`),
        formuleErreur(`Q${r}`, fQ(), S.decimal),
        formuleTexte(`R${r}`, fR(r), ''),
      ];
      lignes.push(ligne(r, '1:18', cellules));
    }
  }
  return (
    ENTETE_XML +
    RACINE_FEUILLE('0200') +
    `<dimension ref="A1:R${DERNIERE_LIGNE_STOCK}"/>` +
    '<sheetViews><sheetView showGridLines="0" tabSelected="1" zoomScale="80" zoomScaleNormal="80" workbookViewId="0"><pane xSplit="4" ySplit="1" topLeftCell="E2" activePane="bottomRight" state="frozen"/><selection pane="topRight" activeCell="E1" sqref="E1"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/><selection pane="bottomRight" activeCell="E2" sqref="E2"/></sheetView></sheetViews>' +
    '<sheetFormatPr baseColWidth="10" defaultColWidth="8.7109375" defaultRowHeight="15" x14ac:dyDescent="0.25"/>' +
    '<cols><col min="1" max="1" width="9.42578125" customWidth="1"/><col min="2" max="2" width="14.140625" customWidth="1"/><col min="3" max="3" width="20" customWidth="1"/><col min="4" max="4" width="37.140625" customWidth="1"/><col min="5" max="18" width="16" customWidth="1"/></cols>' +
    `<sheetData>${lignes.join('')}</sheetData>` +
    `<conditionalFormatting sqref="A2:R${DERNIERE_LIGNE_STOCK}"><cfRule type="expression" dxfId="0" priority="1"><formula>AND($B2&lt;&gt;"",$K2&lt;0)</formula></cfRule></conditionalFormatting>` +
    `<dataValidations count="1"><dataValidation type="date" allowBlank="1" sqref="E2:E${DERNIERE_LIGNE_STOCK}"><formula1>DATE(2000,1,1)</formula1><formula2>DATE(2099,12,31)</formula2></dataValidation></dataValidations>` +
    '<pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/>' +
    '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>' +
    '<extLst><ext uri="{CCE6A557-97BC-4b89-ADB6-D9C93CAAB3DF}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main">' +
    '<x14:dataValidations count="1" xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">' +
    `<x14:dataValidation type="list" allowBlank="1" xr:uid="{00000000-0002-0000-0200-000000000000}"><x14:formula1><xm:f>Listes!$A$2:$A$${DERNIERE_LIGNE_LISTES}</xm:f></x14:formula1><x14:formula2><xm:f>0</xm:f></x14:formula2><xm:sqref>D2:D${DERNIERE_LIGNE_STOCK}</xm:sqref></x14:dataValidation>` +
    '</x14:dataValidations></ext></extLst>' +
    '</worksheet>'
  );
}

// ---------------------------------------------------------------- feuille Sorties (sheet3.xml)
function feuilleSorties() {
  const lignes = [];
  lignes.push(
    ligne(
      1,
      '1:9',
      ENTETES_SORTIES.map((t, i) => texte(`${lettre(i)}1`, t, i < 6 ? S.entete : S.defaut)),
      ' ht="30" customHeight="1"',
    ),
  );
  for (let r = 2; r <= DERNIERE_LIGNE_SORTIES; r++) {
    const s = SORTIES[r - 2];
    if (s) {
      const [numero, date, poids, destination, remarques] = s;
      const nbAvant = SORTIES.slice(0, r - 1)
        .filter((x) => x[0] === numero)
        .reduce((a, x) => a + x[2], 0);
      const lot = LOTS.find((l) => l[0] === numero);
      const disponible = lot?.[7] ?? 0;
      lignes.push(
        ligne(r, '1:6', [
          texte(`A${r}`, numero, S.texte),
          nombre(`B${r}`, date, S.date),
          nombre(`C${r}`, poids, S.decimal),
          texte(`D${r}`, destination),
          remarques === null ? vide(`E${r}`) : texte(`E${r}`, remarques),
          formuleTexte(
            `F${r}`,
            fF(r),
            nbAvant <= disponible ? 'OK' : 'Dépassement de la masse triée disponible',
          ),
        ]),
      );
    } else {
      lignes.push(
        ligne(r, '1:6', [
          vide(`A${r}`, S.texte),
          vide(`B${r}`, S.date),
          vide(`C${r}`, S.decimal),
          vide(`D${r}`),
          vide(`E${r}`),
          formuleTexte(`F${r}`, fF(r), ''),
        ]),
      );
    }
  }
  return (
    ENTETE_XML +
    RACINE_FEUILLE('0300') +
    `<dimension ref="A1:G${DERNIERE_LIGNE_SORTIES}"/>` +
    '<sheetViews><sheetView showGridLines="0" zoomScaleNormal="100" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>' +
    '<sheetFormatPr baseColWidth="10" defaultColWidth="8.7109375" defaultRowHeight="15" x14ac:dyDescent="0.25"/>' +
    '<cols><col min="1" max="2" width="14" customWidth="1"/><col min="3" max="3" width="16" customWidth="1"/><col min="4" max="4" width="26" customWidth="1"/><col min="5" max="6" width="30" customWidth="1"/></cols>' +
    `<sheetData>${lignes.join('')}</sheetData>` +
    `<conditionalFormatting sqref="F2:F${DERNIERE_LIGNE_SORTIES}"><cfRule type="expression" dxfId="0" priority="2"><formula>AND($A2&lt;&gt;"",$F2&lt;&gt;"OK",$F2&lt;&gt;"")</formula></cfRule></conditionalFormatting>` +
    `<dataValidations count="2"><dataValidation type="date" allowBlank="1" sqref="B2:B${DERNIERE_LIGNE_SORTIES}"><formula1>DATE(2000,1,1)</formula1><formula2>DATE(2099,12,31)</formula2></dataValidation><dataValidation type="decimal" operator="greaterThan" allowBlank="1" errorTitle="Valeur invalide" error="Le poids fourni doit être un nombre positif." sqref="C2:C${DERNIERE_LIGNE_SORTIES}"><formula1>0</formula1><formula2>0</formula2></dataValidation></dataValidations>` +
    '<pageMargins left="0.75" right="0.75" top="1" bottom="1" header="0.5" footer="0.5"/>' +
    '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>' +
    '<extLst><ext uri="{CCE6A557-97BC-4b89-ADB6-D9C93CAAB3DF}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main">' +
    '<x14:dataValidations count="1" xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">' +
    `<x14:dataValidation type="list" allowBlank="1" xr:uid="{00000000-0002-0000-0300-000001000000}"><x14:formula1><xm:f>Listes!$H$2:$H$${DERNIERE_LIGNE_LISTES}</xm:f></x14:formula1><x14:formula2><xm:f>0</xm:f></x14:formula2><xm:sqref>D2:D${DERNIERE_LIGNE_SORTIES}</xm:sqref></x14:dataValidation>` +
    '</x14:dataValidations></ext></extLst>' +
    '</worksheet>'
  );
}

// ---------------------------------------------------------------- tableaux
const NS_TABLE =
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"' +
  ' xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="xr xr3"' +
  ' xmlns:xr="http://schemas.microsoft.com/office/spreadsheetml/2014/revision"' +
  ' xmlns:xr3="http://schemas.microsoft.com/office/spreadsheetml/2016/revision3"';

// Encodage OOXML du nom de colonne : le saut de ligne devient _x000a_.
const nomOoxml = (nom) => escAttr(nom).replace(/\n/g, '_x000a_');

function tableStock() {
  const cols = ENTETES_STOCK.map((nom, i) => {
    const attrs = `id="${i + 1}" name="${nomOoxml(nom)}"`;
    if (i === 16) {
      return `<tableColumn ${attrs}><calculatedColumnFormula>TabStock[[#This Row],[Masse triée restante&#10; (g)]]*TabStock[[#This Row],[Nb de graines/g]]</calculatedColumnFormula></tableColumn>`;
    }
    return `<tableColumn ${attrs}/>`;
  }).join('');
  return (
    ENTETE_XML +
    `<table ${NS_TABLE} id="2" xr:uid="{00000000-000C-0000-FFFF-FFFF00000000}" name="TabStock" displayName="TabStock" ref="A1:R${DERNIERE_LIGNE_STOCK}" totalsRowShown="0">` +
    `<autoFilter ref="A1:R${DERNIERE_LIGNE_STOCK}" xr:uid="{00000000-0009-0000-0100-000002000000}"/>` +
    `<tableColumns count="18">${cols}</tableColumns>` +
    '<tableStyleInfo showFirstColumn="0" showLastColumn="0" showRowStripes="0" showColumnStripes="0"/></table>'
  );
}

function tableSorties() {
  const cols = ENTETES_SORTIES.map(
    (nom, i) => `<tableColumn id="${i + 1}" name="${nomOoxml(nom)}"/>`,
  ).join('');
  return (
    ENTETE_XML +
    `<table ${NS_TABLE} id="1" xr:uid="{00000000-000C-0000-FFFF-FFFF01000000}" name="TabSorties" displayName="TabSorties" ref="A1:G${DERNIERE_LIGNE_SORTIES}" totalsRowShown="0">` +
    `<autoFilter ref="A1:G${DERNIERE_LIGNE_SORTIES}" xr:uid="{00000000-0009-0000-0100-000001000000}"/>` +
    `<tableColumns count="7">${cols}</tableColumns>` +
    '<tableStyleInfo showFirstColumn="0" showLastColumn="0" showRowStripes="0" showColumnStripes="0"/></table>'
  );
}

// ---------------------------------------------------------------- calcChain
function calcChain() {
  const c = [];
  for (let r = 2; r <= ESPECES.length + 1; r++) c.push(`<c r="C${r}" i="1"/>`);
  for (let r = 2; r <= DERNIERE_LIGNE_STOCK; r++) {
    for (const col of ['A', 'C', 'K', 'Q', 'R']) c.push(`<c r="${col}${r}" i="2"/>`);
  }
  for (let r = 2; r <= DERNIERE_LIGNE_SORTIES; r++) c.push(`<c r="F${r}" i="3"/>`);
  return (
    ENTETE_XML +
    `<calcChain xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${c.join('')}</calcChain>`
  );
}

// ---------------------------------------------------------------- styles minimaux
const STYLES =
  ENTETE_XML +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="6">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '<dxfs count="1"><dxf><font><color rgb="FF9C0006"/></font><fill><patternFill><bgColor rgb="FFFFC7CE"/></patternFill></fill></dxf></dxfs>' +
  '</styleSheet>';

// ---------------------------------------------------------------- assemblage
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';

function assembler() {
  // Les feuilles d'abord : elles alimentent les chaînes partagées.
  const sheet1 = feuilleListes();
  const sheet2 = feuilleStock();
  const sheet3 = feuilleSorties();

  const sharedStrings =
    ENTETE_XML +
    `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${chaines.length}" uniqueCount="${chaines.length}">` +
    chaines
      .map((t) => `<si><t${/^\s|\s$|\n/.test(t) ? ' xml:space="preserve"' : ''}>${esc(t)}</t></si>`)
      .join('') +
    '</sst>';

  const contentTypes =
    ENTETE_XML +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
    '<Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>' +
    '<Override PartName="/xl/tables/table2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>' +
    '<Override PartName="/xl/calcChain.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.calcChain+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const racineRels =
    ENTETE_XML +
    `<Relationships xmlns="${NS_REL}">` +
    `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/>` +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    `<Relationship Id="rId3" Type="${REL}/extended-properties" Target="docProps/app.xml"/>` +
    '</Relationships>';

  // Numérotation volontairement différente du vrai classeur : Listes = sheet1, Stock = sheet2, Sorties = sheet3,
  // avec des r:id qui ne suivent pas l'ordre des onglets.
  const workbook =
    ENTETE_XML +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<workbookPr/>' +
    '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="15000" tabRatio="500" activeTab="1"/></bookViews>' +
    '<sheets><sheet name="Listes" sheetId="1" r:id="rId4"/><sheet name="Stock" sheetId="2" r:id="rId5"/><sheet name="Sorties" sheetId="3" r:id="rId6"/></sheets>' +
    '<calcPr calcId="191029"/>' +
    '</workbook>';

  const workbookRels =
    ENTETE_XML +
    `<Relationships xmlns="${NS_REL}">` +
    `<Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/>` +
    `<Relationship Id="rId2" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/>` +
    `<Relationship Id="rId3" Type="${REL}/calcChain" Target="calcChain.xml"/>` +
    `<Relationship Id="rId4" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/>` +
    `<Relationship Id="rId5" Type="${REL}/worksheet" Target="worksheets/sheet2.xml"/>` +
    `<Relationship Id="rId6" Type="${REL}/worksheet" Target="worksheets/sheet3.xml"/>` +
    '</Relationships>';

  const relsFeuille = (table) =>
    ENTETE_XML +
    `<Relationships xmlns="${NS_REL}"><Relationship Id="rId1" Type="${REL}/table" Target="../tables/${table}"/></Relationships>`;

  const app =
    ENTETE_XML +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application><AppVersion>16.0300</AppVersion></Properties>';
  const core =
    ENTETE_XML +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    '<dc:title>Mini-classeur de test SIRAS</dc:title><dc:creator>Fixture synthétique</dc:creator>' +
    '<dcterms:created xsi:type="dcterms:W3CDTF">2026-01-01T00:00:00Z</dcterms:created>' +
    '<dcterms:modified xsi:type="dcterms:W3CDTF">2026-01-01T00:00:00Z</dcterms:modified></cp:coreProperties>';

  // Ordre fixe des entrées.
  return [
    ['[Content_Types].xml', contentTypes],
    ['_rels/.rels', racineRels],
    ['docProps/app.xml', app],
    ['docProps/core.xml', core],
    ['xl/workbook.xml', workbook],
    ['xl/_rels/workbook.xml.rels', workbookRels],
    ['xl/styles.xml', STYLES],
    ['xl/sharedStrings.xml', sharedStrings],
    ['xl/worksheets/sheet1.xml', sheet1],
    ['xl/worksheets/sheet2.xml', sheet2],
    ['xl/worksheets/_rels/sheet2.xml.rels', relsFeuille('table1.xml')],
    ['xl/worksheets/sheet3.xml', sheet3],
    ['xl/worksheets/_rels/sheet3.xml.rels', relsFeuille('table2.xml')],
    ['xl/tables/table1.xml', tableStock()],
    ['xl/tables/table2.xml', tableSorties()],
    ['xl/calcChain.xml', calcChain()],
  ];
}

const zip = new JSZip();
for (const [chemin, contenu] of assembler()) {
  zip.file(chemin, contenu, { date: DATE_FIXE, createFolders: false });
}
const octets = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 },
  platform: 'DOS',
});
mkdirSync(dirname(sortie), { recursive: true });
writeFileSync(sortie, octets);
console.log(`Mini-classeur écrit : ${sortie} (${octets.length} octets)`);
