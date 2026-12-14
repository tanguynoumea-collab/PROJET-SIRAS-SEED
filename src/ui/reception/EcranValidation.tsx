// Écran de validation d'une fiche (RECEP-04, RECEP-06, RECEP-07). Rien n'est enregistré sans le clic
// « Valider et ajouter au stock » : l'enregistrement passe par receptionStore.valider, sans affichage optimiste.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ChampListe, ChampSaisie, Probleme, SaisieFiche } from '../../domaine/controles/types';
import { ZONES_FICHE } from '../../domaine/fiche-papier/gabarit';
import { CHAMPS_TOUJOURS_A_VERIFIER, ZONE_DU_CHAMP } from '../../domaine/fiche-papier/versSaisie';
import type { IssueEnregistrement } from '../../base/enregistrerFiche';
import {
  CODE_LOT_ABSENT_APRES_RETOUR,
  MESSAGE_LOT_ABSENT_APRES_RETOUR,
} from '../../base/enregistrerFiche';
import { baseStore } from '../../store/baseStore';
import { useReception, receptionStore } from '../../store/receptionStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { EtiquetteLot } from '../stock/EtiquetteLot';
import { ChampFiche } from './ChampFiche';
import { PhotoZoom } from './PhotoZoom';
import './validation.css';

interface LigneChamp {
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
const GROUPES: readonly GroupeChamps[] = [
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

const LISTE_DU_CHAMP: Partial<Record<ChampSaisie, ChampListe>> = {
  espece: 'espece',
  commune: 'commune',
  site: 'site',
  client: 'client',
  collecteur: 'collecteur',
  lieuStockage: 'lieuStockage',
};

const CLE_BULLE = 'siras.bulle-ocre-vue';
let bulleVueEnMemoire = false;

function bulleDejaVue(): boolean {
  if (bulleVueEnMemoire) return true;
  try {
    return localStorage.getItem(CLE_BULLE) === '1';
  } catch {
    return false;
  }
}

function marquerBulleVue(): void {
  bulleVueEnMemoire = true;
  try {
    localStorage.setItem(CLE_BULLE, '1');
  } catch {
    // la mémoire de la session suffit
  }
}

type Confirmation = 'rejeter' | 'relire' | null;

export function EcranValidation({ ficheId }: { ficheId: string }) {
  const fermerFiche = useUiStore((s) => s.fermerFiche);
  const ouvrirFiche = useUiStore((s) => s.ouvrirFiche);
  const ouvrirLot = useUiStore((s) => s.ouvrirLot);
  const fiches = useReception((s) => s.fiches);
  const indices = useReception((s) => s.indices[ficheId]);
  const enregistrementEnCours = useReception((s) => s.enregistrementEnCours);
  const lectureEnCours = useReception((s) => s.lectureEnCours);
  const dispo = useReception((s) => s.disponibilites);
  const nonSauvegardee = useReception((s) => s.nonSauvegardees.has(ficheId));
  // 04.5 D-04 : un lot écrit dont la base n'a pas pu être relue n'est pas encore dans la base affichée.
  const baseARelire = baseStore((s) => s.baseARelire);

  const [champActif, setChampActif] = useState<ChampSaisie | null>(null);
  const [refus, setRefus] = useState<Extract<IssueEnregistrement, { type: 'refusee' }> | null>(
    null,
  );
  const [ajout, setAjout] = useState<{
    numeroLot: string;
    ligne: number;
    retrouve?: boolean;
  } | null>(null);
  const [verification, setVerification] = useState(false);
  const [messageVerification, setMessageVerification] = useState<{
    role: 'status' | 'alert';
    texte: string;
  } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const [photoOuverte, setPhotoOuverte] = useState(true);
  const [bulle, setBulle] = useState(() => !bulleDejaVue());
  const [idVu, setIdVu] = useState(ficheId);

  // Une autre fiche s'ouvre : l'état propre à la fiche repart de zéro, le message « Lot ajouté » reste.
  if (idVu !== ficheId) {
    setIdVu(ficheId);
    setChampActif(null);
    setRefus(null);
    setConfirmation(null);
    setMessageVerification(null);
  }

  const fiche = fiches.find((f) => f.id === ficheId);
  const controle = useMemo(
    () => (fiche === undefined ? null : receptionStore.getState().controler(ficheId)),
    // controler lit l'état courant du store : la saisie et la file en sont les entrées.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fiche?.saisie, fiches, ficheId],
  );

  const actions = receptionStore.getState();
  const bandeauAjout =
    ajout !== null && baseARelire && ajout.retrouve !== true ? (
      <div className="validation-succes" role="status">
        <p>Lot enregistré. Relisez la base pour l&apos;afficher.</p>
        <BoutonRelire />
      </div>
    ) : ajout !== null ? (
      <p className="validation-succes" role="status">
        Lot {ajout.numeroLot} {ajout.retrouve === true ? 'retrouvé dans la base' : 'ajouté'}{' '}
        <button type="button" className="btn-secondaire" onClick={() => ouvrirLot(ajout.ligne)}>
          Voir la fiche du lot
        </button>
      </p>
    ) : null;

  if (fiche === undefined) {
    return (
      <section className="validation" aria-label="Validation de la fiche">
        {bandeauAjout}
        <p>Cette fiche est introuvable.</p>
        <button type="button" className="btn-secondaire" onClick={fermerFiche}>
          Retour à la file
        </button>
      </section>
    );
  }

  const aValider = fiches.filter((f) => f.statut === 'a_valider');
  const position = aValider.findIndex((f) => f.id === ficheId);
  const suivante = aValider.find((f) => f.id !== ficheId);

  if (fiche.statut === 'enregistree' || fiche.statut === 'rejetee') {
    const ligne = baseARelire ? undefined : ajout?.ligne;
    return (
      <section className="validation" aria-label="Validation de la fiche">
        {bandeauAjout}
        <p>{fiche.statut === 'rejetee' ? 'Fiche rejetée.' : 'Fiche enregistrée.'}</p>
        <div className="validation-actions">
          {ligne !== undefined ? (
            <button type="button" className="btn-secondaire" onClick={() => ouvrirLot(ligne)}>
              Voir la fiche du lot
            </button>
          ) : null}
          <button type="button" className="btn-secondaire" onClick={fermerFiche}>
            Retour à la file
          </button>
        </div>
      </section>
    );
  }

  const manuelle = fiche.source === 'manuelle';
  const saisie = fiche.saisie;
  const textes = saisie.textes;
  const problemes = controle?.problemes ?? [];
  const problemesFiche = problemes.filter((p) => p.champ === 'fiche');

  const problemesDe = (l: LigneChamp): Probleme[] =>
    problemes.filter((p) => p.champ === l.champ || (l.unite !== undefined && p.champ === l.unite));

  // 04.5 D-02 : fiche remise à valider après un retour de version, ce n'est pas un échec de lecture.
  const lotRetire = fiche.erreurLecture === CODE_LOT_ABSENT_APRES_RETOUR;
  const erreurLecture =
    !manuelle && fiche.erreurLecture !== null && fiche.erreurLecture !== 'manuelle' && !lotRetire;
  // Rien n'a été lu par Claude : pas de confiance, donc ni champ sûr ni champ à vérifier ;
  // seuls les contrôles parlent. indices n'existe que pour une fiche dont la lecture a réussi.
  const sansLecture = manuelle || erreurLecture || indices === undefined;

  const douteux = (l: LigneChamp): boolean => {
    if (sansLecture) return false;
    if (CHAMPS_TOUJOURS_A_VERIFIER.includes(l.champ)) return true;
    const confiance = (c: ChampSaisie) => indices?.[c]?.confiance;
    const doute = (c: ChampSaisie) => confiance(c) === 'a_verifier' || confiance(c) === 'illisible';
    return (
      doute(l.champ) ||
      (l.unite !== undefined && doute(l.unite)) ||
      problemesDe(l).some((p) => p.gravite !== 'info')
    );
  };

  const modifier = (suivant: SaisieFiche): void => actions.modifierSaisie(ficheId, suivant);

  const changerTexte = (champ: ChampSaisie, valeur: string): void => {
    const liste = LISTE_DU_CHAMP[champ];
    modifier({
      ...saisie,
      textes: { ...textes, [champ]: valeur },
      origineNumero: champ === 'numeroLot' ? 'saisi' : saisie.origineNumero,
      horsListe:
        liste === undefined ? saisie.horsListe : saisie.horsListe.filter((h) => h !== liste),
    });
  };

  const garderTexte = (champ: ChampSaisie): void => {
    const liste = LISTE_DU_CHAMP[champ];
    if (liste === undefined || saisie.horsListe.includes(liste)) return;
    modifier({ ...saisie, horsListe: [...saisie.horsListe, liste] });
  };

  // D-04 : pendant l'enregistrement, ou si l'issue est à vérifier, la fiche ne se modifie plus.
  const verrouillee = enregistrementEnCours === ficheId || fiche.statut === 'enregistrement';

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
        problemes={problemesDe(l)}
        horsListe={liste !== undefined && saisie.horsListe.includes(liste)}
        {...(l.multiligne === true ? { multiligne: true } : {})}
        {...(note !== undefined ? { note } : {})}
        alerte={refus !== null}
        desactive={verrouillee}
        {...(l.unite !== undefined
          ? {
              unite: {
                valeur: textes[l.unite],
                onChange: (u: 'kg' | 'g') => changerTexte(l.unite as ChampSaisie, u),
              },
            }
          : {})}
        onChange={(v) => changerTexte(l.champ, v)}
        {...(liste !== undefined ? { onGarderTexte: () => garderTexte(l.champ) } : {})}
        onCadrer={setChampActif}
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

  const plein = (v: string | undefined): v is string => v != null && v.trim() !== '';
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

  const toutes = GROUPES.flatMap((g) => g.lignes);
  const nbDouteux = toutes.filter(douteux).length;
  const nbSurs = toutes.length - nbDouteux;
  const photo = fiche.photo;
  const erreursControle = problemes.filter((p) => p.gravite === 'erreur').length;
  const enCours = enregistrementEnCours === ficheId;
  const pret = controle?.pret === true;
  const permis = dispo.enregistrement.permis;
  const aVerifier = fiche.statut === 'enregistrement' && enregistrementEnCours !== ficheId;
  const raisonBloquee = aVerifier
    ? "Vérifiez d'abord dans la base."
    : !permis
      ? (dispo.enregistrement.raison ?? "L'enregistrement n'est pas disponible.")
      : controle === null
        ? "Votre base n'est pas encore ouverte."
        : !pret
          ? `${erreursControle} ${erreursControle > 1 ? 'erreurs' : 'erreur'} à corriger avant de valider.`
          : null;

  const verifier = async (): Promise<void> => {
    setVerification(true);
    setMessageVerification(null);
    try {
      const issue = await actions.verifierDansLaBase(ficheId);
      if (issue.statut === 'enregistree') {
        setAjout({ numeroLot: issue.numeroLot, ligne: issue.ligne, retrouve: true });
      } else if (issue.statut === 'a_valider') {
        setMessageVerification({
          role: 'status',
          texte: "Le lot n'est pas dans la base : vous pouvez valider la fiche à nouveau.",
        });
      } else {
        setMessageVerification({ role: 'alert', texte: issue.message });
      }
    } catch {
      setMessageVerification({
        role: 'alert',
        texte: "La vérification n'a pas pu être lancée. Réessayez.",
      });
    } finally {
      setVerification(false);
    }
  };

  const apresFiche = (): void => {
    if (suivante !== undefined) ouvrirFiche(suivante.id);
    else fermerFiche();
  };

  const valider = async (): Promise<void> => {
    setRefus(null);
    let issue: IssueEnregistrement;
    try {
      issue = await actions.valider(ficheId);
    } catch {
      setRefus({
        type: 'refusee',
        code: 'injoignable',
        message: "L'enregistrement n'a pas pu être lancé. Réessayez.",
        fiche,
      });
      return;
    }
    if (issue.type === 'enregistree') {
      setAjout({ numeroLot: issue.numeroLot, ligne: issue.ligne });
      if (suivante !== undefined) ouvrirFiche(suivante.id);
      return;
    }
    setRefus(issue);
  };

  const rejeter = async (): Promise<void> => {
    setConfirmation(null);
    await actions.rejeter(ficheId);
    apresFiche();
  };

  return (
    <section className="validation" aria-label="Validation de la fiche" data-fiche={ficheId}>
      <div className="validation-entete">
        <button type="button" className="btn-secondaire" onClick={fermerFiche}>
          ← File
        </button>
        <h2>{position >= 0 ? `Fiche ${position + 1}/${aValider.length}` : 'Fiche'}</h2>
        <button type="button" className="btn-secondaire" onClick={fermerFiche}>
          Retour à la file
        </button>
      </div>

      {bandeauAjout}
      {lotRetire ? (
        <div className="validation-bandeau" role="alert">
          <p>{MESSAGE_LOT_ABSENT_APRES_RETOUR}</p>
        </div>
      ) : null}
      {aVerifier ? (
        <div className="validation-bandeau" role="alert">
          <p>
            L&apos;enregistrement de cette fiche n&apos;a pas pu être confirmé : elle est peut-être
            déjà dans le stock. Vérifiez dans la base avant toute autre action.
          </p>
          <button
            type="button"
            className="btn"
            aria-busy={verification}
            disabled={verification}
            onClick={() => void verifier()}
          >
            Vérifier dans la base
          </button>
        </div>
      ) : null}
      {messageVerification !== null && messageVerification.role === 'status' ? (
        <p className="validation-raison" role="status">
          {messageVerification.texte}
        </p>
      ) : null}
      {messageVerification !== null && messageVerification.role === 'alert' ? (
        <p className="validation-raison" role="alert">
          {messageVerification.texte}
        </p>
      ) : null}
      {nonSauvegardee ? (
        <p className="validation-raison">
          Modifications non sauvegardées : elles seront retentées dans un instant.
        </p>
      ) : null}

      {erreurLecture ? (
        <div className="validation-bandeau" role="status">
          <p>
            Claude n'a pas pu lire cette fiche : saisissez-la à la main. La photo est conservée.
          </p>
          {confirmation === 'relire' ? (
            <div className="validation-confirmation">
              <p>Relire consomme votre quota Claude.</p>
              <div>
                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => {
                    setConfirmation(null);
                    void actions.relire(ficheId);
                  }}
                >
                  Relire quand même
                </button>
                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => setConfirmation(null)}
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn-secondaire"
              disabled={lectureEnCours || !dispo.lecture.permis || verrouillee}
              onClick={() => setConfirmation('relire')}
            >
              Relire
            </button>
          )}
        </div>
      ) : null}

      {bulle && !sansLecture && nbDouteux > 0 ? (
        <div className="validation-bulle" role="note">
          <p>Les champs en ocre sont à vérifier</p>
          <button
            type="button"
            className="btn-secondaire"
            onClick={() => {
              marquerBulleVue();
              setBulle(false);
            }}
          >
            Compris
          </button>
        </div>
      ) : null}

      <div className="validation-grille">
        {!manuelle ? (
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
                src={photo !== null ? '/_blob/' + photo.assetId : null}
                cadre={champActif !== null ? ZONES_FICHE[ZONE_DU_CHAMP[champActif]] : null}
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

          {problemesFiche.map((p) => (
            <p key={p.code + p.message} className="champ-message-erreur">
              {p.message}
            </p>
          ))}

          {nbDouteux > 0 ? (
            <p className="validation-compteur">
              <strong>
                {nbDouteux} {nbDouteux > 1 ? 'champs' : 'champ'} à vérifier
              </strong>
            </p>
          ) : null}

          {sansLecture ? (
            groupesDe(() => true)
          ) : (
            <>
              {groupesDe(douteux)}
              {nbSurs > 0 ? (
                <details className="validation-sur">
                  <summary>
                    ▸ {nbSurs} {nbSurs > 1 ? 'champs sûrs' : 'champ sûr'} (déplier)
                  </summary>
                  {groupesDe((l) => !douteux(l))}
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
                  disabled={verrouillee}
                  onClick={() => {
                    changerTexte('numeroLot', refus.numeroPropose as string);
                    setRefus(null);
                  }}
                >
                  Utiliser {refus.numeroPropose}
                </button>
              ) : null}
            </div>
          ) : null}

          {confirmation === 'rejeter' ? (
            <div className="validation-confirmation" role="alertdialog">
              <p>Rejeter cette fiche ? Elle ne sera pas ajoutée au stock.</p>
              <div>
                <button type="button" className="btn-secondaire" onClick={() => void rejeter()}>
                  Rejeter la fiche
                </button>
                <button
                  type="button"
                  className="btn-secondaire"
                  onClick={() => setConfirmation(null)}
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : null}

          <div className="validation-actions">
            <button
              type="button"
              className="btn validation-valider"
              disabled={raisonBloquee !== null || enCours || enregistrementEnCours !== null}
              aria-busy={enCours}
              aria-describedby={raisonBloquee !== null ? 'raison-valider' : undefined}
              onClick={() => void valider()}
            >
              {enCours ? 'Enregistrement…' : 'Valider et ajouter au stock'}
            </button>
            <button
              type="button"
              className="btn-secondaire"
              disabled={aVerifier || verrouillee}
              aria-describedby={aVerifier ? 'raison-valider' : undefined}
              onClick={() => setConfirmation('rejeter')}
            >
              Rejeter
            </button>
          </div>
          {raisonBloquee !== null && !enCours ? (
            <p id="raison-valider" className="validation-raison">
              {raisonBloquee}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
