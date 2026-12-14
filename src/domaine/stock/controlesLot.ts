// Contrôles d'un lot du format v2 : anomalies à montrer sur la fiche.
import { analyserNumeroLot } from '../lot/numeroLot';
import type { ListesV2 } from '../modele/typesV2';
import { normaliserTexte } from '../recherche/normaliser';
import { verifierIdentifiant } from './identifiant';
import type { LotCalcule } from './vueLots';

export interface ControleLot {
  code: string;
  libelle: string;
  detail: string;
}

const nombre = (n: number): string =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(n);

export function controlesLot(lc: LotCalcule, listes: ListesV2): ControleLot[] {
  const { lot } = lc;
  const sortie: ControleLot[] = [];

  if (lc.identifiantEnDouble) {
    sortie.push({
      code: 'identifiant_double',
      libelle: 'Identifiant en double',
      detail: `Plusieurs lots portent l'identifiant ${lot.identifiant} : aucun mouvement ne peut y être rattaché.`,
    });
  }
  const verif = verifierIdentifiant(lot.identifiant);
  if (!verif.valide) {
    sortie.push({
      code: 'identifiant_invalide',
      libelle: 'Identifiant invalide',
      detail: `L'identifiant ${lot.identifiant} ne peut pas servir de référence (${verif.raison}).`,
    });
  }
  if (lot.numeroLot !== null && analyserNumeroLot(lot.numeroLot) === null) {
    sortie.push({
      code: 'numero_hors_format',
      libelle: 'Numéro hors format',
      detail: `Le numéro « ${lot.numeroLot} » ne suit pas le format AASSII.`,
    });
  }
  if (lot.espece === null || lot.espece === '') {
    sortie.push({
      code: 'espece_absente',
      libelle: 'Espèce absente',
      detail: "Aucune espèce n'est renseignée.",
    });
  } else {
    const connues = new Set(listes.especes.map((e) => normaliserTexte(e.espece)));
    if (!connues.has(normaliserTexte(lot.espece))) {
      sortie.push({
        code: 'espece_hors_liste',
        libelle: 'Espèce hors liste',
        detail: `« ${lot.espece} » n'est pas dans l'onglet Espèces.`,
      });
    }
  }
  if (lot.commune !== null && lot.commune !== '') {
    const communes = new Set(listes.communes.map(normaliserTexte));
    if (!communes.has(normaliserTexte(lot.commune))) {
      sortie.push({
        code: 'commune_hors_liste',
        libelle: 'Commune hors liste',
        detail: `« ${lot.commune} » n'est pas dans l'onglet Listes.`,
      });
    }
  }
  if (lot.site !== null && lot.site !== '') {
    const sites = new Set(listes.sites.map((s) => normaliserTexte(s.site)));
    if (!sites.has(normaliserTexte(lot.site))) {
      sortie.push({
        code: 'site_hors_liste',
        libelle: 'Site hors liste',
        detail: `« ${lot.site} » n'est pas dans l'onglet Sites.`,
      });
    }
  }
  if (lc.restantG !== null && lc.restantG < 0) {
    sortie.push({
      code: 'restant_negatif',
      libelle: 'À vérifier : mouvements supérieurs à la masse triée',
      detail: `Restant calculé : ${nombre(lc.restantG)} g.`,
    });
  }
  if (lot.masseBruteG !== null && lot.masseTrieeG !== null && lot.masseTrieeG > lot.masseBruteG) {
    sortie.push({
      code: 'triee_superieure_brute',
      libelle: 'Masse brute inférieure à la masse triée',
      detail: `Masse brute ${nombre(lot.masseBruteG)} g, masse triée ${nombre(lot.masseTrieeG)} g.`,
    });
  }
  return sortie;
}
