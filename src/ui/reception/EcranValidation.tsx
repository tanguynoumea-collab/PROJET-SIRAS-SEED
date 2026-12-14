// Écran de validation d'une fiche (RECEP-04, RECEP-06, RECEP-07). Rien n'est enregistré sans le clic
// « Valider et ajouter au stock » : l'enregistrement passe par receptionStore.valider, sans affichage optimiste.
import { useMemo, useState } from 'react';
import type { ChampSaisie, Probleme, SaisieFiche } from '../../domaine/controles/types';
import { CHAMPS_TOUJOURS_A_VERIFIER } from '../../domaine/fiche-papier/versSaisie';
import type { IssueEnregistrement } from '../../base/enregistrerFiche';
import { CODE_LOT_ABSENT_APRES_RETOUR } from '../../base/enregistrerFiche';
import { baseStore } from '../../store/baseStore';
import { useReception, receptionStore } from '../../store/receptionStore';
import { useUiStore } from '../../store/uiStore';
import { BoutonRelire } from '../reglages/BoutonRelire';
import { BandeauxValidation } from './validation/BandeauxValidation';
import type { Confirmation } from './validation/BandeauxValidation';
import { ChampsValidation, GROUPES, LISTE_DU_CHAMP } from './validation/ChampsValidation';
import type { LigneChamp } from './validation/ChampsValidation';
import { EnteteValidation } from './validation/EnteteValidation';
import { PiedValidation } from './validation/PiedValidation';
import './validation.css';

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

  const toutes = GROUPES.flatMap((g) => g.lignes);
  const nbDouteux = toutes.filter(douteux).length;
  const nbSurs = toutes.length - nbDouteux;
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
        setMessageVerification(
          issue.message !== undefined
            ? { role: 'alert', texte: issue.message }
            : {
                role: 'status',
                texte: "Le lot n'est pas dans la base : vous pouvez valider la fiche à nouveau.",
              },
        );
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
      <EnteteValidation
        titre={position >= 0 ? `Fiche ${position + 1}/${aValider.length}` : 'Fiche'}
        onRetour={fermerFiche}
      />
      <BandeauxValidation
        bandeauAjout={bandeauAjout}
        lotRetire={lotRetire}
        aVerifier={aVerifier}
        verification={verification}
        onVerifier={() => void verifier()}
        messageVerification={messageVerification}
        nonSauvegardee={nonSauvegardee}
        erreurLecture={erreurLecture}
        confirmation={confirmation}
        onConfirmation={setConfirmation}
        onRelire={() => {
          setConfirmation(null);
          void actions.relire(ficheId);
        }}
        relireBloque={lectureEnCours || !dispo.lecture.permis || verrouillee}
        sansLecture={sansLecture}
        nbDouteux={nbDouteux}
      />
      <ChampsValidation
        manuelle={manuelle}
        sansLecture={sansLecture}
        saisie={saisie}
        controle={controle}
        indices={indices}
        problemesFiche={problemesFiche}
        problemesDe={problemesDe}
        douteux={douteux}
        nbDouteux={nbDouteux}
        nbSurs={nbSurs}
        photoId={fiche.photo !== null ? fiche.photo.assetId : null}
        champActif={champActif}
        onCadrer={setChampActif}
        refus={refus}
        verrouillee={verrouillee}
        onChangerTexte={changerTexte}
        onGarderTexte={garderTexte}
        onUtiliserNumero={(numero) => {
          changerTexte('numeroLot', numero);
          setRefus(null);
        }}
      >
        <PiedValidation
          confirmation={confirmation}
          onConfirmation={setConfirmation}
          onRejeter={() => void rejeter()}
          onValider={() => void valider()}
          raisonBloquee={raisonBloquee}
          enCours={enCours}
          enregistrementEnCours={enregistrementEnCours !== null}
          aVerifier={aVerifier}
          verrouillee={verrouillee}
        />
      </ChampsValidation>
    </section>
  );
}
