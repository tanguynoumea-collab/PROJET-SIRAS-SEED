// Agrégat des contrôles de réception : la même fonction sert la lecture par Claude et la saisie manuelle.
// Ne produit jamais de valeur pour les colonnes à formule (A, C, K, Q, R).
import { ENTETES_STOCK } from '../modele/colonnes';
import type { ValeurCellule } from '../modele/types';
import { analyserDateFiche, verifierDateReception, verifierDateSuivi } from './datesFiche';
import { analyserMasse, controlerMasses } from './masses';
import { controlerNumeroLot } from './numeroLotFiche';
import {
  preparerListe,
  rapprocher,
  rapprocherLieu,
  type ListePreparee,
  type ResultatRapprochement,
} from './rapprocher';
import type {
  ChampListe,
  ChampSaisie,
  ContexteControle,
  Probleme,
  ResultatControle,
  SaisieFiche,
} from './types';

export const NOMS_LISTE: Record<ChampListe, string> = {
  espece: "l'espèce",
  lieu: 'le lieu de collecte',
  client: 'le client',
  collecteur: 'le collecteur',
  commune: 'la commune',
  site: 'le site',
  lieuStockage: 'le lieu de stockage',
};

const texte = (saisie: SaisieFiche, champ: ChampSaisie): string => saisie.textes[champ] ?? '';
const rempli = (s: string): boolean => s.trim() !== '';

/** Taux de germination en fraction : « 85 % » et « 85 » valent 0,85 ; « 0,8 » sans % est à vérifier. */
export function analyserTaux(brut: string): { fraction: number | null; problemes: Probleme[] } {
  const t = brut.replace(/[\s\u00a0\u202f]/g, '');
  const avecPourcent = t.endsWith('%');
  const nombre = (avecPourcent ? t.slice(0, -1) : t).replace(',', '.');
  const champ = 'tauxGermination' as const;
  if (!/^[0-9]+(\.[0-9]+)?$/.test(nombre)) {
    return {
      fraction: null,
      problemes: [
        {
          champ,
          gravite: 'erreur',
          code: 'taux_illisible',
          message: `Le taux de germination « ${brut.trim()} » n'est pas lisible.`,
        },
      ],
    };
  }
  const n = Number(nombre);
  if (n > 100) {
    return {
      fraction: null,
      problemes: [
        {
          champ,
          gravite: 'erreur',
          code: 'taux_invalide',
          message: `Le taux de germination « ${brut.trim()} » dépasse 100 %.`,
        },
      ],
    };
  }
  if (!avecPourcent && n <= 1) {
    return {
      fraction: n,
      problemes: [
        {
          champ,
          gravite: 'avertissement',
          code: 'a_verifier',
          message: `Le taux « ${brut.trim()} » sans signe % est lu ${String(n).replace('.', ',')} (fraction) : à vérifier.`,
        },
      ],
    };
  }
  return { fraction: Number((n / 100).toFixed(4)), problemes: [] };
}

export function controlerFiche(saisie: SaisieFiche, contexte: ContexteControle): ResultatControle {
  const problemes: Probleme[] = [];
  const valeurs: Record<string, ValeurCellule> = {};

  // Réception
  let reception: number | null = null;
  const brutReception = texte(saisie, 'dateReception');
  if (!rempli(brutReception)) {
    problemes.push({
      champ: 'dateReception',
      gravite: 'erreur',
      code: 'date_reception_absente',
      message: 'La date de réception est obligatoire.',
    });
  } else {
    const r = analyserDateFiche(brutReception, 'dateReception');
    problemes.push(...r.problemes);
    reception = r.serie;
    if (reception !== null) {
      problemes.push(...verifierDateReception(reception, contexte.aujourdhui));
      valeurs[ENTETES_STOCK.dateReception] = { type: 'date', serie: reception };
    }
  }

  // Numéro de lot
  const num = controlerNumeroLot({
    texte: saisie.textes.numeroLot,
    origine: saisie.origineNumero,
    dateReception: reception,
    numerosBase: contexte.numerosBase,
    numerosFile: contexte.numerosFile,
  });
  problemes.push(...num.problemes);
  if (num.numero !== null) valeurs[ENTETES_STOCK.numeroLot] = { type: 'texte', valeur: num.numero };

  // Listes : espèce, lieu, client, collecteur
  const resoudre = (
    champ: ChampSaisie,
    liste: ChampListe,
    brut: string,
    r: ResultatRapprochement,
    libre: string,
    entete: string,
  ): void => {
    if (r.statut === 'exact' && r.valeur !== undefined) {
      valeurs[entete] = { type: 'texte', valeur: r.valeur };
      return;
    }
    if (saisie.horsListe.includes(liste)) {
      valeurs[entete] = { type: 'texte', valeur: libre };
      problemes.push({
        champ,
        gravite: 'avertissement',
        code: 'hors_liste',
        message: `« ${libre} » n'est pas dans la liste (${NOMS_LISTE[liste]}) : il sera écrit tel quel.`,
      });
      return;
    }
    if (r.statut === 'candidats') {
      const meilleur = r.candidats[0]!.valeur;
      problemes.push({
        champ,
        gravite: 'erreur',
        code: 'choisir_dans_liste',
        message: `Choisissez ${NOMS_LISTE[liste]} parmi les valeurs proches de « ${brut.trim()} », ou gardez votre texte.`,
        candidats: r.candidats.map((c) => c.valeur),
        action: { libelle: `Utiliser « ${meilleur} »`, valeur: meilleur },
      });
      return;
    }
    problemes.push({
      champ,
      gravite: 'erreur',
      code: 'hors_liste_a_confirmer',
      message: `« ${brut.trim()} » n'est dans aucune liste (${NOMS_LISTE[liste]}) : gardez votre texte pour le confirmer.`,
    });
  };

  const brutEspece = texte(saisie, 'espece');
  if (!rempli(brutEspece)) {
    problemes.push({
      champ: 'espece',
      gravite: 'erreur',
      code: 'espece_absente',
      message: "L'espèce est obligatoire.",
    });
  } else {
    const liste: ListePreparee = preparerListe(
      contexte.listes.especes.map((e) => ({ valeur: e.nomLatin, code: e.code })),
    );
    resoudre(
      'espece',
      'espece',
      brutEspece,
      rapprocher(brutEspece, liste),
      brutEspece.trim(),
      ENTETES_STOCK.espece,
    );
  }

  const commune = texte(saisie, 'commune');
  const site = texte(saisie, 'site');
  if (rempli(commune) || rempli(site)) {
    const lieu = rapprocherLieu(
      commune,
      site,
      preparerListe(contexte.listes.sites.map((valeur) => ({ valeur }))),
    );
    resoudre(
      'commune',
      'lieu',
      `${commune} ${site}`.trim(),
      lieu,
      lieu.texteLibre,
      ENTETES_STOCK.lieuCollecte,
    );
  }

  const simples: [ChampSaisie, ChampListe, string[], string][] = [
    ['client', 'client', contexte.listes.clients, ENTETES_STOCK.client],
    ['collecteur', 'collecteur', contexte.listes.collecteurs, ENTETES_STOCK.collecteur],
  ];
  for (const [champ, liste, source, entete] of simples) {
    const brut = texte(saisie, champ);
    if (!rempli(brut)) continue;
    const prepare = preparerListe(source.map((valeur) => ({ valeur })));
    resoudre(champ, liste, brut, rapprocher(brut, prepare), brut.trim(), entete);
  }

  // Masses
  const brute = analyserMasse(
    texte(saisie, 'masseBrute'),
    saisie.textes.masseBruteUnite,
    'masseBrute',
  );
  const triee = analyserMasse(
    texte(saisie, 'masseTriee'),
    saisie.textes.masseTrieeUnite,
    'masseTriee',
  );
  problemes.push(
    ...brute.problemes,
    ...triee.problemes,
    ...controlerMasses(brute.grammes, triee.grammes),
  );
  if (brute.grammes !== null)
    valeurs[ENTETES_STOCK.masseBrute] = { type: 'nombre', valeur: brute.grammes };
  if (triee.grammes !== null)
    valeurs[ENTETES_STOCK.masseTriee] = { type: 'nombre', valeur: triee.grammes };

  // Comptage
  const brutComptage = texte(saisie, 'dateComptage');
  if (rempli(brutComptage)) {
    const r = analyserDateFiche(brutComptage, 'dateComptage');
    problemes.push(...r.problemes);
    if (r.serie !== null) {
      problemes.push(...verifierDateSuivi('dateComptage', r.serie, reception, contexte.aujourdhui));
      valeurs[ENTETES_STOCK.dateComptage] = { type: 'date', serie: r.serie };
    }
  }
  const brutGpg = texte(saisie, 'grainesParGramme');
  if (rempli(brutGpg)) {
    const n = Number(brutGpg.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
    if (/^[0-9]+([.,][0-9]+)?$/.test(brutGpg.replace(/[\s\u00a0\u202f]/g, '')) && n > 0) {
      valeurs[ENTETES_STOCK.grainesParGramme] = { type: 'nombre', valeur: n };
    } else {
      problemes.push({
        champ: 'grainesParGramme',
        gravite: 'erreur',
        code: 'graines_par_gramme_invalide',
        message: `Le nombre de graines par gramme « ${brutGpg.trim()} » doit être un nombre supérieur à 0.`,
      });
    }
  }

  // Germination
  const brutGerm = texte(saisie, 'dateGermination');
  if (rempli(brutGerm)) {
    const r = analyserDateFiche(brutGerm, 'dateGermination');
    problemes.push(...r.problemes);
    if (r.serie !== null) {
      problemes.push(
        ...verifierDateSuivi('dateGermination', r.serie, reception, contexte.aujourdhui),
      );
      valeurs[ENTETES_STOCK.dateGermination] = { type: 'date', serie: r.serie };
    }
  }
  const brutTaux = texte(saisie, 'tauxGermination');
  if (rempli(brutTaux)) {
    const t = analyserTaux(brutTaux);
    problemes.push(...t.problemes);
    if (t.fraction !== null)
      valeurs[ENTETES_STOCK.tauxGermination] = { type: 'nombre', valeur: t.fraction };
  }

  // Remarques : texte brut, tel quel. Nombre de sacs et lieu de stockage n'ont pas de colonne (question 13).
  const remarques = texte(saisie, 'remarques');
  if (rempli(remarques)) valeurs[ENTETES_STOCK.remarques] = { type: 'texte', valeur: remarques };

  return {
    valeurs,
    problemes,
    pret: !problemes.some((p) => p.gravite === 'erreur'),
    numeroLot: num.numero,
    numeroPropose: num.numeroPropose,
  };
}
