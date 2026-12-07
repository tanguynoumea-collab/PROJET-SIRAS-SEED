// Texte du prompt de lecture d'une fiche. Aucune liste d'espèces : le rapprochement est local.
import { NOMS_CHAMPS_PAPIER, type NomBandeau } from './gabarit';

const DESCRIPTION: Readonly<Record<NomBandeau, string>> = {
  gauche: 'colonne de gauche (espèce, numéro de lot, date de réception, remarques)',
  droite:
    'colonne de droite (client, commune et site, collecteur, masse brute, nombre de sacs, masse triée)',
  qualite: 'bandeau qualité (comptage, germination, lieu de stockage)',
  haut: 'moitié haute de la fiche (identification, client, collecte, masses, remarques)',
  page: 'page entière, pour recouper',
};

export function construirePrompt(bandeaux: readonly NomBandeau[]): string {
  const images = bandeaux.map((b, i) => `${i + 1} = ${DESCRIPTION[b]}`).join(' ; ');
  const ordre = bandeaux.length === 1 ? `Image : ${images}.` : `Images, dans l'ordre : ${images}.`;
  return [
    `Tu lis les images d'UNE fiche d'identification de lot de graines (modèle CANVA1), remplie à la main.`,
    ordre,
    `Recopie, ne corrige pas. Réponds par UN SEUL objet JSON, sans autre texte :`,
    `{ "fiche_lisible": boolean,`,
    `  "champs": { "<nom>": { "brut": string|null, "valeur": string|null, "confiance": "sur"|"a_verifier"|"illisible" } } }`,
    `Noms de champs : ${NOMS_CHAMPS_PAPIER.join(', ')}.`,
    `- "brut" = ce qui est écrit, caractère par caractère. "valeur" = ta lecture normalisée : dates JJ/MM/AAAA, nombres avec point décimal, sans unité ; pour *_unite, "kg" ou "g" selon la case cochée, sinon null.`,
    `- numero_lot : les 2 chiffres IMPRIMÉS devant les cases du numéro sont l'année sur 2 chiffres (par exemple 26 _ _ _ _, ou 27 _ _ _ _ sur une fiche réimprimée) ; ce n'est pas une écriture. Rends les 4 chiffres écrits à la main dans les cases (exemple "4903"). Si aucun chiffre n'est écrit dans les cases : "brut": null, "valeur": null, ne rends jamais l'année imprimée seule.`,
    `- Une case vide ou illisible : "brut": null, "valeur": null, "confiance": "illisible". Ne devine JAMAIS.`,
    `- "a_verifier" dès qu'un caractère est ambigu (0/O, 1/I, 5/S) ou qu'une case kg/g n'est pas nette.`,
    `- Si la photo n'est pas une fiche CANVA1 ou est inutilisable : "fiche_lisible": false et "champs": {}.`,
  ].join('\n');
}
