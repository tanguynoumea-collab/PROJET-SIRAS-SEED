// Formulaire de la fiche espèce, sans DOM (D-06, D-07, D-15). Une saisie est acceptée telle
// quelle ou refusée avec son message : rien n'est arrondi ni corrigé en silence.
import { analyserPoids } from '../mouvements/masse';
import type { ValeurCellule } from '../modele/types';
import type { AttributsEspece } from '../modele/typesV2';
import { normaliserTexte } from '../recherche/normaliser';
import { nettoyerTexte } from '../xlsx/cellules';
import { ORDRE_ATTRIBUTS, libelleAttribut, texteAttribut } from './affichage';
import type { CleAttribut } from './attributs';
import {
  attributApres,
  estFormule,
  memeAttribut,
  type AttributEspece,
  type ChampModifie,
  type ModificationEspece,
} from './modification';

export interface ChampSaisi {
  texte: string;
  vider: boolean;
}
export type SaisieEspece = Readonly<Record<CleAttribut, ChampSaisi>>;

export interface Changement {
  cle: CleAttribut;
  libelle: string;
  avant: string;
  apres: string;
}

export interface ControleSaisie {
  erreurs: Partial<Record<CleAttribut, string>>;
  changements: Changement[];
  /** null : une erreur, ou aucun changement. */
  modification: ModificationEspece | null;
}

const LONGUEUR_MAX = 200;
const NOMBRE_MAX = 1_000_000_000;

const MESSAGE_EFFACE = 'Pour effacer cette valeur, utilisez Vider';
const MESSAGE_DUREE = 'Indiquez un nombre entier de mois, plus grand que 0.';
const MESSAGE_SEUIL =
  'Indiquez une masse en grammes plus grande que 0, avec deux décimales au plus.';
const MESSAGE_LONGUEUR = `${LONGUEUR_MAX} caractères au plus.`;
const MESSAGE_TROP_GRAND = 'Ce nombre est trop grand : 1 000 000 000 au plus.';

/** Ce que donne un champ touché : rien, une valeur à écrire, ou un refus. */
type Lecture = { valeur: ValeurCellule } | { erreur: string } | null;

function texteInitial(a: AttributEspece): string {
  if (a.etat !== 'renseigne') return '';
  return typeof a.valeur === 'number' ? String(a.valeur).replace('.', ',') : a.valeur;
}

export function saisieInitiale(a: AttributsEspece): SaisieEspece {
  const champ = (cle: CleAttribut): ChampSaisi => ({ texte: texteInitial(a[cle]), vider: false });
  return {
    famille: champ('famille'),
    port: champ('port'),
    endemisme: champ('endemisme'),
    milieu: champ('milieu'),
    typeGraine: champ('typeGraine'),
    dureeConservation: champ('dureeConservation'),
    seuilMinimal: champ('seuilMinimal'),
  };
}

/** « 1 000 » : espaces admises entre des groupes de trois chiffres seulement, puis retirées. */
function sansEspacesDeMilliers(t: string): string | null {
  if (!/[ \u00a0\u202f]/.test(t)) return t;
  if (!/^[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+(?:[.,][0-9]+)?$/.test(t)) return null;
  return t.replace(/[ \u00a0\u202f]/g, '');
}

function lireNombre(cle: 'dureeConservation' | 'seuilMinimal', saisi: string): Lecture {
  const duree = cle === 'dureeConservation';
  const refus = { erreur: duree ? MESSAGE_DUREE : MESSAGE_SEUIL };
  const t = sansEspacesDeMilliers(saisi);
  // La forme se vérifie avant `analyserPoids`, qui arrondirait une troisième décimale.
  const forme = duree ? /^[0-9]+$/ : /^[0-9]+(?:[.,][0-9]{1,2})?$/;
  if (t === null || !forme.test(t)) return refus;
  if (Number(t.replace(',', '.')) > NOMBRE_MAX) return { erreur: MESSAGE_TROP_GRAND };
  const n = duree ? Number(t) : analyserPoids(t);
  return n === null || n <= 0 ? refus : { valeur: { type: 'nombre', valeur: n } };
}

function lireChamp(cle: CleAttribut, origine: AttributEspece, champ: ChampSaisi): Lecture {
  // Un texte initial intact n'est jamais contrôlé : ce qui vient d'Excel reste admis.
  if (champ.texte.trim() === texteInitial(origine).trim()) return null;
  const nombre = cle === 'dureeConservation' || cle === 'seuilMinimal';
  const propre = (nombre ? champ.texte : nettoyerTexte(champ.texte)).trim();
  if (propre === '') {
    return origine.etat === 'renseigne' ? { erreur: MESSAGE_EFFACE } : null;
  }
  if (nombre) return lireNombre(cle, propre);
  if (propre.length > LONGUEUR_MAX) return { erreur: MESSAGE_LONGUEUR };
  return { valeur: { type: 'texte', valeur: propre } };
}

/** `undefined` : le champ ne change rien. */
function controlerChamp(
  cle: CleAttribut,
  origine: AttributEspece,
  champ: ChampSaisi,
): { modifie: ChampModifie } | { erreur: string } | undefined {
  if (estFormule(origine)) return undefined;
  if (champ.vider) {
    return origine.etat === 'non_renseigne'
      ? undefined
      : { modifie: { avant: origine, apres: null } };
  }
  const lu = lireChamp(cle, origine, champ);
  if (lu === null) return undefined;
  if ('erreur' in lu) return lu;
  if (memeAttribut(origine, attributApres(lu.valeur))) return undefined;
  return { modifie: { avant: origine, apres: lu.valeur } };
}

export function controlerSaisie(origine: AttributsEspece, s: SaisieEspece): ControleSaisie {
  const erreurs: ControleSaisie['erreurs'] = {};
  const changements: Changement[] = [];
  const champs: Partial<Record<CleAttribut, ChampModifie>> = {};

  for (const cle of ORDRE_ATTRIBUTS) {
    const controle = controlerChamp(cle, origine[cle], s[cle]);
    if (controle === undefined) continue;
    if ('erreur' in controle) {
      erreurs[cle] = controle.erreur;
      continue;
    }
    const { modifie } = controle;
    champs[cle] = modifie;
    changements.push({
      cle,
      libelle: libelleAttribut(cle, 'court'),
      avant: texteAttribut(cle, modifie.avant),
      apres: texteAttribut(cle, attributApres(modifie.apres)),
    });
  }

  const refuse = Object.keys(erreurs).length > 0 || changements.length === 0;
  const { ligne, code, espece } = origine;
  return {
    erreurs,
    changements,
    modification: refuse ? null : { ligne, code, espece, champs },
  };
}

/** Nouvelle origine : garde ce que l'utilisatrice a changé, met à jour le reste (D-10). */
export function rebaserSaisie(
  ancienne: AttributsEspece,
  nouvelle: AttributsEspece,
  s: SaisieEspece,
): SaisieEspece {
  const relue = { ...saisieInitiale(nouvelle) };
  for (const cle of ORDRE_ATTRIBUTS) {
    // Sans ce tri, un champ intact réécrirait l'ancienne valeur par-dessus la nouvelle.
    if (controlerChamp(cle, ancienne[cle], s[cle]) !== undefined) relue[cle] = s[cle];
  }
  return relue;
}

/** Valeurs déjà saisies ailleurs, pour éviter deux orthographes (16.6). */
export function propositions(attributs: readonly AttributsEspece[], cle: CleAttribut): string[] {
  const groupes = new Map<string, Map<string, number>>();
  for (const a of attributs) {
    const attribut: AttributEspece = a[cle];
    if (attribut.etat !== 'renseigne' || typeof attribut.valeur !== 'string') continue;
    const valeur = attribut.valeur.trim();
    const forme = normaliserTexte(valeur);
    if (forme === '') continue;
    const orthographes = groupes.get(forme) ?? new Map<string, number>();
    orthographes.set(valeur, (orthographes.get(valeur) ?? 0) + 1);
    groupes.set(forme, orthographes);
  }
  // Tri stable : à égalité, la première orthographe lue l'emporte.
  return [...groupes.values()]
    .flatMap((o) => [...o].sort((a, b) => b[1] - a[1]).slice(0, 1))
    .map(([valeur]) => valeur)
    .sort((a, b) => a.localeCompare(b, 'fr'));
}
