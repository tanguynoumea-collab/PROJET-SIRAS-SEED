// Grille photo + champs de la validation : groupes, compteur, champs sûrs repliés, refus.
import { useState } from 'react';
import type { ReactNode } from 'react';
import type {
  ChampListe,
  ChampSaisie,
  Probleme,
  SaisieFiche,
} from '../../../domaine/controles/types';
import type { ResultatReception } from '../../../domaine/controles/controlerReception';
import { ZONES_FICHE } from '../../../domaine/fiche-papier/gabarit';
import { ZONE_DU_CHAMP } from '../../../domaine/fiche-papier/versSaisie';
import type { IndiceChamp } from '../../../domaine/fiche-papier/versSaisie';
import type { IssueEnregistrement } from '../../../base/enregistrerFiche';
import { EtiquetteLot } from '../../stock/EtiquetteLot';
import { ChampFiche } from '../ChampFiche';
import { PhotoZoom } from '../PhotoZoom';

export interface LigneChamp {
  champ: ChampSaisie;
  libelle: string;
  unite?: 'masseBruteUnite' | 'masseTrieeUnite';
  multiligne?: boolean;
  aide?: string;
}

interface GroupeChamps {
  titre: string;
  aide?: string;
  lignes: readonly LigneChamp[];
}

// D-15, DESIGN_PLAN §15.6 : groupes de la validation après le cycle 2.
export const GROUPES: readonly GroupeChamps[] = [
  {
    titre: 'Identification',
    lignes: [
      { champ: 'espece', libelle: 'Espèce' },
      { champ: 'numeroLot', libelle: 'N° de lot' },
      { champ: 'dateReception', libelle: 'Date de réception' },
    ],
  },
  {
    titre: 'Collecte',
    lignes: [
      { champ: 'commune', libelle: 'Commune' },
      { champ: 'site', libelle: 'Site' },
      { champ: 'collecteur', libelle: 'Collecteur' },
      { champ: 'client', libelle: 'Client' },
      { champ: 'nombreSacs', libelle: 'Nombre de sacs' },
      { champ: 'lieuStockage', libelle: 'Lieu de stockage' },
    ],
  },
  {
    titre: 'Masses',
    lignes: [
      { champ: 'masseBrute', libelle: 'Masse brute (g)', unite: 'masseBruteUnite' },
      {
        champ: 'masseTriee',
        libelle: 'Masse triée (g)',
        unite: 'masseTrieeUnite',
        aide: "Laissez vide si le lot n'est pas encore trié : il sera À trier.",
      },
    ],
  },
  {
    titre: 'Qualité',
    aide: 'Comptage et germination deviendront le premier test du lot.',
    lignes: [
      { champ: 'dateComptage', libelle: 'Date de comptage' },
      { champ: 'grainesParGramme', libelle: 'Graines par gramme' },
      { champ: 'dateGermination', libelle: 'Date de mise en germination' },
      { champ: 'tauxGermination', libelle: 'Taux de germination (%)' },
    ],
  },
  {
    titre: 'Remarques',
    lignes: [{ champ: 'remarques', libelle: 'Remarques', multiligne: true }],
  },
];

export const LISTE_DU_CHAMP: Partial<Record<ChampSaisie, ChampListe>> = {
  espece: 'espece',
  commune: 'commune',
  site: 'site',
  client: 'client',
  collecteur: 'collecteur',
  lieuStockage: 'lieuStockage',
};

type Refus = Extract<IssueEnregistrement, { type: 'refusee' }>;

interface Props {
  manuelle: boolean;
  sansLecture: boolean;
  saisie: SaisieFiche;
  controle: ResultatReception | null;
  indices: Partial<Record<ChampSaisie, IndiceChamp>> | undefined;
  problemesFiche: Probleme[];
  problemesDe: (l: LigneChamp) => Probleme[];
  douteux: (l: LigneChamp) => boolean;
  nbDouteux: number;
  nbSurs: number;
  photoId: string | null;
  champActif: ChampSaisie | null;
  onCadrer: (c: ChampSaisie) => void;
  refus: Refus | null;
  verrouillee: boolean;
  onChangerTexte: (champ: ChampSaisie, valeur: string) => void;
  onGarderTexte: (champ: ChampSaisie) => void;
  onUtiliserNumero: (numero: string) => void;
  children?: ReactNode;
}

const plein = (v: string | undefined): v is string => v != null && v.trim() !== '';

export function ChampsValidation(p: Props) {
  const [photoOuverte, setPhotoOuverte] = useState(true);
  const { saisie, controle, indices, refus } = p;
  const textes = saisie.textes;

  const rendreChamp = (l: LigneChamp): ReactNode => {
    const liste = LISTE_DU_CHAMP[l.champ];
    const note =
      l.aide ??
      (l.champ === 'numeroLot' && (textes.numeroLot ?? '') === '' && controle?.numeroPropose != null
        ? `Numéro proposé : ${controle.numeroPropose}`
        : undefined);
    return (
      <ChampFiche
        key={l.champ}
        champ={l.champ}
        libelle={l.libelle}
        valeur={textes[l.champ] ?? ''}
        {...(indices?.[l.champ] !== undefined ? { indice: indices[l.champ] } : {})}
        problemes={p.problemesDe(l)}
        horsListe={liste !== undefined && saisie.horsListe.includes(liste)}
        {...(l.multiligne === true ? { multiligne: true } : {})}
        {...(note !== undefined ? { note } : {})}
        alerte={refus !== null}
        desactive={p.verrouillee}
        {...(l.unite !== undefined
          ? {
              unite: {
                valeur: textes[l.unite],
                onChange: (u: 'kg' | 'g') => p.onChangerTexte(l.unite as ChampSaisie, u),
              },
            }
          : {})}
        onChange={(v) => p.onChangerTexte(l.champ, v)}
        {...(liste !== undefined ? { onGarderTexte: () => p.onGarderTexte(l.champ) } : {})}
        onCadrer={p.onCadrer}
      />
    );
  };

  const groupesDe = (garder: (l: LigneChamp) => boolean): ReactNode =>
    GROUPES.map((g) => {
      const lignes = g.lignes.filter(garder);
      if (lignes.length === 0) return null;
      return (
        <div className="validation-groupe" key={g.titre}>
          <h3>{g.titre}</h3>
          {g.aide !== undefined ? <p className="doux validation-aide">{g.aide}</p> : null}
          {lignes.map(rendreChamp)}
        </div>
      );
    });

  const masseTrieeVide = !plein(textes.masseTriee);
  const lieuEtiquette = [textes.commune, textes.site].filter(plein).join(' · ') || null;
  const masseEtiquette = plein(textes.masseTriee)
    ? `${textes.masseTriee} ${textes.masseTrieeUnite ?? ''}`.trim()
    : null;
  // Sans masse triée, la masse brute rejoint la ligne de lieu et de date (maquette cycle 2, écran 4).
  const brutEtiquette = plein(textes.masseBrute)
    ? `${textes.masseBrute} ${textes.masseBruteUnite ?? ''}`.trim() + ' brut'
    : null;
  const dateEtiquette =
    [
      plein(textes.dateReception) ? textes.dateReception : null,
      masseTrieeVide ? brutEtiquette : null,
    ]
      .filter((v) => v !== null)
      .join(' · ') || null;

  return (
    <div className="validation-grille">
      {!p.manuelle ? (
        <div className="validation-photo">
          <button
            type="button"
            className="btn-secondaire validation-bascule-photo"
            aria-expanded={photoOuverte}
            onClick={() => setPhotoOuverte((v) => !v)}
          >
            {photoOuverte ? 'Masquer la photo' : 'Afficher la photo'}
          </button>
          {photoOuverte ? (
            <PhotoZoom
              src={p.photoId !== null ? '/_blob/' + p.photoId : null}
              cadre={p.champActif !== null ? ZONES_FICHE[ZONE_DU_CHAMP[p.champActif]] : null}
              alt="Photo de la fiche de réception"
            />
          ) : null}
        </div>
      ) : null}

      <div className="validation-champs">
        <EtiquetteLot
          code={null}
          numeroGroupe={controle?.numeroLot ?? controle?.numeroPropose ?? textes.numeroLot ?? ''}
          espece={textes.espece != null && textes.espece !== '' ? textes.espece : null}
          site={lieuEtiquette}
          dateReception={dateEtiquette}
          masseTriee={masseEtiquette}
          tampon={masseTrieeVide ? 'À TRIER' : null}
          famille="a_trier"
          variante="fantome"
        />

        {p.problemesFiche.map((pb) => (
          <p key={pb.code + pb.message} className="champ-message-erreur">
            {pb.message}
          </p>
        ))}

        {p.nbDouteux > 0 ? (
          <p className="validation-compteur">
            <strong>
              {p.nbDouteux} {p.nbDouteux > 1 ? 'champs' : 'champ'} à vérifier
            </strong>
          </p>
        ) : null}

        {p.sansLecture ? (
          groupesDe(() => true)
        ) : (
          <>
            {groupesDe(p.douteux)}
            {p.nbSurs > 0 ? (
              <details className="validation-sur">
                <summary>
                  ▸ {p.nbSurs} {p.nbSurs > 1 ? 'champs sûrs' : 'champ sûr'} (déplier)
                </summary>
                {groupesDe((l) => !p.douteux(l))}
              </details>
            ) : null}
          </>
        )}

        {refus !== null ? (
          <div className="validation-refus" role="alert">
            <p>{refus.message}</p>
            {refus.numeroPropose !== undefined ? (
              <button
                type="button"
                className="btn-secondaire"
                disabled={p.verrouillee}
                onClick={() => p.onUtiliserNumero(refus.numeroPropose as string)}
              >
                Utiliser {refus.numeroPropose}
              </button>
            ) : null}
          </div>
        ) : null}

        {p.children}
      </div>
    </div>
  );
}
