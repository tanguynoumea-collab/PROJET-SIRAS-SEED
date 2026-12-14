// Fonctions de la réception, des gestes et des sorties permises selon les capacités de la plateforme et l'état de la base (D-12).
// Base en repli : lecture seule, enregistrement et saisie refusés (D-02 phase 04.1).
// Pur : une information manquante ou inconnue donne toujours « refusé », jamais l'état permissif.
import { MESSAGE_BASE_EN_REPLI } from '../base/erreurs';
import type { Plateforme } from '../plateforme/types';
import type { EtatBase } from './baseStore';
import { RAISON_BASE } from './messages';

export interface Permission {
  permis: boolean;
  raison: string | null;
}

export interface Disponibilites {
  ajoutPhoto: Permission;
  lecture: Permission;
  enregistrement: Permission;
  saisieManuelle: Permission;
  niveauComplexe: Permission;
}

const OUI: Permission = { permis: true, raison: null };
const non = (raison: string): Permission => ({ permis: false, raison });

const RAISON_DB = 'La file ne peut pas être conservée : le stockage de l’app est indisponible.';
const RAISON_ASSETS =
  'Votre espace est en lecture seule : les photos et le classeur ne peuvent pas être enregistrés.';

export function calculerDisponibilites(p: {
  capacites: Plateforme['capacites'];
  limitesSample: Plateforme['limitesSample'];
  statutBase: EtatBase['statut'];
  baseEnRepli: boolean;
}): Disponibilites {
  const dispo = (nom: keyof Plateforme['capacites']): boolean =>
    p.capacites[nom]?.statut === 'disponible';
  const db = dispo('db');
  const assets = dispo('assets');
  const sample = dispo('sample');
  const base = p.statutBase === 'pret';

  const imagesMax = p.limitesSample?.imagesMax ?? null;

  // Ordre des raisons : la plus fondamentale d'abord.
  const ajoutPhoto = !db ? non(RAISON_DB) : !assets ? non(RAISON_ASSETS) : OUI;

  const enregistrement = !db
    ? non(RAISON_DB)
    : !assets
      ? non(RAISON_ASSETS)
      : !base
        ? non(RAISON_BASE)
        : p.baseEnRepli
          ? non(MESSAGE_BASE_EN_REPLI)
          : OUI;

  const saisieManuelle = enregistrement;

  let lecture: Permission;
  if (!db) lecture = non(RAISON_DB);
  else if (!assets) lecture = non(RAISON_ASSETS);
  else if (!base) lecture = non(RAISON_BASE);
  else if (!sample) {
    const detail = p.capacites.sample?.detail;
    lecture = non(
      `La lecture par Claude n'est pas disponible : ${detail ?? 'la capacité de lecture est absente.'}`,
    );
  } else if (imagesMax === null || imagesMax < 1) {
    lecture = non("La lecture d'images n'est pas disponible.");
  } else lecture = OUI;

  let niveauComplexe: Permission;
  if (p.limitesSample === null) {
    niveauComplexe = non(
      'Le niveau de lecture ne peut pas être choisi : la lecture est indisponible.',
    );
  } else if (
    p.limitesSample.modelTiers === null ||
    p.limitesSample.modelTiers.includes('complex')
  ) {
    niveauComplexe = OUI;
  } else {
    niveauComplexe = non("Le niveau « complexe » n'est pas proposé par claude.ai pour ce compte.");
  }

  return { ajoutPhoto, lecture, enregistrement, saisieManuelle, niveauComplexe };
}
